/**
 * 편곡. 뼈대는 게임 배경 음악(web/audio.ts의 musicTick)과 같다: 8분음표 0.21초, 화음 도 라 파 솔, 칼림바가 치는 가락 돌림(ARP).
 * 소리는 instruments.js의 악기로 낸다 (게임 안 음악은 파형 하나로 가볍게, 영상은 나무·쇠·줄의 울림으로).
 * bars: 마디마다 켤 악기를 글자로 적는다.
 *   a 마림바 돌림  h 칼림바로 성긴 가락 돌림  p 패드  b 긴 베이스  B 튀는 베이스  k 북 드문드문  K 북  c 튕기기·손뼉  t 셰이커
 *   q 이 마디는 여리게  z 피치카토 엇박  m 앞 가락(칼림바+건반)  M 앞 가락 + 한 옥타브 위 반짝임  2 뒤 가락  x 첫 박의 울림  r 한 마디 차오르기  R 앞 반 마디 차오르기  - 쉼
 *   구간마다 반주 꼴을 바꾸는 것들 — j 건반 엇박 화음  W 걷는 베이스  A 잘게 구르는 마림바  n 가락을 피치카토·마림바로  H 느긋한 북(반으로 듣기)  C 손뼉 장단
 *   긴장(대장) — G 낮은 줄이 8분음표로 몰아친다  D 톰  F 네 박 북  o 심장 소리  |  E 펼친 화음(반 마디씩, 끝은 도)
 * chords: 으뜸음과 꼴 0 도장 1 라단 2 파장 3 솔장 4 레단 5 미단. muffle: [시작, 끝, 주파수]: 그동안 음악이 벽 너머처럼 먹먹하다
 * fx: [박자(초), "plop"|"whoosh"|"rise"|"boom"|"spark", 세기]: 로고·컷 전환의 소리
 */
window.promoMusic = (ctx, out, { bars, start = 0, gain = 0.5, step = 0.21, ducks = [], chords, end, fx = [], muffle = [] }) => {
  const rate = ctx.sampleRate;
  let seed = 20270101;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const I = window.promoInstruments(rate, rnd);
  const CH = [[0, 4, 7, 12, 14, 16, 19], [-3, 0, 4, 9, 12, 16, 19], [-7, -3, 0, 5, 9, 12, 16], [-5, -1, 2, 7, 11, 14, 19], [-10, -7, -3, 2, 5, 9, 14], [-8, -5, -1, 4, 7, 11, 16]];
  const ROOT = [0, -3, -7, -5, -10, -8], MINOR = [1, 4, 5];
  const ARP = [0, 7, 12, 16, 12, 7, 19, 12];
  // 앞 가락: [16분음표 자리, 음]. 게임의 5음계를 바탕으로 한 숨씩 비운다
  const A = [
    [[0, 16], [3, 19], [6, 21], [8, 19], [11, 16], [14, 12]],
    [[0, 16], [4, 21], [6, 19], [10, 16], [14, 14]],
    [[0, 12], [3, 14], [6, 16], [8, 21], [12, 19]],
    [[0, 19], [3, 14], [6, 16], [8, 14], [11, 11], [14, 14]],
    [[0, 14], [3, 17], [6, 21], [8, 17], [12, 14]],
    [[0, 16], [3, 19], [6, 23], [8, 19], [12, 16]],
  ];
  const B = [
    [[0, 24], [3, 21], [6, 19], [8, 21], [11, 19], [14, 16]],
    [[0, 21], [3, 24], [6, 21], [10, 19], [12, 16], [14, 19]],
    [[0, 21], [2, 19], [4, 16], [6, 21], [8, 24], [12, 21]],
    [[0, 26], [3, 23], [6, 19], [8, 23], [11, 26], [14, 23]],
    [[0, 26], [3, 24], [6, 21], [8, 26], [11, 29], [14, 26]],
    [[0, 28], [3, 26], [6, 23], [8, 28], [12, 23]],
  ];
  /* 길: 악기 → 음악 버스(눌러 주기 → 살짝 묶기) → 비켜 주기 → 밖. 방 울림은 따로 */
  const bus = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -20; glue.ratio.value = 2.2; glue.attack.value = 0.012; glue.release.value = 0.16; glue.knee.value = 14;
  const soft = ctx.createBiquadFilter(); soft.type = "highshelf"; soft.frequency.value = 4500; soft.gain.value = 3;
  const lift = ctx.createGain(); lift.gain.value = gain;
  const duck = ctx.createGain();
  const wall = ctx.createBiquadFilter(); wall.type = "lowpass"; wall.Q.value = 0.5; wall.frequency.value = 20000;
  for (const [a, b, hz] of muffle) { wall.frequency.setValueAtTime(20000, a); wall.frequency.exponentialRampToValueAtTime(hz, a + 0.25); wall.frequency.setValueAtTime(hz, b - 0.03); wall.frequency.exponentialRampToValueAtTime(20000, b); }
  bus.connect(wall).connect(glue).connect(soft).connect(lift).connect(duck).connect(out);
  // 팡이 터질 때마다 음악이 비켜 준다 [시각, 깊이, 돌아오는 시간]. 겹치면 가장 깊은 것 하나만
  const RES = 200, curve = new Float32Array(Math.ceil((ctx.length / rate) * RES)).fill(1);
  for (const [t, depth, len] of ducks)
    for (let i = Math.max(0, Math.floor((t - 0.02) * RES)); i < Math.min(curve.length, (t + len) * RES); i++) {
      const u = i / RES - t;
      curve[i] = Math.min(curve[i], 1 - depth * (u < 0 ? 1 + u / 0.02 : Math.max(0, 1 - Math.max(0, u - 0.05) / (len - 0.05))));
    }
  duck.gain.setValueCurveAtTime(curve, 0, curve.length / RES);
  const room = ctx.createConvolver(); room.normalize = false;
  const ir = ctx.createBuffer(2, 1, rate);
  const [l, r] = I.room(1.7);
  const rb = ctx.createBuffer(2, l.length, rate); rb.copyToChannel(l, 0); rb.copyToChannel(r, 1); room.buffer = rb;
  void ir;
  const wet = ctx.createGain(); wet.gain.value = 0.42;
  room.connect(wet).connect(bus);
  /** 소리 하나를 놓는다. 같은 음은 두 벌을 만들어 번갈아 쓴다 (기계처럼 똑같이 들리지 않게) */
  const cache = new Map();
  let hush = 1;
  const put = (key, make, t, v, { pan = 0, send = 0.25, late = 0.007, dry = 1 } = {}) => {
    const at = t + (rnd() - 0.45) * late * 2;
    if (at < 0) return;
    window.promoNotes?.push([at, key]);
    const k = `${key}|${Math.round(v * 4)}|${rnd() < 0.5 ? 0 : 1}`;
    let b = cache.get(k);
    if (!b) { const x = make(); b = ctx.createBuffer(1, x.length, rate); b.copyToChannel(x, 0); cache.set(k, b); }
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = 2 ** ((rnd() * 6 - 3) / 1200);
    const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = hush * v * (0.9 + rnd() * 0.2); p.pan.value = pan;
    s.connect(g).connect(p); const d = ctx.createGain(); d.gain.value = dry; p.connect(d).connect(bus);
    if (send) { const w = ctx.createGain(); w.gain.value = send; p.connect(w).connect(room); }
    s.start(at);
  };
  const six = step / 2;
  /** 엇박은 아주 조금 늦게 (흔들림) */
  const T = (t0, i) => t0 + i * six + (i % 2 ? six * 0.09 : 0);

  const marimba = (n, t, v, pan) => put(`ma${n}`, () => I.marimba(n, v), t, v * 0.5, { pan, send: 0.22 });
  const kalimba = (n, t, v, pan, send = 0.34) => put(`ka${n}`, () => I.kalimba(n, v), t, v * 0.52, { pan, send });
  const pizz = (n, t, v, pan) => put(`pz${n}`, () => I.pizz(n, v), t, v * 0.36, { pan, send: 0.3 });
  const keys = (n, t, v, sec, pan) => put(`ky${n}s${sec.toFixed(2)}`, () => I.keys(n, v, sec), t, v * 0.34, { pan, send: 0.3 });
  const bass = (n, t, v, sec) => put(`bs${n}s${sec.toFixed(2)}`, () => I.bass(n, v, sec), t, v * 0.72, { send: 0.05, late: 0.004 });
  const pad = (n, t, v, sec, swell) => { put(`pdL${n}s${sec}`, () => I.pad(n, sec, swell), t, v * 0.075, { pan: -0.75, send: 0.5, late: 0.02 }); put(`pdR${n}s${sec}`, () => I.pad(n, sec, swell), t, v * 0.075, { pan: 0.75, send: 0.5, late: 0.02 }); };
  const kick = (t, v) => put("kick", () => I.kick(v), t, v * 0.78, { send: 0.05, late: 0.003 });
  const tom = (n, t, v, pan = 0) => put(`to${n}`, () => I.tom(n, v), t, v * 0.62, { pan, send: 0.22, late: 0.004 });
  const snap = (t, v) => put("snap", () => I.snap(v), t, v * 0.5, { pan: 0.12, send: 0.34, late: 0.006 });
  const shake = (t, v, pan) => put("shake", () => I.shaker(1), t, v * 0.2, { pan, send: 0.12, late: 0.005 });
  const spark = (n, t, v, pan) => put(`ce${n}`, () => I.celesta(n, v), t, v * 0.2, { pan, send: 0.6 });
  const plop = (n, t, v, pan = 0) => put(`pl${n}`, () => I.plop(n, v), t, v * 0.75, { pan, send: 0.4, late: 0 });

  bars.forEach((spec, bar) => {
    const on = (c) => spec.includes(c);
    // 가락 아래에 붙이는 음: 3도보다 아래에서 가장 가까운 화음 음
    const under = (n) => Math.max(...ch.flatMap((x) => [x, x + 12, x + 24]).filter((x) => x <= n - 3));
    const t0 = start + bar * step * 8;
    hush = on("q") ? 0.5 : 1;
    const c = chords?.[bar] ?? bar % 4, ch = CH[c], root = ROOT[c];
    // 게임의 가락 돌림은 라 화음에서도 장3도를 친다. 화음과 부딪치지 않게 라에서는 단3도로
    const arp = (n) => root + n - (MINOR.includes(c) && n % 12 === 4 ? 1 : 0);
    if (on("p")) for (const n of [ch[0], ch[2], ch[4], ch[5]]) pad(n, t0, 1, step * 7.6, 0.45);
    if (on("b")) bass(root - 12, t0, 0.8, step * 6);
    if (on("x")) { put("boom", () => I.boom(1), t0, 0.6, { send: 0.12, late: 0 }); for (const [i, n] of [ch[0], ch[2], ch[3], ch[5], ch[6] ?? ch[5] + 7].entries()) { kalimba(n + 12, t0 + i * 0.018, 0.7 - i * 0.06, (i - 2) * 0.28, 0.6); keys(n, t0 + i * 0.012, 0.55, step * 5, (i - 2) * 0.2); } }
    if (on("h")) for (let i = 0; i < 8; i += 2) kalimba(arp(ARP[i]) + 12, T(t0, i * 2), i % 4 ? 0.5 : 0.68, i % 4 ? 0.28 : -0.22, 0.55);
    if (on("h") && bar % 2) { kalimba(root + 24, T(t0, 13), 0.34, 0.5, 0.8); kalimba(arp(28), T(t0, 14.6), 0.3, -0.5, 0.8); }
    if (on("a")) for (const [i, d, v] of [[0, 0, 0.8], [3, 2, 0.5], [6, 3, 0.66], [8, 5, 0.72], [10, 3, 0.44], [11, 2, 0.5], [14, 4, 0.6]]) marimba(ch[d], T(t0, i), v, i % 3 ? 0.3 : -0.3);
    if (on("B")) for (const [i, n, v, s] of [[0, 0, 0.95, 2.6], [3, 0, 0.55, 1], [6, 7, 0.7, 1.6], [8, 0, 0.85, 2.4], [11, 12, 0.5, 0.9], [14, 7, 0.62, 1.4]]) bass(root - 24 + n + (root < -4 ? 12 : 0), T(t0, i), v, six * s);
    if (on("K")) { for (const [i, v] of [[0, 1], [6, 0.55], [8, 0.92], [15, 0.3]]) kick(T(t0, i), v); }
    if (on("k")) for (const [i, v] of [[0, 0.8], [3, 0.45], [8, 0.6]]) kick(T(t0, i), v);
    if (on("c")) { snap(T(t0, 4), 0.85); snap(T(t0, 12), 0.95); if (bar % 2) snap(T(t0, 15), 0.3); }
    if (on("t")) for (let i = 0; i < 16; i++) shake(T(t0, i), [0.62, 0.3, 0.9, 0.38][i % 4], i % 2 ? 0.42 : 0.34);
    if (on("z")) for (const [i, a, b2, v] of [[2, 1, 2, 0.6], [7, 2, 3, 0.45], [10, 1, 3, 0.6], [13, 2, 4, 0.5]]) { pizz(ch[a] + 12, T(t0, i), v, -0.45); pizz(ch[b2] + 12, T(t0, i) + 0.009, v * 0.9, 0.45); }
    // 건반이 엇박에 짧게 끊어 친다
    if (on("j")) for (const [i, v] of [[2, 0.6], [6, 0.75], [9, 0.45], [14, 0.7]]) for (const [k, n] of [ch[2], ch[3], ch[4]].entries()) keys(n, T(t0, i) + k * 0.004, v * 0.8, six * 1.1, (k - 1) * 0.35);
    // 다음 화음의 뿌리로 걸어 내려가는 베이스
    if (on("W")) { const low = root < -4 ? 12 : 0, next = ROOT[chords?.[bar + 1] ?? 0], step2 = (n) => { let m = n; while (![0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12)) m--; return m; }; for (const [i, n, v] of [[0, root, 0.95], [4, step2(root + (MINOR.includes(c) ? 3 : 4)), 0.7], [8, root + 7, 0.85], [12, step2(next + 2), 0.75], [14, step2(next + 2) - 0, 0.4]]) bass(n - 24 + low, T(t0, i), v, six * 2.2); }
    // 잘게 구르며 오르내린다
    if (on("A")) for (let i = 0; i < 16; i++) marimba(ch[[0, 2, 3, 4, 5, 4, 3, 2][i % 8]] + (i > 7 ? 12 : 0), T(t0, i), [0.7, 0.36, 0.5, 0.4][i % 4], i % 2 ? 0.4 : -0.4);
    if (on("n")) for (const [i, n] of (on("2") ? B : A)[c]) { const v = i % 8 === 0 ? 0.95 : 0.75; pizz(n, T(t0, i), v, -0.1); marimba(n, T(t0, i) + 0.005, v * 0.75, 0.15); if (i % 4 === 0) pizz(n - 12, T(t0, i) + 0.01, v * 0.6, 0.3); }
    if (on("H")) { kick(T(t0, 0), 1); kick(T(t0, 7), 0.5); kick(T(t0, 10), 0.75); snap(T(t0, 8), 1); for (const i of [2, 4, 6, 10, 12, 14]) shake(T(t0, i), i % 4 ? 0.5 : 0.8, -0.35); }
    if (on("C")) for (const [i, v] of [[0, 0.9], [3, 0.7], [6, 0.95], [10, 0.7], [12, 0.95], [13, 0.45], [14, 0.8]]) { snap(T(t0, i), v); if (i % 6 === 0) kick(T(t0, i), 0.8); }
    if (on("G")) for (let i = 0; i < 16; i += 2) { const n = root + [0, 0, 7, 0, 0, 12, 7, 0][i / 2], v = [1, 0.6, 0.75, 0.6][(i / 2) % 4]; bass(n - 24 + (root < -4 ? 12 : 0), T(t0, i), v, six * 1.3); pizz(n - 12 + (root < -4 ? 12 : 0), T(t0, i), v * 0.7, i % 4 ? 0.25 : -0.25); }
    if (on("D")) for (const [i, n, v] of [[0, -27, 1], [3, -27, 0.5], [6, -20, 0.8], [10, -20, 0.6], [12, -15, 0.85], [14, -20, 0.7], [15, -27, 0.6]]) tom(n, T(t0, i), v, n < -25 ? -0.2 : 0.3);
    if (on("F")) for (let i = 0; i < 16; i += 4) kick(T(t0, i), i ? 0.85 : 1);
    if (on("o")) for (const [i, v] of [[0, 0.9], [2, 0.55], [8, 0.95], [10, 0.6]]) kick(T(t0, i), v);
    if (on("E")) for (const [half, set] of [[0, [ch[0], ch[2], ch[3], ch[4], ch[5], ch[6]]], [8, [0, 7, 12, 16, 19, 24, 28]]]) { const at = T(t0, half); set.forEach((n, i) => { kalimba(n, at + i * 0.075, 0.6 - i * 0.03, (i - 3) * 0.2, 0.7); pizz(n, at + i * 0.075, 0.35, (i - 3) * -0.2); }); spark(set.at(-1) + 12, at + set.length * 0.075, 0.5, 0.5); for (const n of set.slice(0, 4)) pad(n, at, 0.8, step * 3.8, 0.35); }
    if (on("m") || on("M")) for (const [i, n] of (on("2") ? B : A)[c]) {
      const v = i % 8 === 0 ? 0.92 : i % 4 === 0 ? 0.8 : 0.68;
      kalimba(n, T(t0, i), v, 0.06, 0.4); keys(n - 12, T(t0, i) + 0.004, v * 0.7, step * 1.3, -0.12);
      if (on("M")) { if (i % 4 === 0 || i === 6) spark(n + 12, T(t0, i), 0.55, i % 8 ? 0.55 : -0.55); marimba(under(n), T(t0, i) + 0.006, v * 0.35, 0.3); }
    }
    if (on("r")) {
      put("rise", () => I.whoosh(step * 8, 0.97, 260, 3600), t0, 0.3, { pan: -0.3, send: 0.3, late: 0 }); put("rise2", () => I.whoosh(step * 8, 0.97, 300, 3200), t0, 0.3, { pan: 0.35, send: 0.3, late: 0 });
      for (let i = 4; i < 16; i++) marimba([0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5), T(t0, i), 0.2 + i * 0.035, i % 2 ? 0.5 : -0.5);
      for (let i = 12; i < 16; i++) snap(T(t0, i), 0.16 + (i - 12) * 0.13);
    }
    if (on("R")) { put("riseh", () => I.whoosh(step * 4, 0.96, 240, 2600), t0, 0.26, { send: 0.4, late: 0 }); for (let i = 0; i < 8; i++) kalimba([0, 7, 12, 14, 16, 19, 24, 26][i], T(t0, i), 0.24 + i * 0.05, i % 2 ? 0.4 : -0.4, 0.6); }
  });
  hush = 1;
  for (const [t, kind, v = 0.8] of fx) {
    if (kind === "plop") { plop(-3, t, v); plop(9, t + 0.09, v * 0.4, 0.4); plop(4, t + 0.17, v * 0.28, -0.4); }
    if (kind === "whoosh") { put("wh1", () => I.whoosh(0.62, 0.62, 320, 2600), t - 0.38, v * 0.42, { pan: -0.55, send: 0.25, late: 0 }); put("wh2", () => I.whoosh(0.7, 0.66, 280, 2200), t - 0.42, v * 0.42, { pan: 0.5, send: 0.25, late: 0 }); }
    // 네 박 동안 차오른다 (해가 뜨며 로고로)
    if (kind === "rise") { put("riseh", () => I.whoosh(step * 4, 0.96, 240, 2600), t, v * 0.26, { send: 0.4, late: 0 }); [0, 7, 12, 14, 16, 19, 24, 26].forEach((n, i) => kalimba(n, T(t, i), v * (0.24 + i * 0.05), i % 2 ? 0.4 : -0.4, 0.6)); }
    if (kind === "boom") put("boom", () => I.boom(1), t, v * 0.7, { send: 0.12, late: 0 });
    if (kind === "spark") [24, 28, 31, 36, 38].forEach((n, i) => spark(n, t + i * 0.075, v * (0.9 - i * 0.1), (i % 2 ? 1 : -1) * (0.3 + i * 0.1)));
  }
  // 끝 화음: 줄을 훑듯 펼친 도 화음 위에 물방울 하나
  if (end !== undefined) {
    put("boom", () => I.boom(1), end, 0.55, { send: 0.12, late: 0 }); bass(-24, end, 0.9, 1.3); plop(-3, end, 0.7);
    [0, 7, 12, 14, 16, 19, 24, 28].forEach((n, i) => { kalimba(n, end + i * 0.03, 0.85 - i * 0.05, (i - 3.5) * 0.17, 0.7); pizz(n, end + i * 0.03, 0.5, (i - 3.5) * -0.15); });
    for (const n of [0, 7, 14, 16]) { keys(n, end, 0.6, 2.2, 0); pad(n, end, 1.1, 2.4, 0.3); }
    [31, 36, 40].forEach((n, i) => spark(n, end + 0.34 + i * 0.12, 0.6, i % 2 ? 0.6 : -0.6));
  }
};
