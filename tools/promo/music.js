/**
 * 편곡. 게임 배경 음악(web/audio.ts의 musicTick)과 같은 화음·가락 돌림·음색에서 출발한다.
 * bars: 마디마다 켤 악기를 글자로 적는다.
 *   a 가락 돌림(게임 그대로)  h 가락 돌림의 절반(메뉴 음악처럼 성기게)  p 화음 깔개  b 낮은 음(게임 그대로)  B 튀는 낮은 음
 *   k 북(둥둥 방울)  K 네 박 북  c 박수(신나)  t 짧은 물방울 박자  m 앞 가락  M 앞 가락 + 옥타브 위  r 다음 마디로 차오르기  x 첫 박에 큰 울림  - 쉼
 *   R 앞 반 마디만 차오르기
 *   s 마디 반만 연주하고 멈춤
 */
window.promoMusic = (ctx, out, { bars, start = 0, gain = 0.5, step = 0.21, ducks = [], chords, end }) => {
  const ROOTS = [0, -3, -7, -5];
  const ARP = [0, 7, 12, 16, 12, 7, 19, 12];
  // 앞 가락 (8분음표, 도=0. 빈칸은 쉼): 게임의 5음계에서만 고른다
  const LEAD = [
    [16, null, 19, null, 21, 19, 16, null],
    [24, null, 21, null, 19, 21, 16, null],
    [21, null, 19, 21, 24, null, 21, 19],
    [26, null, 24, null, 19, null, 21, 23],
  ];
  const LEAD2 = [
    [28, null, 26, 24, null, 21, 24, null],
    [28, null, 26, 24, null, 21, 19, null],
    [21, 24, null, 21, 24, null, 26, 24],
    [26, null, 26, 28, null, 26, 23, 19],
  ];
  const bus = ctx.createGain();
  bus.gain.value = gain;
  const duck = ctx.createGain();
  bus.connect(duck).connect(out);
  // 팡이 터질 때마다 음악이 비켜 준다 [시각, 깊이, 돌아오는 시간]. 겹치면 가장 깊은 것 하나만 (연쇄의 음 계단이 묻히지 않게)
  const RES = 200;
  const curve = new Float32Array(Math.ceil((ctx.length / ctx.sampleRate) * RES)).fill(1);
  for (const [t, depth, len] of ducks)
    for (let i = Math.max(0, Math.floor((t - 0.015) * RES)); i < Math.min(curve.length, (t + len) * RES); i++) {
      const u = i / RES - t;
      curve[i] = Math.min(curve[i], 1 - depth * (u < 0 ? 1 + u / 0.015 : Math.max(0, 1 - Math.max(0, u - 0.05) / (len - 0.05))));
    }
  duck.gain.setValueCurveAtTime(curve, 0, curve.length / RES);
  // 얕은 방 울림
  const room = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.1);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
  room.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.16;
  room.connect(wet).connect(bus);
  const freq = (semi) => 261.63 * 2 ** (semi / 12);
  const pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(bus); return p; };
  const lanes = { mid: bus, l: pan(-0.32), r: pan(0.32), ll: pan(-0.6), rr: pan(0.6) };
  /** 게임의 mnote와 같은 음: 20ms 만에 차올라 스러진다 */
  const note = (semi, dur, v, t, type = "sine", lane = "mid", send = 0, attack = 0.02, slide) => {
    if (t < 0) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq(semi), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq(semi) * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(lanes[lane]);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(room); }
    o.start(t); o.stop(t + dur + 0.05);
  };
  const hiss = (dur, v, f, t, q = 1, to, lane = "mid", rise = false) => {
    if (t < 0) return;
    const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (rise ? (i / n) ** 2 : 1 - i / n);
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; bp.type = "bandpass"; bp.Q.value = q; bp.frequency.setValueAtTime(f, t); if (to) bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.value = v; s.connect(bp).connect(g).connect(lanes[lane]); s.start(t);
  };
  /** 둥둥 방울의 북 (게임의 drum·drumCome 그대로의 재료) */
  const drum = (t, v = 1) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(bus); o.start(t); o.stop(t + 0.3);
    hiss(0.03, 0.1 * v, 900, t, 0.8, 200);
  };
  const clap = (t, v = 1) => { hiss(0.11, 0.42 * v, 1900, t, 0.9, 1300); hiss(0.05, 0.2 * v, 2600, t + 0.012, 1, null, "r"); note(30, 0.05, 0.05 * v, t, "sine", "l", 0.3, 0.004, 0.6); };
  const tick = (t, v = 1, hi = 0) => hiss(0.028, 0.16 * v, hi ? 9000 : 6800, t, 1.6, null, hi ? "rr" : "ll");
  /** 물방울 (게임의 blip): 짧게 위로 솟는 음. 앞 가락의 소리 */
  const drop = (semi, dur, v, t, lane = "mid") => { note(semi, dur, v, t, "sine", lane, 0.5, 0.008, 1.06); note(semi, dur * 1.5, v * 0.45, t, "triangle", lane, 0.4, 0.012); };

  bars.forEach((spec, bar) => {
    const on = (c) => spec.includes(c);
    const t0 = start + bar * step * 8;
    const c = chords?.[bar] ?? bar % 4;
    const root = ROOTS[c];
    const cut = on("s") ? 4 : 8;
    if (on("p")) for (const s of [0, 7, 12, c === 1 ? 15 : 16]) note(root + s, step * 8.6, 0.055, t0, "triangle", s % 2 ? "l" : "r", 0.8, 0.25);
    if (on("b")) { note(root - 12, step * 7, 0.22, t0, "triangle"); note(root - 5, step * 7, 0.1, t0); }
    if (on("x")) { note(root - 12, 1.6, 0.34, t0, "triangle", "mid", 0.3); note(root + 12, 1.4, 0.12, t0, "triangle", "l", 0.8); note(root + 19, 1.4, 0.1, t0, "sine", "r", 0.8); hiss(0.9, 0.16, 5200, t0, 0.5, 2200); }
    for (let i = 0; i < cut; i++) {
      const t = t0 + i * step;
      if (on("a")) note(root + ARP[i], step * 1.8, i % 4 === 0 ? 0.16 : 0.11, t, "sine", i % 2 ? "l" : "r", 0.25);
      if (on("h") && i % 2 === 0) note(root + ARP[i], step * 2.6, i % 4 === 0 ? 0.17 : 0.12, t, "sine", i % 4 ? "l" : "r", 0.6);
      if (on("B")) { const s = [0, null, 0, 0, null, 0, 7, 12][i]; if (s !== null) { note(root - 24 + s, step * 0.95, 0.4, t, "triangle", "mid", 0, 0.008); note(root - 12 + s, step * 0.7, 0.13, t, "sine", "mid", 0, 0.008); } }
      if (on("K") && i % 2 === 0) drum(t);
      if (on("k") && (i === 0 || i === 3 || i === 4)) drum(t, i === 3 ? 0.6 : 1);
      if (on("c") && (i === 2 || i === 6)) clap(t);
      if (on("t")) { tick(t, i % 2 ? 1 : 0.55, i % 2); tick(t + step / 2, 0.35); }
      const lead = (on("2") ? LEAD2 : LEAD)[c][i];
      if ((on("m") || on("M")) && lead !== null) { drop(lead, step * 1.5, 0.2, t); if (on("M")) drop(lead + 12, step, 0.075, t, "rr"); }
    }
    // 두 마디에 한 번 높은 방울 두 개 (게임 그대로)
    if ((on("a") || on("h")) && bar % 2 === 1 && cut === 8) { note(root + 24, 0.25, 0.07, t0 + 6 * step, "sine", "rr", 0.6); note(root + 28, 0.3, 0.06, t0 + 7 * step, "sine", "ll", 0.6); }
    // 앞 반 마디만 차오른다 (해가 뜨며 로고로)
    if (on("R")) { hiss(step * 4, 0.12, 700, t0, 1, 5000, "mid", true); for (let i = 0; i < 8; i++) note([0, 4, 7, 12][i % 4] + 12 * Math.floor(i / 4), 0.16, 0.03 + i * 0.008, t0 + (i * step) / 2, "sine", i % 2 ? "ll" : "rr", 0.6, 0.01, 1.15); }
    if (on("r")) {
      hiss(step * 8, 0.2, 500, t0, 1.2, 7000, "mid", true);
      for (let i = 0; i < 16; i++) if (i >= 4) note([0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5) + 7, 0.08, 0.035 + i * 0.006, t0 + (i * step) / 2, "sine", i % 2 ? "ll" : "rr", 0.4, 0.008, 1.25);
      for (let i = 12; i < 16; i++) clap(t0 + (i * step) / 2, 0.3 + (i - 12) * 0.16);
    }
  });
  // 끝 화음: 게임의 스테이지 클리어 화음처럼 도에 내려앉는다
  if (end !== undefined) {
    [0, 4, 7, 12, 16].forEach((s, i) => note(s + 12, 2.4, 0.12 - i * 0.012, end + i * 0.045, "triangle", i % 2 ? "l" : "r", 0.9, 0.012));
    note(-12, 2.2, 0.36, end, "triangle"); drum(end, 1.1);
    [24, 28, 31, 36].forEach((s, i) => note(s, 0.5, 0.06, end + 0.21 + i * 0.105, "sine", i % 2 ? "ll" : "rr", 0.9, 0.008, 1.05));
  }
};
