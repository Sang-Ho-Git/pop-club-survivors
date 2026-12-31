/**
 * 영상의 효과음(새 음색). 언제 무엇이 나는지는 게임이 정한 그대로(찍을 때 적은 이름·인자·프레임)이고, 음색만 instruments.js의 악기로 바꾼다.
 *  - 팡: 물방울 '폭' + 연쇄 단계마다 5음계를 한 칸씩 오르는 마림바, 셋째부터 글로켄(첼레스타)이 얹힌다. 큰 무리일수록 낮고 묵직하다
 *  - 쿠션: 나무 막대 '톡', 튕길 때마다 한 칸씩 오른다
 * events: [시각(초), 이름, 인자, 좌우(-1~1)]
 */
window.promoSfx = (ctx, bus, room, I, rnd) => {
  const PENTA = [0, 2, 4, 7, 9];
  /** 게임의 comboPitch와 같은 계단 (0이 도5 = 12) */
  const climb = (k) => { const at = Math.min(Math.max(0, k), 13); return 12 + PENTA[at % 5] + 12 * Math.floor(at / 5); };
  const cache = new Map();
  const put = (key, make, t, v, pan = 0, send = 0.25) => {
    const k = `${key}|${rnd() < 0.5 ? 0 : 1}`;
    let b = cache.get(k);
    if (!b) { const x = make(); b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); cache.set(k, b); }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = b; s.playbackRate.value = 2 ** ((rnd() * 10 - 5) / 1200); g.gain.value = v * (0.93 + rnd() * 0.14); p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    s.connect(g).connect(p).connect(bus);
    if (send) { const w = ctx.createGain(); w.gain.value = send; p.connect(w).connect(room); }
    s.start(Math.max(0, t));
  };
  const marimba = (n, t, v, pan, send) => put(`ma${n}`, () => I.marimba(n, 0.85), t, v, pan, send);
  const kalimba = (n, t, v, pan, send) => put(`ka${n}`, () => I.kalimba(n, 0.8), t, v, pan, send);
  const glock = (n, t, v, pan, send = 0.5) => put(`ce${n}`, () => I.celesta(n, 0.8), t, v, pan, send);
  const plop = (n, t, v, pan, send) => put(`pl${n}`, () => I.plop(n, 1), t, v, pan, send);
  const S = {
    pop(t, pan, size = 3, depth = 0) {
      const n = climb(depth), big = Math.min(1, Math.max(0, size - 3) / 7);
      plop(-2 - Math.round(big * 5) + PENTA[depth % 5], t, 0.62 + big * 0.2, pan, 0.22);
      marimba(n, t + 0.004, 0.42 + Math.min(0.12, depth * 0.015), pan * 0.6, 0.25);
      if (depth >= 2) glock(n + 12, t + 0.006, 0.12 + Math.min(0.14, depth * 0.018), pan * 0.4);
      if (size >= 5) { marimba(n - 12, t + 0.01, 0.3 + big * 0.12, pan * 0.4, 0.2); plop(4, t + 0.05, 0.22, pan + 0.25, 0.3); plop(9, t + 0.09, 0.16, pan - 0.25, 0.3); }
    },
    throwBall(t, pan) { put("th", () => I.whoosh(0.16, 0.3, 500, 1700), t, 0.32, pan, 0.1); plop(-8, t, 0.2, pan, 0.08); },
    cushion(t, pan, n = 1) { marimba(climb(n + 2), t, 0.36, pan, 0.22); put("wood", () => { const x = I.marimba(31, 1); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / 900); return x; }, t, 0.3, pan, 0.2); },
    stick(t, pan) { plop(2, t, 0.16, pan, 0.1); },
    warn(t) { marimba(-8, t, 0.4, -0.1, 0.2); marimba(-12, t + 0.16, 0.42, 0.1, 0.2); },
    zap(t, pan) { [26, 31, 28, 33].forEach((n, i) => glock(n, t + i * 0.022, 0.12, pan + (i % 2 ? 0.3 : -0.3))); },
    clap(t) { put("cl", () => I.snap(1), t, 0.34, -0.1, 0.3); put("cl", () => I.snap(1), t + 0.085, 0.28, 0.12, 0.3); },
    // 저금통: 동전이 찰수록 한 칸씩 오르고, 다 차면 셋이 겹쳐 울리고, 깨질 때 묵직한 '폭' 뒤로 동전이 흩어진다
    coin(t, pan, fill = 0) { glock(24 + PENTA[Math.min(4, Math.floor(fill * 5))], t, 0.1, pan, 0.25); },
    bankFull(t, pan) { [24, 28, 31].forEach((n, i) => glock(n, t + i * 0.05, 0.16, pan + (i - 1) * 0.2)); },
    bank(t, pan) { plop(-9, t, 0.6, pan, 0.25); [31, 28, 33, 36, 31].forEach((n, i) => glock(n, t + 0.05 + i * 0.045, 0.14, (i % 2 ? 0.35 : -0.35))); },
    chest(t) { [16, 21, 24, 28].forEach((n, i) => kalimba(n, t + i * 0.06, 0.3, (i - 1.5) * 0.2, 0.4)); },
    clear(t) { [12, 14, 16, 19, 21, 24].forEach((n, i) => { kalimba(n, t + i * 0.08, 0.42, (i - 2.5) * 0.18, 0.4); marimba(n - 12, t + i * 0.08, 0.2, (i - 2.5) * -0.15, 0.3); }); [12, 16, 19, 24].forEach((n, i) => { kalimba(n, t + 0.5 + i * 0.012, 0.4, (i - 1.5) * 0.3, 0.6); glock(n + 12, t + 0.5 + i * 0.03, 0.14, (i - 1.5) * -0.3); }); put("boom", () => I.boom(1), t, 0.5, 0, 0.1); },
    tally(t, pan, k = 0.5) { marimba(24 + PENTA[Math.min(4, Math.floor(k * 5))], t, 0.1, 0, 0.1); },
    tallyEnd(t) { glock(28, t, 0.14, -0.1); glock(36, t + 0.06, 0.16, 0.15); },
    card(t) { [24, 28, 31, 36].forEach((n, i) => glock(n, t + 1.18 + i * 0.06, 0.2, (i - 1.5) * 0.25)); },
  };
  return (events) => { const missing = new Set(); for (const [t, name, args, pan = 0] of events) S[name] ? S[name](t, pan, ...args) : missing.add(name); return [...missing]; };
};
