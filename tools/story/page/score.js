/**
 * 이야기 영상의 소리. 효과음은 게임의 것(web/audio.ts)을 그대로 불러 쓰고, 게임에 없는 것과 음악은 같은 재료
 * (사인·삼각파 물방울, 거른 잡음, 4마디 도·라·파·솔 화음, 5음계)로 여기서 만든다. 파일은 없다.
 */
const RATE = 48000;
const CEIL = 0.88;
const LOUD = 2.75;
const C4 = 261.63;
const hz = (s) => C4 * 2 ** (s / 12);
const PENTA = [0, 2, 4, 7, 9];
const combo = (n) => 523.25 * 2 ** ((PENTA[n % 5] + 12 * Math.floor(n / 5)) / 12);
const rnd = (n) => {
  const v = Math.sin(n * 91.7 + 1.3) * 43758.5453;
  return v - Math.floor(v);
};

export async function mixdown(shots, secs, gameJs, brief = false, log = null) {
  const ctx = new OfflineAudioContext(2, Math.ceil(RATE * (secs + 0.05)), RATE);
  if (log) {
    // 발진기마다 높이와 때를 적는다 (효과음이 선율과 부딪치는지 셈하는 데 쓴다)
    const make = ctx.createOscillator.bind(ctx);
    ctx.createOscillator = () => {
      const o = make();
      const r = [0, 0, 0, 0, log.at];
      const set = o.frequency.setValueAtTime.bind(o.frequency);
      const slide = o.frequency.exponentialRampToValueAtTime.bind(o.frequency);
      o.frequency.setValueAtTime = (f, t) => ((r[1] = r[2] = f), set(f, t));
      o.frequency.exponentialRampToValueAtTime = (f, t) => ((r[2] = f), slide(f, t));
      const start = o.start.bind(o);
      const stop = o.stop.bind(o);
      o.start = (t) => ((r[0] = t), log.tones.push(r), start(t));
      o.stop = (t) => ((r[3] = t - r[0]), stop(t));
      return o;
    };
  }
  // 바깥 칸: 효과음과 음악을 따로 모은다. 울림은 짧은 방 하나
  const out = ctx.createGain();
  out.gain.value = 1.0;
  const press = ctx.createDynamicsCompressor();
  press.threshold.value = -14;
  press.ratio.value = 3;
  press.attack.value = 0.004;
  press.release.value = 0.16;
  out.connect(press).connect(ctx.destination);
  const fx = ctx.createGain();
  const music = ctx.createGain();
  fx.gain.value = 1.25;
  music.gain.value = 0.72;
  fx.connect(out);
  music.connect(out);
  const hall = ctx.createConvolver();
  const ir = ctx.createBuffer(2, RATE * 1.7, RATE);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (rnd(i * 1.13 + c * 7) * 2 - 1) * (1 - i / d.length) ** 3.4 * 0.35;
  }
  hall.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.2;
  music.connect(wet);
  const wetFx = ctx.createGain();
  wetFx.gain.value = 0.11;
  fx.connect(wetFx);
  wet.connect(hall);
  wetFx.connect(hall);
  hall.connect(out);
  const lanes = new Map();
  /** 같은 자리의 소리는 한 줄을 같이 쓴다 (음마다 만들면 굽는 데 여섯 배 걸린다) */
  const lane = (bus, gain, pan) => {
    const key = `${bus === music}|${gain.toFixed(2)}|${pan.toFixed(1)}`;
    const old = lanes.get(key);
    if (old) return old;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(bus);
    lanes.set(key, g);
    return g;
  };

  /* ── 게임의 효과음: 시각을 마음대로 정하는 가짜 소리판을 물려 부른다 ── */
  const kept = new Map();
  const real = [window.AudioContext, performance.now];
  let now = 0;
  const game = (name, t, args = [], gain = 1, pan = 0) => {
    const key = `${gain.toFixed(2)}|${pan.toFixed(2)}`;
    if (!kept.has(key)) {
      const made = [];
      const track = (n) => (made.push(n), n);
      const fake = {
        get currentTime() { return now; },
        sampleRate: RATE, state: "running", destination: lane(fx, gain, pan),
        createGain: () => ctx.createGain(), createBiquadFilter: () => ctx.createBiquadFilter(), createWaveShaper: () => ctx.createWaveShaper(),
        createStereoPanner: () => ctx.createStereoPanner(), createConvolver: () => ctx.createConvolver(), createDynamicsCompressor: () => ctx.createDynamicsCompressor(),
        createBuffer: (...a) => ctx.createBuffer(...a), createOscillator: () => track(ctx.createOscillator()), createBufferSource: () => track(ctx.createBufferSource()),
      };
      window.AudioContext = function () { return fake; };
      const timer = window.setInterval;
      window.setInterval = () => 0;
      const A = new Function(`${gameJs}; return A;`)();
      A.unlock();
      window.setInterval = timer;
      kept.set(key, { A, made });
    }
    const { A, made } = kept.get(key);
    now = Math.max(0, t);
    performance.now = () => t * 1000;
    A.sfx[name](...args);
    performance.now = real[1];
    // 같은 때 울리는 소리의 상한은 게임용이다. 여기서는 바로 비운다
    for (const n of made) n.onended?.();
    made.length = 0;
  };

  /* ── 같은 재료의 새 소리 ── */
  const tone = (t, f, dur, type, v, to, { bus = fx, pan = 0, at = 0.008, vib = 0 } = {}) => {
    if (t < 0 || t > secs || v <= 0.0005) return;
    if (log && bus === music && f > 62 && !(type === "sine" && to === 60)) log.notes.push([t, 12 * Math.log2(f / C4), dur, v]);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = vib;
      lg.gain.value = f * 0.03;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(lane(bus, 1, pan));
    o.start(t);
    o.stop(t + dur + 0.03);
  };
  let seed = 1;
  const noise = (t, dur, v, f, to, { q = 1, pan = 0, shape = "fall", type = "bandpass" } = {}) => {
    if (t < 0 || t > secs) return;
    const n = Math.floor(RATE * dur);
    const buf = ctx.createBuffer(1, n, RATE);
    const d = buf.getChannelData(0);
    let a = (seed += 7919);
    for (let i = 0; i < n; i++) {
      a = (a * 1664525 + 1013904223) >>> 0;
      const k = i / n;
      d[i] = ((a / 4294967296) * 2 - 1) * (shape === "fall" ? 1 - k : shape === "swell" ? Math.sin(k * Math.PI) : 1);
    }
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.value = v;
    s.connect(b).connect(g).connect(lane(fx, 1, pan));
    s.start(t);
  };
  const blip = (t, f, dur, v, rise = 1.9, o) => tone(t, f, dur, "sine", v, f * rise, o);
  const FX = {
    blip: (t) => (blip(t, 880, 0.08, 0.12, 1.3), blip(t + 0.1, 1175, 0.09, 0.12, 1.3)),
    hop: (t) => (blip(t, 300, 0.13, 0.2, 2.1), noise(t, 0.06, 0.05, 900, 1800)),
    tap: (t) => game("stick", t, [], 0.9),
    land: (t) => (tone(t, 210, 0.12, "sine", 0.24, 120), blip(t + 0.03, 640, 0.07, 0.14, 1.3)),
    bump: (t) => (tone(t, 260, 0.1, "sine", 0.26, 170), game("stick", t)),
    step: (t, k = 0) => blip(t, 330 * 2 ** (PENTA[k % 5] / 12), 0.07, 0.17, 1.45),
    stick: (t) => (game("stick", t, [], 1.3), tone(t, 196, 0.12, "sine", 0.18, 150)),
    pop: (t, n = 1, big = 0.9) => game("pop", t, [6, n], big),
    tinywave: (t) => [0, 0.16, 0.32].forEach((d, i) => blip(t + d, 990 + 90 * i, 0.05, 0.06, 1.25)),
    far: (t, v) => (tone(t, 92, 0.5, "sine", 0.24 * v, 40), noise(t, 0.3, 0.14 * v, 160, 70)),
    flood: (t, d) => {
      noise(t, d + 0.6, 0.9, 170, 240, { shape: "swell", type: "lowpass" });
      noise(t + 0.2, d, 0.12, 700, 900, { shape: "swell", q: 0.6 });
      for (let i = 0; i < 150; i++) {
        const k = rnd(i * 3.7);
        const w = Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 0.6;
        blip(t + 0.15 + k * d, 260 * 2 ** (PENTA[i % 5] / 12) * (1 + Math.floor(rnd(i) * 3) * 0.5), 0.05 + rnd(i + 2) * 0.05, 0.14 * w, 1.5, { pan: -0.7 + 1.4 * rnd(i + 9) });
      }
    },
    gleam: (t) => [12, 14, 16].forEach((s, i) => tone(t + i * 0.055, hz(s + 12), 0.3, "sine", 0.1)),
    thud: (t, p = 1) => (tone(t, 150 * p, 0.24, "sine", 0.5, 52 * p), noise(t, 0.12, 0.26, 420, 140)),
    pat: (t) => (noise(t, 0.05, 0.26, 700, 380), tone(t, 300, 0.06, "sine", 0.13, 230)),
    gasp: (t) => (blip(t, 520, 0.16, 0.2, 1.7), blip(t + 0.02, 780, 0.15, 0.1, 1.7)),
    patter: (t, k) => (noise(t, 0.035, 0.11, 520, 300), blip(t, k % 2 ? 390 : 330, 0.045, 0.1, 1.3)),
    sploop: (t, p) => (tone(t, 150 * p, 0.42, "sine", 0.25, 74 * p), tone(t + 0.1, 118 * p, 0.34, "sine", 0.2, 310 * p), noise(t + 0.02, 0.2, 0.12, 380, 900)),
    boing: (t, k) => {
      const v = k === 3 ? 0.42 : 0.17;
      const f = [196, 220, 247, 147][k];
      tone(t, f, k === 3 ? 0.9 : 0.55, "triangle", v, f * 1.5, { vib: k === 3 ? 9 : 7 });
      tone(t, f * 0.5, 0.3, "sine", v, f * 0.36);
    },
    snorepop: (t) => (blip(t, 1400, 0.05, 0.12, 0.7), noise(t, 0.02, 0.08, 4000)),
    wind: (t, d) => (noise(t, d, 0.1, 420, 260, { shape: "swell", q: 1.6 }), noise(t + 0.5, d * 0.5, 0.06, 900, 500, { shape: "swell", q: 2.2, pan: 0.5 }), noise(t + d * 0.35, d * 0.4, 0.06, 650, 1100, { shape: "swell", q: 2.4, pan: -0.5 })),
    slide: (t) => noise(t, 0.3, 0.24, 1500, 480, { q: 0.8 }),
    clang: (t, i, v) => (game("cushion", t, [i % 4], 0.8 + v * 0.7, 0.15), tone(t, 108, 0.2, "sine", 0.42 * v, 60), i === 0 && (tone(t, 1180, 0.7, "triangle", 0.12), tone(t, 1771, 0.5, "sine", 0.07))),
    stone: (t, v) => (tone(t, 96, 0.12, "sine", 0.3 * v, 58, { pan: 0.35 }), noise(t, 0.06, 0.13 * v, 300, 140, { pan: 0.35 })),
    tinyland: (t) => (blip(t, 760, 0.07, 0.2, 1.3), blip(t + 0.24, 700, 0.05, 0.08, 1.25)),
    aim: (t, k) => Array.from({ length: 6 }, (_, i) => blip(t + i * 0.055, 900 + k * 60 + i * 34, 0.028, 0.055, 1.1)),
    yawn: (t) => tone(t, 300, 0.62, "sine", 0.1, 190, { at: 0.2, vib: 5 }),
    cue: (t) => (noise(t, 0.03, 0.42, 2300, 1500), tone(t, 880, 0.08, "triangle", 0.3, 560), tone(t, 170, 0.12, "sine", 0.4, 80)),
    cushion: (t, n) => game("cushion", t, [n], [0, 1.3, 1.2, 0.8, 1, 0.55, 1, 1.4, 1.2][n], [0, 0.3, 0, 0.4, 0, -0.9, 0, -0.5, 0.1][n]),
    ahem: (t) => (noise(t, 0.08, 0.16, 420, 300), noise(t + 0.16, 0.1, 0.18, 380, 260)),
    tip: (t) => (blip(t, 660, 0.09, 0.15, 1.3), tone(t + 0.12, hz(24), 0.6, "sine", 0.1)),
    kegdown: (t) => (tone(t, 130, 0.22, "sine", 0.48, 60), noise(t, 0.08, 0.2, 800, 300)),
    fuse: (t, d) => { for (let i = 0; i < d * 34; i++) noise(t + i / 34 + rnd(i) * 0.012, 0.025, 0.05 + 0.09 * (i / (d * 34)), 4200 + rnd(i) * 2600, undefined, { q: 1.4, pan: 0.1 }); },
    turn: (t, k) => blip(t, [440, 494, 392][k], 0.06, 0.12, 1.2),
    bang: (t) => (game("boom", t, [], 1.6), game("bomb", t, [], 1.5), tone(t, 86, 0.9, "sine", 0.8, 32), noise(t, 0.7, 0.55, 900, 90, { q: 0.4 })),
    whoosh: (t, d) => noise(t, d, 0.2, 420, 1700, { shape: "swell", q: 0.7 }),
    moonopen: (t) => [19, 23, 26].forEach((s, i) => tone(t + i * 0.13, hz(s), 0.8, "sine", 0.09)),
    moonsigh: (t) => noise(t, 0.5, 0.1, 700, 330, { shape: "swell" }),
    plop: (t) => (tone(t, 190, 0.3, "sine", 0.56, 60), noise(t, 0.14, 0.24, 360, 120), blip(t + 0.16, 420, 0.09, 0.12, 0.6)),
    drone: (t, d) => { for (const [f, v] of [[55, 0.17], [82.5, 0.08], [58.3, 0.07]]) { tone(t, f, d * 0.75, "sine", v, undefined, { at: d * 0.3 }); } },
    eyes: (t) => { for (let i = 0; i < 10; i++) blip(t + 0.05 + i * 0.05 + rnd(i) * 0.03, 1100 + rnd(i + 3) * 700, 0.03, 0.05, 1.1, { pan: rnd(i) * 1.6 - 0.8 }); },
    kingcome: (t) => game("boss", t, [], 1.4),
    ho: (t, k) => (tone(t, [118, 110, 104, 98][k], 0.17, "triangle", 0.4, [96, 90, 84, 74][k]), tone(t, 235, 0.13, "sine", 0.13, 180)),
    ribbon: (t) => (tone(t, hz(24), 0.7, "sine", 0.17), tone(t + 0.09, hz(28), 0.7, "sine", 0.11)),
    strain: (t) => tone(t, 420, 0.24, "triangle", 0.12, 560, { vib: 24 }),
    lastpush: (t) => (blip(t, 500, 0.12, 0.16, 1.5), game("stick", t + 0.14, [], 1.2)),
    tinyhop: (t) => (blip(t, 700, 0.09, 0.15, 1.6), blip(t + 0.32, 780, 0.09, 0.15, 1.6)),
    reveal: (t) => { for (let i = 0; i < 9; i++) tone(t + i * 0.105, hz([0, 4, 7, 12, 16, 19, 24, 28, 31][i]), 1.3, "sine", 0.062, undefined, { pan: -0.7 + i * 0.17 }); },
    gulpking: (t) => tone(t, 190, 0.18, "sine", 0.22, 92),
    charge: (t) => (blip(t, 300, 0.26, 0.1, 1.5), blip(t + 0.3, 380, 0.26, 0.12, 1.6)),
    throwBall: (t) => (game("throwBall", t, [], 1.5), noise(t, 0.12, 0.14, 800, 2000)),
    kingthud: (t) => (tone(t, 120, 0.5, "sine", 0.9, 38), noise(t, 0.3, 0.42, 320, 90), tone(t + 0.12, 160, 0.4, "triangle", 0.14, 230, { vib: 11 })),
    kingpop: (t) => (game("bomb", t, [], 1.7), game("evolve", t, [], 1.1), [0, 0.05, 0.1, 0.15].forEach((d, i) => game("pop", t + d, [8, 5 + i * 2], 1.1, i * 0.4 - 0.6)), tone(t, 70, 1, "sine", 0.7, 30)),
    home: (t) => (tone(t, 230, 0.13, "sine", 0.26, 130), tone(t + 0.02, hz(21), 0.5, "sine", 0.12), tone(t + 0.02, hz(24), 0.5, "sine", 0.1)),
    crowndrop: (t) => [1397, 2093, 2794].forEach((f, i) => tone(t + i * 0.045, f, 0.4 - i * 0.08, "triangle", 0.15)),
    crownoff: (t) => (blip(t, 520, 0.14, 0.15, 1.8), [1319, 1568].forEach((f, i) => tone(t + 0.42 + i * 0.09, f, 0.2, "triangle", 0.06, undefined, { pan: -0.6 }))),
    scrape: (t) => noise(t - 0.3, 0.3, 0.11, 900, 500),
    finalpop: (t) => (game("pop", t, [8, 5], 1.6), game("bomb", t, [], 1.2), tone(t, 80, 0.7, "sine", 0.6, 34)),
  };
  for (const s of shots)
    for (const [u, name, ...args] of s.cues ?? []) {
      if (!FX[name]) throw new Error(`없는 소리 ${name}`);
      const t = s.at + s.outer(u);
      if (u >= s.skip - 0.05 && u < s.end) {
        if (log) log.cues.push([t, (log.at = name), args]);
        FX[name](Math.max(0, t), ...args);
      }
    }

  if (log) log.at = "음악";
  /* ── 음악 ── */
  // 컷 안의 시각 u가 영상의 어디인가. 줄임판처럼 한 컷이 여러 토막이면 그 토막에 든 음만 남는다
  const S = {};
  for (const { name } of shots) {
    const all = shots.filter((s) => s.name === name);
    S[name] = (u) => {
      if (all.length === 1 && !brief) return all[0].at + all[0].outer(u) + Math.min(0, u - all[0].skip) + Math.max(0, u - all[0].end);
      const s = all.find((q) => u >= q.skip - 0.01 && u < q.end);
      return s ? s.at + s.outer(u) : -9;
    };
  }
  const N = (t, semi, dur, v, type = "sine", pan = 0) => tone(t, hz(semi), dur, type, v, undefined, { bus: music, pan, at: 0.018 });
  const ROOTS = [0, -3, -7, -5];
  const ARP = [0, 7, 12, 16, 12, 7, 19, 12];
  /** 짝꿍의 노래: 컷마다 다른 옷을 입고 돌아온다 */
  const SONG = [7, 9, 12, null, 16, 14, 12, 9, 7, null, 4, 7, 9, null, null, null, 9, 12, 14, null, 19, 16, 14, 12, 14, null, 16, 14, 12, null, null, null];
  const KEYS = [0, -7, 0, -5, -3, -7, -5, 0];
  const drum = (t, v) => (tone(t, 150, 0.2, "sine", v, 60, { bus: music }), noise(t, 0.045, v * 0.3, 420, 180));
  const tick = (t, v) => noise(t, 0.025, v, 6800, undefined, { q: 1.5, pan: 0.25 });
  /** 편곡: full 세기 0~1 (낮은 음·화음·북), mel 노래의 크기 */
  const play = (from, to, step, { mel = 0.2, full = 1, start = 0, oct = 12, beat = 0 } = {}) => {
    for (let i = 0; ; i++) {
      const t = from + i * step;
      if (t > to - step * 0.4) break;
      const n = i + start;
      const key = KEYS[Math.floor(n / 4) % 8];
      const swing = n % 2 ? step * 0.08 : 0;
      if (n % 4 === 0) N(t, key - 12, step * 3.6, 0.26 * full, "triangle");
      if (n % 4 === 2) for (const c of [4, 7]) N(t, key + (key === -3 && c === 4 ? 3 : c), step * 1.1, 0.075 * full, "triangle", 0.2);
      N(t + swing, key + ARP[n % 8] - (key === -3 && ARP[n % 8] === 16 ? 1 : 0), step * 1.7, 0.075 * full, "sine", n % 2 ? 0.35 : -0.35);
      const s = SONG[n % 32];
      if (s !== null) {
        const long = SONG[(n + 1) % 32] === null ? 3 : 1.6;
        N(t + swing, s + oct, step * long, mel, "sine");
        N(t + swing, s + oct + 12, step * long * 0.6, mel * 0.22, "sine");
      }
      if (beat) {
        if (n % 4 === 0) drum(t, 0.34 * beat);
        if (n % 4 === 2) tick(t, 0.09 * beat);
        if (n % 2 === 1) tick(t + swing, 0.035 * beat);
      }
    }
  };
  // 1 밤 언덕: 드문드문. 노래의 첫머리만 멀리서
  if (S["1 밤 언덕"]) {
    const n = S["1 밤 언덕"];
    [[0.7, -12], [0.7, 7], [1.3, 12], [1.9, 16], [2.5, 19]].forEach(([u, s]) => N(n(u), s, 1.8, s < 0 ? 0.2 : 0.09, s < 0 ? "triangle" : "sine", s % 3 ? 0.3 : -0.3));
    [[3.2, -15], [3.8, 4], [4.4, 9], [5.0, -19], [5.0, 5]].forEach(([u, s]) => N(n(u), s, 1.7, s < 0 ? 0.17 : 0.07, s < 0 ? "triangle" : "sine", 0.2));
    [[6.3, 19], [6.5, 21], [6.7, 24], [7.12, 28], [7.12, -12]].forEach(([u, s]) => N(n(u), s, 0.9, s < 0 ? 0.18 : 0.1));
  }
  // 3 떼: 짧은 저음이 쫓아온다. 떼가 빠지면 뚝 끊기고, 빈 머리 위에 한 음
  if (S["3 떼"]) {
    const n = S["3 떼"];
    for (let i = 0; i < 25; i++) {
      const u = 0.2 + i * 0.185;
      const k = Math.min(1, i / 6);
      N(n(u), [-15, -15, -3, -15, -14, -14, -2, -14][i % 8], 0.17, 0.25 * k, "triangle");
      if (i % 4 === 0) drum(n(u), 0.34 * k);
      if (i % 8 === 4) for (const c of [9, 12, 15]) N(n(u), c, 0.3, 0.07 * k, "triangle", 0.3);
    }
    N(n(6.62), 9, 1.3, 0.13);
  }
  // 4 젤리 길: 씩씩한 걸음 노래가 젤리에 빠져 함께 늘어지고 낮아진다
  if (S["4 젤리 길"]) {
    const n = S["4 젤리 길"];
    let u = 0.28;
    let step = 0.215;
    for (let i = 0; u < 6.4; i++) {
      const deep = Math.max(0, u - 2.02);
      const low = -Math.min(5, deep * 1.15);
      step = u < 2 ? 0.215 : Math.min(0.62, 0.34 + deep * 0.08);
      const v = u < 2 ? 1 : 0.95;
      if (i % 2 === 0) N(n(u), KEYS[Math.floor(i / 8) % 8] - 12 + (i % 4 ? 7 : 0) + low, step * 0.95, 0.25 * v, "triangle");
      else N(n(u), KEYS[Math.floor(i / 8) % 8] + 4 + low, step * 0.6, 0.09 * v, "triangle", 0.25);
      const s = SONG[i % 32];
      if (s !== null) tone(n(u), hz(s + 12 + low), step * 1.5, "sine", 0.16 * v, deep ? hz(s + 11.4 + low) : undefined, { bus: music, at: 0.018 });
      u += step;
    }
  }
  // 5 돌방울 사태: 둥둥 방울의 박자(1.6Hz)로 조여 오다가, 막는 순간 세 음
  if (S["5 돌방울 사태"]) {
    const n = S["5 돌방울 사태"];
    for (let i = 0; i < 6; i++) {
      const u = 0.1 + i * 0.3125;
      drum(n(u), 0.2 + i * 0.035);
      N(n(u), -15 + (i % 2), 0.3, 0.17, "triangle");
    }
    [[2.55, 0], [2.7, 7], [2.85, 12]].forEach(([u, s]) => [0, 4, 7].forEach((c) => N(n(u), s + c - (c ? 0 : 12), u > 2.8 ? 1.2 : 0.2, 0.1, "triangle")));
    [[3.95, 7], [4.15, 9], [4.35, 12]].forEach(([u, s]) => N(n(u), s + 12, 0.8, 0.09));
  }
  // 6 각 재기: 살금살금. 치고 나면 아무 소리도 없다
  if (S["6 각 재기"]) {
    const n = S["6 각 재기"];
    const sneak = [-12, null, -5, null, -8, null, -5, -6];
    for (let i = 0; i < 14; i++) {
      const u = 0.42 + i * 0.27;
      if (u > 3.85) break;
      const s = sneak[i % 8];
      if (s !== null) N(n(u), s, 0.13, 0.24, "triangle");
      if (i % 4 === 2) tick(n(u), 0.05);
    }
    [[8.86, 7], [9.0, 9], [9.14, 12]].forEach(([u, s]) => N(n(u), s + 12, 0.7, 0.12));
  }
  // 7 폭죽 통: 심지가 짧아질수록 잦아지는 한 음
  if (S["7 폭죽 통"]) {
    const n = S["7 폭죽 통"];
    let u = 0.9;
    for (let i = 0; u < 2.9; i++) {
      N(n(u), i % 2 ? -11 : -12, 0.1, 0.16 + i * 0.008, "triangle");
      u += Math.max(0.075, 0.3 - i * 0.021);
    }
  }
  // 밤하늘: 노래가 처음으로 활짝
  if (S["7 밤하늘"]) {
    const n = S["7 밤하늘"];
    play(n(0.05), n(2.5), 0.172, { mel: 0.26, beat: 1, full: 1.15 });
    [[3.05, 19], [3.35, 23], [3.65, 26]].forEach(([u, s]) => N(n(u), s, 1.1, 0.09));
  }
  // 8 대왕: 짝꿍이 나오는 두 초만 오르골
  if (S["8 무지개 대왕"]) {
    const n = S["8 무지개 대왕"];
    [7, 9, 12, null, 16, 14, 12, 9].forEach((s, i) => s !== null && (N(n(5.66 + i * 0.22), s + 24, 0.5, 0.11), N(n(5.66 + i * 0.22), s + 36, 0.2, 0.025)));
    N(n(5.66), 0, 1.6, 0.12, "triangle");
    N(n(6.6), 5, 1.2, 0.1, "triangle");
  }
  // 9 공 하나: 팡마다 화음이 한 칸씩 오른다
  if (S["9 공 하나"]) {
    const n = S["9 공 하나"];
    [[2.42, 0], [3.04, 5], [3.44, 7], [3.78, 12]].forEach(([u, r], k) => {
      [0, 4, 7, 12].forEach((c, i) => N(n(u) + i * 0.035, r + c, 0.75, 0.13, "triangle", i * 0.2 - 0.3));
      N(n(u), r - 24, 0.6, 0.34, "triangle");
      drum(n(u), 0.4 + k * 0.05);
      for (let i = 0; i < 6; i++) blip(n(u) + 0.05 + i * 0.05, combo(k * 2 + i), 0.06, 0.1, 1.5, { pan: -0.5 + i * 0.2 });
    });
  }
  // 10 아침: 온전한 노래. 짝꿍이 빨강을 보는 순간 멈추고 다시 살금살금, 마지막은 정적
  if (S["10 아침"]) {
    const n = S["10 아침"];
    play(n(0.62), n(5.28), 0.19, { mel: 0.22, full: 1.05, beat: 0.75, oct: 12 });
    [0.62, 2.14, 3.66].forEach((u, k) => [[0, 7, 16], [-7, 5, 12], [0, 7, 16]][k].forEach((s) => tone(n(u), hz(s), 1.7, "triangle", 0.06, undefined, { bus: music, at: 0.4 })));
    [[5.62, -12], [5.86, -5], [6.1, -8], [6.34, -5], [6.58, -12], [6.82, -5]].forEach(([u, s]) => N(n(u), s, 0.13, 0.22, "triangle"));
  }
  // 11 로고: 노래의 마지막 마디
  if (S["11 팡"]) {
    const n = S["11 팡"];
    const st = 0.17;
    [[0, 7], [1, 9], [2, 12], [4, 16], [5, 14], [6, 16], [8, 24]].forEach(([i, s]) => {
      const t = n(0.34 + i * st);
      N(t, s + 12, i === 8 ? 1.9 : 0.35, 0.24);
      N(t, s, i === 8 ? 1.6 : 0.3, 0.09, "triangle");
    });
    [[0.34, 5], [1.02, 7], [1.7, 0]].forEach(([u, r]) => {
      [-12, 0, 4, 7].forEach((c) => N(n(u), r + c, u > 1.6 ? 1.7 : 0.7, c < 0 ? 0.28 : 0.09, "triangle"));
      drum(n(u), 0.36);
    });
    blip(n(2.35), 880, 0.08, 0.1, 1.3);
    blip(n(2.46), 1175, 0.09, 0.1, 1.3);
  }

  if (brief) {
    // 줄임판: 첫 토막과 떼 밑에 잰걸음을 깔아 이어 준다
    for (let i = 0; i < 18; i++) {
      const t = 0.12 + i * 0.172;
      N(t, KEYS[Math.floor(i / 4) % 8] - 12 + (i % 2 ? 7 : 0), 0.15, 0.24, "triangle");
      const s = SONG[i];
      if (s !== null) N(t, s + 12, 0.27, 0.15);
      if (i % 4 === 2) tick(t, 0.06);
    }
  }
  const buf = await ctx.startRendering();
  [window.AudioContext, performance.now] = real;
  // 크기 맞추기: 들리는 크기를 -16 LUFS 언저리로 올리고, 넘치는 순간만 5ms 앞서 눌러 -1dB를 넘지 않게 한다
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  let peak = 0;
  for (const c of ch) for (const v of c) peak = Math.max(peak, Math.abs(v));
  const lift = LOUD / Math.max(peak, 0.01);
  const len = ch[0].length;
  const LOOK = Math.round(RATE * 0.005);
  const need = new Float32Array(len).fill(1);
  for (let i = 0; i < len; i++) {
    const v = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i])) * lift;
    if (v > CEIL) for (let k = Math.max(0, i - LOOK), w = CEIL / v; k <= i; k++) if (need[k] > w) need[k] = w;
  }
  let env = 1;
  for (let i = 0; i < len; i++) {
    env += (need[i] - env) * (need[i] < env ? 0.02 : 0.00025);
    for (const c of ch) {
      const v = c[i] * lift * env;
      c[i] = Math.abs(v) > CEIL ? Math.sign(v) * CEIL : v;
    }
  }
  const g = 1;
  const n = Math.round(secs * RATE);
  const file = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => [...s].forEach((c, i) => file.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); file.setUint32(4, 36 + n * 4, true); str(8, "WAVEfmt "); file.setUint32(16, 16, true); file.setUint16(20, 1, true); file.setUint16(22, 2, true);
  file.setUint32(24, RATE, true); file.setUint32(28, RATE * 4, true); file.setUint16(32, 4, true); file.setUint16(34, 16, true); str(36, "data"); file.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) file.setInt16(44 + (i * 2 + c) * 2, Math.max(-1, Math.min(1, ch[c][i] * g)) * 32767, true);
  return file.buffer;
}
