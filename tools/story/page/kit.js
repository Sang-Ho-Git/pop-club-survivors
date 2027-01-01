/** 이야기 영상의 연장통: 시간·탄성, 그림 굽기, 인형, 방울, 팡, 카메라. 모든 것은 시각 t의 함수다 (어느 프레임부터 그려도 같다) */
export const W = 1920;
export const H = 1080;
export const INK = "#170f3a";
export const HEX = { red: "#ff5470", blue: "#42a5ff", yellow: "#ffd43b", green: "#3ddc84" };
export const COLORS = ["red", "blue", "yellow", "green"];
export const TAU = Math.PI * 2;

/* ── 시간 ── */
export const clamp = (k, a = 0, b = 1) => Math.min(b, Math.max(a, k));
export const lerp = (a, b, k) => a + (b - a) * k;
export const E = {
  lin: (k) => k,
  in: (k) => k * k,
  in3: (k) => k * k * k,
  out: (k) => 1 - (1 - k) ** 2,
  out3: (k) => 1 - (1 - k) ** 3,
  io: (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2),
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  step: (k) => (k < 1 ? 0 : 1),
};
/** [시각, 값, 그 값으로 가는 탄력] 의 줄. 값은 수 또는 수의 배열 */
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = E.io] = keys[i];
    if (t < t1) {
      const [t0, v0] = keys[i - 1];
      const k = e((t - t0) / (t1 - t0));
      return Array.isArray(v1) ? v1.map((v, q) => lerp(v0[q], v, k)) : lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}
/** a에서 b까지 0→1 */
export const ramp = (t, a, b, e = E.io) => e(clamp((t - a) / (b - a)));
/** 튕기고 잦아드는 흔들림: t0에 세기 1로 시작 */
export const ring = (t, t0, hz = 4, fade = 6) => (t < t0 ? 0 : Math.exp(-(t - t0) * fade) * Math.cos((t - t0) * hz * TAU));
export const wob = (t, t0, hz = 4, fade = 6) => (t < t0 ? 0 : Math.exp(-(t - t0) * fade) * Math.sin((t - t0) * hz * TAU));
export const rnd = (n) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 차례로 켜지는 말: [[시각, 값], …] 가운데 지금 값 */
export const pick = (t, list) => {
  let v = list[0][1];
  for (const [at, x] of list) if (t >= at) v = x;
  return v;
};

/**
 * 폴짝폴짝: from에서 시작해 hops를 차례로 뛴다. hop = [뛰는 때, 떠 있는 시간, x, y, 높이, 움츠리는 시간]
 * 뛰기 전에는 움츠리고(예비 동작), 뜬 동안 빠르기만큼 늘어나고, 내려앉으면 납작해졌다가 출렁이며 돌아온다.
 */
export function hop(t, from, hops) {
  let [x, y] = from;
  let sq = 0;
  let vy = 0;
  let vx = 0;
  let air = 0;
  for (const [t0, dur, nx, ny, h, ant = 0.14, soft = 1] of hops) {
    const t1 = t0 + dur;
    if (t < t0 - ant) break;
    if (t < t0) {
      // 내려앉은 출렁임에 움츠림이 겹치면 종잇장이 된다: 더 큰 쪽만
      sq = Math.max(sq, 0.24 * soft * Math.sin(((t - t0 + ant) / ant) * Math.PI * 0.5));
      break;
    }
    if (t < t1) {
      const k = (t - t0) / dur;
      const x0 = x;
      const y0 = y;
      x = lerp(x0, nx, k);
      y = lerp(y0, ny, k) - 4 * h * k * (1 - k);
      vy = ((ny - y0) - 4 * h * (1 - 2 * k)) / dur;
      vx = (nx - x0) / dur;
      sq = -Math.min(0.24, Math.abs(vy) / 5200) * soft - 0.1 * soft * ring(t, t0, 5, 14);
      air = 1;
      return { x, y, sq, vx, vy, air, up: 4 * h * k * (1 - k) };
    }
    x = nx;
    y = ny;
    sq = 0.3 * soft * Math.min(1, h / 90 + 0.35) * ring(t, t1, 3.6, 7.5);
  }
  return { x, y, sq, vx, vy, air, up: 0 };
}
/** 눌림 sq(+ 납작, - 길쭉)를 가로·세로 배율로. 부피는 지킨다 */
export const squash = (sq) => {
  const sy = 1 - sq;
  return [1 / Math.sqrt(Math.max(0.3, sy)), sy];
};

/* ── 그림 굽기 ── */
const ART = new Map();
const canvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};
/** 빛: 밤이면 오른쪽 위 달빛과 왼쪽 아래 보랏빛 그늘, 낮이면 햇살. 그림마다 처음 쓸 때 입혀 둔다 */
let LIGHT = "night";
export const setLight = (l) => (LIGHT = l);
// [밝은 쪽 (soft-light), 그늘 (multiply)]. 덧칠하면 먹선이 뿌예지므로 먹선은 먹선대로 남는 방식으로 섞는다
const GLOW = { night: ["rgba(205,236,255,0.75)", "rgb(224,206,250)"], day: ["rgba(255,244,190,0.7)", "rgb(250,220,238)"] };
function lit(c, kind) {
  const o = canvas(c.width, c.height);
  const x = o.getContext("2d");
  x.drawImage(c, 0, 0);
  const [w, h] = [c.width, c.height];
  const wash = (mode, stops) => {
    const g = x.createLinearGradient(w * 0.72, h * 0.1, w * 0.3, h * 0.95);
    stops.forEach(([at, col]) => g.addColorStop(at, col));
    x.globalCompositeOperation = mode;
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  };
  wash("soft-light", [[0.05, GLOW[kind][0]], [0.5, "rgba(255,255,255,0)"]]);
  wash("multiply", [[0.45, "#fff"], [1, GLOW[kind][1]]]);
  x.globalCompositeOperation = "destination-in";
  x.drawImage(c, 0, 0);
  return o;
}
/** 카메라의 숨결: 멈춘 화면이 없게 아주 조금 떠다니며 천천히 다가간다 */
let AIR = { x: 0, y: 0, z: 0 };
export const setAir = (t, u) => (AIR = { x: 9 * Math.sin(t * 0.52) + 4 * Math.sin(t * 1.13 + 1), y: 5 * Math.sin(t * 0.41 + 2), z: 0.0045 * u });
/** 인형은 2.6배로 굽고 반씩 줄인 것을 함께 둔다 (작게 그릴 때 깨지지 않게) */
export async function bakeAll(art) {
  for (const [name, src] of Object.entries(art)) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
    await img.decode();
    const [iw, ih] = [img.naturalWidth, img.naturalHeight];
    const main = /^(olly|fizzy|cue|boomer|sand|king|moonking)\./.test(name);
    const k = main ? 2.6 : /^(bubble|charm)/.test(name) ? 2 : /^(block|bumper|keg|moon$)/.test(name) ? 1.6 : /^cloud/.test(name) ? 1.5 : /\./.test(name) && !/^(sky|back|mid)/.test(name) ? 1.3 : /^sky/.test(name) ? 1 : 1.35;
    const c = canvas(iw * k, ih * k);
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    const shade = /^(bubble|charm|king|moonking)\.|\.(base|top|back|footL|footR|body|hand|prop|hat|pal)$/.test(name) && !/^(back|mid|sky)\./.test(name);
    const mips = [{ c, k }];
    while (mips[mips.length - 1].k > 0.35 && !/^(sky|back|mid|palace)/.test(name)) {
      const p = mips[mips.length - 1];
      const q = canvas(p.c.width / 2, p.c.height / 2);
      const y = q.getContext("2d");
      y.imageSmoothingQuality = "high";
      y.drawImage(p.c, 0, 0, q.width, q.height);
      mips.push({ c: q, k: p.k / 2 });
    }
    ART.set(name, { mips, w: iw, h: ih, shade, lit: {} });
  }
}
/** 지금 붓의 배율에 맞는 크기를 골라 그린다. (x, y)는 그림 왼쪽 위 (원화 단위) */
export function put(ctx, name, x, y, alpha = 1) {
  const a = ART.get(name);
  if (!a) throw new Error(`없는 그림 ${name}`);
  const m = ctx.getTransform();
  const s = Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
  // 빛을 입힌 벌은 처음 쓸 때 만든다 (미리 다 만들면 기억 장치가 모자란다)
  const lot = a.shade ? (a.lit[LIGHT] ??= a.mips.map((m) => ({ c: null, k: m.k, src: m.c }))) : a.mips;
  let best = lot[0];
  for (const p of lot) if (p.k >= s * 0.98) best = p;
  const old = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = old * alpha;
  if (!best.c) best.c = lit(best.src, LIGHT);
  ctx.drawImage(best.c, x, y, a.w, a.h);
  ctx.globalAlpha = old;
}

/* ── 카메라: cam = {x, y, z, rot}. depth 1이 연기하는 자리, 0에 가까울수록 멀다 ── */
export function layer(ctx, cam, depth, fn) {
  const z = (1 + ((cam.z ?? 1) - 1) * (0.25 + 0.75 * depth)) * (1 + AIR.z * (0.3 + 0.7 * depth));
  ctx.save();
  ctx.translate(W / 2 + (cam.sx ?? 0) * depth, H / 2 + (cam.sy ?? 0) * depth);
  if (cam.rot) ctx.rotate(cam.rot * (0.4 + 0.6 * depth));
  ctx.scale(z, z);
  ctx.translate(-W / 2 - (cam.x + AIR.x - W / 2) * depth, -H / 2 - (cam.y + AIR.y - H / 2) * depth);
  fn(ctx);
  ctx.restore();
}
/** 흔들림: 큰 충격 [시각, 세기] 들 */
export function shake(t, hits) {
  let sx = 0;
  let sy = 0;
  for (const [t0, p] of hits) {
    if (t < t0 || t > t0 + 0.9) continue;
    const k = Math.exp(-(t - t0) * 7) * p;
    sx += Math.sin((t - t0) * 71) * k;
    sy += Math.cos((t - t0) * 83) * k;
  }
  return { sx, sy };
}

/* ── 얼굴 ── */
const P = (d) => new Path2D(d);
const MOUTH = {
  w: { d: P("M-12 29Q-6 37 0 30Q6 37 12 29") },
  smile: { d: P("M-13 29Q0 42 13 29") },
  flat: { d: P("M-10 33H10") },
  wavy: { d: P("M-16 34Q-11 28 -5 33T6 33T16 32") },
  frown: { d: P("M-12 37Q0 27 12 37") },
  smirk: { d: P("M-12 31Q6 44 20 25") },
  o: { d: P("M-8 35A8 9 0 1 0 8 35A8 9 0 1 0 -8 35Z"), fill: "#a8285a" },
  O: { d: P("M-17 38A17 21 0 1 0 17 38A17 21 0 1 0 -17 38Z"), fill: "#a8285a", tongue: P("M-11 50Q0 40 11 50Q0 60 -11 50Z") },
  joy: { d: P("M-19 26Q0 32 19 26Q19 55 0 55Q-19 55 -19 26Z"), fill: "#a8285a", tongue: P("M-10 48Q0 38 10 48Q0 55 -10 48Z") },
  yell: { d: P("M-26 22Q0 14 26 22Q31 62 0 64Q-31 62 -26 22Z"), fill: "#8c1c48", tongue: P("M-15 56Q0 42 15 56Q0 64 -15 56Z") },
  grin: { d: P("M-22 26Q0 34 22 26Q20 50 0 50Q-20 50 -22 26Z"), fill: "#fff", teeth: P("M-20 38Q0 44 20 38M0 31V49") },
  tight: { d: P("M-14 32L-7 36L0 31L7 36L14 32") },
};
const line = (ctx, p, w) => {
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.stroke(p);
};
const HAPPY = P("M-16 4Q0 -14 16 4");
const SHUT = P("M-16 0Q0 13 16 0");
const SQUEEZE = P("M-15 -8L10 0L-15 9");
/**
 * f = { eyes: open|happy|shut|squeeze|wink|half|star|dizzy, look: [x, y], lid: 0~1(감김), mouth, brow: brave|worry|up, wide: 눈 크기, turn: 고개, blush }
 */
export function face(ctx, f, t = 0) {
  const { eyes = "open", look = [0, 0], lid = 0, mouth = "w", brow = null, wide = 1, turn = 0, tilt = 0 } = f;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.translate(turn * 17, tilt * 8);
  ctx.fillStyle = "rgba(255,122,158,0.55)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 62 - turn * 5 * s * Math.sign(turn * s || 1), 30, 16, 10, 0, 0, TAU);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 34 * (1 - 0.06 * Math.abs(turn)), 4);
    const kind = eyes === "wink" ? (s > 0 ? "happy" : "open") : eyes;
    if (kind === "happy") line(ctx, HAPPY, 9);
    else if (kind === "shut") line(ctx, SHUT, 9);
    else if (kind === "squeeze") {
      ctx.scale(-s, 1);
      line(ctx, SQUEEZE, 9);
    } else if (kind === "dizzy") {
      ctx.beginPath();
      for (let k = 0; k < 40; k++) {
        const a = k * 0.34 + t * 9 * s;
        ctx.lineTo(Math.cos(a) * k * 0.46, Math.sin(a) * k * 0.46);
      }
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.scale(wide, wide * Math.max(0.08, 1 - lid));
      ctx.translate(look[0] * 5, look[1] * 5);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15.5, 22, 0, 0, TAU);
      ctx.fill();
      if (lid < 0.75) {
        ctx.fillStyle = "rgba(106,79,208,0.75)";
        ctx.beginPath();
        ctx.ellipse(1 + look[0] * 2, 10 + look[1] * 2, 9.5, 9, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(-4.5 + look[0] * 5, -9 + look[1] * 6, 6, 7.5, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(5 + look[0] * 3, 8 + look[1] * 3, 3, 0, TAU);
        ctx.fill();
      }
      if (kind === "half") {
        ctx.fillStyle = "#fff0d8";
        ctx.fillRect(-19, -26, 38, 22);
        ctx.lineWidth = 8;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(-18, -4);
        ctx.lineTo(18, -4);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (brow) {
      ctx.lineWidth = 8.5;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      if (brow === "brave") {
        ctx.moveTo(s * 53, -29);
        ctx.lineTo(s * 23, -20);
      } else if (brow === "worry") {
        ctx.moveTo(s * 52, -20);
        ctx.quadraticCurveTo(s * 36, -26, s * 22, -34);
      } else {
        ctx.moveTo(s * 50, -31);
        ctx.quadraticCurveTo(s * 36, -44, s * 22, -34);
      }
      ctx.stroke();
    }
  }
  const m = MOUTH[mouth];
  ctx.translate(look[0] * 3, look[1] * 2);
  if (m.fill) {
    ctx.fillStyle = m.fill;
    ctx.fill(m.d);
    if (m.tongue) {
      ctx.save();
      ctx.clip(m.d);
      ctx.fillStyle = "#ff8fa8";
      ctx.fill(m.tongue);
      ctx.restore();
    }
    if (m.teeth) line(ctx, m.teeth, 4);
  }
  line(ctx, m.d, 7.5);
  ctx.restore();
}

/** 저마다 다른 때에 깜빡인다 */
export const blink = (t, seed) => {
  const p = 2.6 + rnd(seed) * 2;
  const k = ((t + rnd(seed + 9) * p) % p) / 0.16;
  return k < 1 ? Math.sin(k * Math.PI) : 0;
};

/* ── 인형 ── */
const HANDS = { olly: [[-88, 50], [88, 50]], fizzy: [[-86, 54]], cue: [[-90, 58]], boomer: [[-88, 56]] };
/** 소품의 중심 (이곳을 축으로 돈다) */
const PROP = { fizzy: [99, 58], cue: [97, 56], boomer: [99, 60] };
export const FOOT = 112;
/** 짝꿍의 반지름과 자리 (몸 반지름 100 기준) */
export const PAL = { r: 37, x: 26, y: -127 };
/**
 * 한 명. p = { x, y(발밑), r, flip, rot, spin, sq, lean, face, hands: [[dx, dy], …], prop: [dx, dy, rot], hat: [dx, dy, rot], feet: [dx1, dy1, dx2, dy2], back: rot, buddy: {…}|false, shadow }
 */
/** 움직임 재기(--motion)용 기록: 누가 화면 어디에 얼마나 눌린 채 있나 */
export const note = (ctx, id, x, y, sq) => {
  if (!globalThis.__log) return;
  const m = ctx.getTransform();
  globalThis.__log.push([id, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, sq, x, y]);
};
export function who(ctx, id, p, t) {
  // 가만히 서 있어도 살아 있다: 숨, 무게 옮기기, 시선의 잔움직임. 사람마다 박자가 다르다
  if (!p.still) {
    const ph = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const pace = 0.85 + rnd(ph) * 0.4;
    const breath = Math.sin(t * 2.3 * pace + ph);
    const sway = Math.sin(t * 0.83 * pace + ph * 1.7) + 0.4 * Math.sin(t * 1.9 * pace + ph);
    const [hx, hy, hr] = p.hat ?? [0, 0, 0];
    const f = p.face ?? {};
    const n = Math.floor(t * 0.9 * pace + rnd(ph + 2));
    const dart = [(rnd(n + ph) - 0.5) * 0.34, (rnd(n * 1.7 + ph) - 0.5) * 0.22];
    p = {
      ...p, sq: (p.sq ?? 0) + 0.014 * breath, lean: (p.lean ?? 0) + 0.02 * sway,
      hat: [hx - 1.6 * sway, hy - 2.2 * Math.sin(t * 2.3 * pace + ph - 0.7), hr - 0.012 * sway],
      hands: [0, 1].map((i) => { const [a, b] = p.hands?.[i] ?? [0, 0]; return [a + 1.5 * sway, b + 3.4 * Math.sin(t * 2.3 * pace + ph - 0.5 - i * 0.6)]; }),
      face: { ...f, look: [(f.look?.[0] ?? 0) + dart[0], (f.look?.[1] ?? 0) + dart[1]] },
    };
  }
  const { x, y, r, flip = 1, rot = 0, spin = 0, sq = 0, lean = 0, alpha = 1 } = p;
  note(ctx, id, x, y, sq);
  const [sx, sy] = squash(sq);
  if (p.shadow !== undefined) groundShadow(ctx, x, p.shadow, r * 1.02 * clamp(1 - (p.shadow - y) / (r * 7), 0.35, 1), 0.5 * clamp(1 - (p.shadow - y) / (r * 9), 0.25, 1));
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.transform(flip * sx, 0, -lean * sy * flip, sy, 0, 0);
  if (spin) {
    ctx.translate(0, -r * 1.1);
    ctx.rotate(spin * flip);
    ctx.translate(0, r * 1.1);
  }
  ctx.scale(r / 100, r / 100);
  ctx.translate(0, -FOOT);
  const O = [-200, -260];
  if (!HANDS[id]) {
    put(ctx, `${id}.base`, ...O);
    face(ctx, p.face ?? {}, t);
    const [hx, hy, hr] = p.hat ?? [0, 0, 0];
    ctx.save();
    ctx.translate(hx * 0.4, hy * 0.4);
    ctx.rotate(hr * 0.3);
    put(ctx, `${id}.top`, ...O);
    ctx.restore();
    ctx.restore();
    return;
  }
  const feet = p.feet ?? [0, 0, 0, 0];
  if (id !== "olly" && id !== "fizzy") {
    ctx.save();
    ctx.translate(p.backAt?.[0] ?? 0, p.backAt?.[1] ?? 0);
    ctx.rotate(p.back ?? 0);
    put(ctx, `${id}.back`, ...O);
    ctx.restore();
  }
  put(ctx, `${id}.footL`, O[0] + feet[0], O[1] + feet[1]);
  put(ctx, `${id}.footR`, O[0] + feet[2], O[1] + feet[3]);
  put(ctx, `${id}.body`, ...O);
  face(ctx, p.face ?? {}, t);
  const [hx, hy, hr] = p.hat ?? [0, 0, 0];
  ctx.save();
  ctx.translate(hx, hy - 30);
  ctx.rotate(hr);
  ctx.translate(0, 30);
  put(ctx, `${id}.hat`, ...O);
  ctx.restore();
  if (id === "olly" && p.buddy !== false) {
    const b = p.buddy ?? {};
    ctx.save();
    ctx.translate(PAL.x + hx * 1.2 + (b.dx ?? 0), PAL.y + PAL.r + hy * 1.3 + (b.dy ?? 0));
    ctx.rotate(hr * 1.2 + (b.rot ?? 0));
    pal(ctx, { ...b, x: 0, y: 0, r: PAL.r }, t);
    ctx.restore();
  }
  const hands = p.hands ?? [];
  if (id === "olly") {
    // 손 그림은 왼손 한 장을 두 번 쓴다
    HANDS.olly.forEach(([ax, ay], i) => {
      const [dx, dy] = hands[i] ?? [0, 0];
      put(ctx, "olly.hand", O[0] + ax + 88 + dx, O[1] + ay - 50 + dy);
    });
  } else {
    const [dx, dy] = hands[0] ?? [0, 0];
    put(ctx, `${id}.hand`, O[0] + dx, O[1] + dy);
    if (p.prop !== false) {
      const [px, py, pr] = p.prop ?? [0, 0, 0];
      const [cx, cy] = PROP[id];
      ctx.save();
      ctx.translate(cx + px, cy + py);
      ctx.rotate(pr);
      put(ctx, `${id}.prop`, O[0] - cx, O[1] - cy);
      ctx.restore();
    } else {
      // 소품을 내려놓은 손
      const [ex, ey] = hands[1] ?? [0, 0];
      put(ctx, `${id}.hand`, O[0] + 176 + ex, O[1] + ey);
    }
  }
  ctx.restore();
}
/** 뛰는 데 따라 모자와 손이 뒤늦게 따라온다: hop()의 결과에서 */
export const follow = (h) => ({ hat: [clamp(-h.vx / 90, -9, 9), clamp(-h.vy / 70, -16, 14) + Math.max(0, h.sq) * 26, clamp(-h.vx / 6000, -0.12, 0.12)], lift: clamp(h.vy / 24, -30, 34) });

/** 짝꿍 방울. (x, y)는 발밑. p = { x, y, r, sq, rot, look, eyes, lid } */
export function pal(ctx, p, t) {
  const { x, y, r, sq = 0, rot = 0, look = [0, 0], eyes = "dot", lid = 0, mouth = "smile", flip = 1 } = p;
  if (x || y) note(ctx, "pal", x, y, sq);
  const [sx, sy] = squash(sq);
  if (p.shadow !== undefined) groundShadow(ctx, x, p.shadow, r * clamp(1 - (p.shadow - y) / (r * 9), 0.4, 1), 0.45);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale((flip * sx * r) / 37, (sy * r) / 37);
  ctx.translate(0, -37);
  put(ctx, "olly.pal", -60, -70);
  ctx.translate(look[0] * 7, look[1] * 5);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = ctx.fillStyle = INK;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(1 + s * 12, 4);
    if (eyes === "dot") {
      ctx.scale(1, Math.max(0.12, 1 - lid));
      const q = p.wide ?? 1;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5 * q, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-1.6 * q, -1.9 * q, 1.7 * q, 0, TAU);
      ctx.fill();
    } else {
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      if (eyes === "happy") ctx.arc(0, 3, 6, Math.PI * 1.1, Math.PI * 1.9);
      else if (eyes === "shut") ctx.arc(0, -3, 6, Math.PI * 0.1, Math.PI * 0.9);
      else {
        ctx.moveTo(-5 * -s, -4);
        ctx.lineTo(4 * -s, 0);
        ctx.lineTo(-5 * -s, 4);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  if (mouth === "smile") {
    ctx.moveTo(-4, 14);
    ctx.quadraticCurveTo(1, 19, 6, 14);
  } else if (mouth === "o") ctx.arc(1, 16, 3.4, 0, TAU);
  else {
    ctx.moveTo(-4, 16);
    ctx.lineTo(6, 16);
  }
  ctx.stroke();
  ctx.restore();
}

/* ── 색 방울 ── */
const MARK = {
  red: P("M-17 48A17 20 0 1 0 17 48A17 20 0 1 0 -17 48Z"),
  blue: P("M-19 32H19V62Q19 66 15 66H-15Q-19 66 -19 62Z"),
  yellow: P("M0 28L25 62H-25Z"),
  green: P("M0 26L21 48L0 70L-21 48Z"),
};
/** (x, y)는 몸 가운데. b = { color, x, y, r, sq, rot, look, lid, eyes, charm, wide } */
export function bubble(ctx, b, t = 0) {
  if (b.tag) note(ctx, b.tag, b.x, b.y, b.sq ?? 0);
  const { color, x, y, r, sq = 0, rot = 0, look = [0, 0], lid = 0, eyes = "open", wide = 1 } = b;
  const [sx, sy] = squash(sq);
  if (b.shadow !== undefined) groundShadow(ctx, x, b.shadow, r * 0.95 * clamp(1 - (b.shadow - y - r) / (r * 9), 0.4, 1), 0.42 * clamp(1 - (b.shadow - y - r) / (r * 12), 0.3, 1));
  ctx.save();
  // 눌릴 때 바닥을 붙인다
  ctx.translate(x, y + r);
  ctx.scale(sx, sy);
  ctx.translate(0, -r);
  if (rot) ctx.rotate(rot);
  ctx.scale(r / 100, r / 100);
  if (b.halo) {
    ctx.strokeStyle = "#fff8e7";
    ctx.lineWidth = 34 * b.halo;
    ctx.beginPath();
    ctx.arc(0, 0, 104, 0, TAU);
    ctx.stroke();
  }
  put(ctx, `bubble.${color}`, -115, -115);
  if (b.charm) put(ctx, `charm.${b.charm}`, -170, -210);
  if (b.dark) {
    // 어둠 속: 몸을 덮고 눈만 남긴다
    ctx.fillStyle = `rgba(16,8,44,${b.dark})`;
    ctx.beginPath();
    ctx.arc(0, 0, 105, 0, TAU);
    ctx.fill();
  }
  if (r > 5 && !b.plain) {
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 34, -8);
      if (eyes === "shut" || eyes === "squeeze") {
        ctx.lineWidth = 9;
        ctx.beginPath();
        if (eyes === "shut") {
          ctx.moveTo(-17, -2);
          ctx.quadraticCurveTo(0, 13, 17, -2);
        } else {
          ctx.moveTo(15 * s, -10);
          ctx.lineTo(-10 * s, 0);
          ctx.lineTo(15 * s, 10);
        }
        ctx.stroke();
      } else {
        ctx.scale(wide, wide * Math.max(0.08, 1 - lid));
        ctx.fillStyle = "#fff";
        ctx.lineWidth = 6.3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 21, 27, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(look[0] * 8, 4 + look[1] * 11, 12.5 / Math.sqrt(wide), 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(look[0] * 8 - 4, -1 + look[1] * 11, 4.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    if (!b.dark || b.dark < 0.6) {
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 6.7;
      ctx.fill(MARK[color]);
      ctx.stroke(MARK[color]);
    }
  }
  ctx.restore();
}
/** 어디를 보나: 그쪽으로 눈이 쏠린다 */
export const toward = (x, y, tx, ty) => {
  const l = Math.hypot(tx - x, ty - y) || 1;
  return [(tx - x) / l, (ty - y) / l];
};

export function groundShadow(ctx, x, y, rx, alpha = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.2);
  const g = ctx.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx * 1.15);
  g.addColorStop(0, `rgba(12,6,40,${alpha})`);
  g.addColorStop(1, "rgba(12,6,40,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.15, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ── 팡 ── */
const mixWhite = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (v) => Math.round(v + (255 - v) * k);
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
function spiky(ctx, x, y, r, inner, seed, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + turn;
    const d = i % 2 ? r * inner : r * (0.84 + rnd(seed + i) * 0.3);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}
export function star4(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}
/** 터지는 순간. age 초, 0.9초쯤이면 사라진다. big: 큰 팡은 조각이 많다 */
export function pop(ctx, x, y, r, color, age, seed = 0, big = 1) {
  if (age < 0 || age > 0.95) return;
  const hex = HEX[color] ?? color;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  const flash = age / 0.2;
  if (flash < 1) {
    const R = r * (1.05 + 0.75 * E.out3(flash));
    const g = ctx.createRadialGradient(x, y, R * 0.3, x, y, R * 1.7);
    g.addColorStop(0, hex + "90");
    g.addColorStop(1, hex + "00");
    ctx.fillStyle = g;
    ctx.fillRect(x - R * 2, y - R * 2, R * 4, R * 4);
    ctx.globalAlpha = flash < 0.6 ? 1 : 1 - (flash - 0.6) / 0.4;
    ctx.fillStyle = hex;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, r * 0.09);
    spiky(ctx, x, y, R, 0.58, seed, seed);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = mixWhite(hex, 0.55);
    spiky(ctx, x, y, R * 0.76, 0.6, seed + 3, seed + 0.1);
    ctx.fill();
    ctx.fillStyle = "#fffbe6";
    spiky(ctx, x, y, R * 0.5, 0.64, seed + 5, seed);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 막이 찢어진 고리
  const k = clamp(age / 0.42);
  if (k < 1) {
    const R = r * (1.1 + 1.5 * E.out3(k));
    for (const [c, w] of [[INK, 0.2], [mixWhite(hex, 0.25), 0.11]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(0.5, r * w * (1 - k));
      ctx.beginPath();
      for (let q = 0; q < 7; q++) {
        const a = (q / 7) * TAU + seed;
        ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
        ctx.arc(x, y, R, a, a + 0.62 * (1 - k * 0.6));
      }
      ctx.stroke();
    }
  }
  // 튀는 물방울: 멀리 갔다가 떨어진다
  const n = Math.round(9 * big);
  for (let q = 0; q < n; q++) {
    const life = 0.5 + rnd(seed + q * 3.1) * 0.42;
    const u = age / life;
    if (u >= 1) continue;
    const a = (q / n) * TAU + rnd(seed + q) * 0.7;
    const v = r * (2.4 + rnd(seed + q * 1.7) * 3.4) * (big > 1.4 ? 1.35 : 1);
    const d = v * (1 - Math.exp(-age * 5.5)) / 2.2;
    const px = x + Math.cos(a) * (r * 0.6 + d);
    const py = y + Math.sin(a) * (r * 0.6 + d) + 900 * age * age * 0.5;
    const s = r * (0.09 + rnd(seed + q * 5) * 0.12) * (1 - u * u);
    ctx.fillStyle = q % 4 === 0 ? "#fff" : q % 4 === 1 ? mixWhite(hex, 0.5) : hex;
    if (q % 4 === 0) star4(ctx, px, py, s * 2.6);
    else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, s * 0.5);
      ctx.beginPath();
      ctx.arc(px, py, s, 0, TAU);
      ctx.stroke();
      ctx.fill();
    }
  }
  ctx.restore();
}
/** 붙은 셋을 두르는 흰 테 (게임의 '붙었다' 표시) */
export function bond(ctx, list, k) {
  if (k <= 0) return;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = "#fff8e7";
  ctx.globalAlpha *= 0.6 + 0.4 * k;
  for (const b of list) {
    ctx.lineWidth = b.r * 2 + 20 * k * (b.r / 40);
    ctx.beginPath();
    for (const o of list) if (Math.hypot(o.x - b.x, o.y - b.y) < (o.r + b.r) * 1.25) {
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(o.x + 0.01, o.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
export function dust(ctx, x, y, age, size = 1, n = 7, color = "210,196,255") {
  if (age < 0 || age > 0.7) return;
  const k = age / 0.7;
  ctx.save();
  for (let q = 0; q < n; q++) {
    const s = q % 2 ? 1 : -1;
    const far = (26 + rnd(q + 2) * 62) * size * E.out3(k);
    ctx.fillStyle = `rgba(${color},${0.5 * (1 - k)})`;
    ctx.beginPath();
    ctx.arc(x + s * far, y - rnd(q + 7) * 30 * size * k - 5 * size, (8 + rnd(q) * 12) * size * (0.5 + k * 0.8), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
/** 걸음: 디딘 발은 땅에 붙어 뒤로 밀리고, 뜬 발은 들려 앞으로 온다. ph는 한 걸음마다 1씩, half는 보폭의 절반(몸 단위) */
export function gait(ph, half, lift = 28) {
  const foot = (q) => {
    const k = ((q % 2) + 2) % 2;
    return k < 1 ? [lerp(half, -half, k), 0] : [lerp(-half, half, E.io(k - 1)), -lift * Math.sin((k - 1) * Math.PI)];
  };
  return [...foot(ph), ...foot(ph + 1)];
}
/** 놀람 표시: 짧은 줄 셋 */
export function alert(ctx, x, y, age, size = 1, color = "#fff8e7") {
  if (age < 0 || age > 0.45) return;
  const k = E.out3(clamp(age / 0.18));
  ctx.save();
  ctx.lineCap = "round";
  ctx.globalAlpha = clamp((0.45 - age) / 0.15);
  for (const [c, w] of [[INK, 17], [color, 8]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w * size;
    ctx.beginPath();
    for (const a of [-0.55, 0, 0.55]) {
      ctx.moveTo(x + Math.sin(a) * 26 * size, y - Math.cos(a) * 26 * size);
      ctx.lineTo(x + Math.sin(a) * (30 + 34 * k) * size, y - Math.cos(a) * (30 + 34 * k) * size);
    }
    ctx.stroke();
  }
  ctx.restore();
}
/** 화면을 색으로 덮는다 */
export function veil(ctx, color, a) {
  if (a <= 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = clamp(a);
  ctx.fillStyle = color;
  ctx.fillRect(-10, -10, 99999, 99999);
  ctx.restore();
}

/* ── 둥근 것들의 굴림: 정한 씨앗으로 미리 굴려 두고 시각으로 꺼낸다 ── */
/**
 * o = { bodies: [{x, y, r, vx, vy, at(나타나는 때)}], ground(x), walls: (t) => [{x, y, r, bounce, vx}], secs, g, rest, fric }
 * 돌려주는 것: at(t) → [{x, y, sq, hit, live}]
 */
export function roll(o) {
  const HZ = 240;
  const SAVE = 60;
  const n = o.bodies.length;
  const b = o.bodies.map((q) => ({ x: q.x, y: q.y, vx: q.vx ?? 0, vy: q.vy ?? 0, r: q.r, m: q.m ?? q.r * q.r, at: q.at ?? 0, sq: 0, sqv: 0, live: false, drag: q.drag ?? 0 }));
  const frames = Math.ceil(o.secs * SAVE) + 2;
  const out = new Float32Array(frames * n * 4);
  const dt = 1 / HZ;
  const g = o.g ?? 2600;
  const rest = o.rest ?? 0.45;
  const hits = [];
  const cell = 130;
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < n; i++) {
      const k = (f * n + i) * 4;
      out[k] = b[i].x;
      out[k + 1] = b[i].y;
      out[k + 2] = b[i].sq;
      out[k + 3] = b[i].live ? 1 : 0;
    }
    for (let s = 0; s < HZ / SAVE; s++) {
      const t = f / SAVE + s * dt;
      const walls = o.walls ? o.walls(t) : [];
      const grid = new Map();
      for (let i = 0; i < n; i++) {
        const q = b[i];
        if (t < q.at) continue;
        q.live = true;
        q.vy += g * dt;
        o.push?.(q, t, dt, i);
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        // 몸의 출렁임
        q.sqv += (-q.sq * 900 - q.sqv * 22) * dt;
        q.sq += q.sqv * dt;
        const gy = o.ground(q.x, t);
        if (q.y + q.r > gy) {
          const slope = (o.ground(q.x + 4, t) - o.ground(q.x - 4, t)) / 8;
          const l = Math.hypot(1, slope);
          const [nx, ny] = [slope / l, -1 / l];
          q.y = gy - q.r;
          const vn = q.vx * nx + q.vy * ny;
          if (vn < 0) {
            const e = vn < -90 ? rest : 0;
            q.vx -= (1 + e) * vn * nx;
            q.vy -= (1 + e) * vn * ny;
            if (vn < -160) {
              q.sqv += Math.min(9, -vn * 0.012);
              hits.push([t, q.x, -vn, "ground", i]);
            }
          }
          q.vx *= 1 - (o.fric ?? 0.3) * dt;
        }
        for (const w of walls) {
          const dx = q.x - w.x;
          const dy = q.y - w.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < q.r + w.r) {
            const [nx, ny] = [dx / d, dy / d];
            q.x = w.x + nx * (q.r + w.r);
            q.y = w.y + ny * (q.r + w.r);
            const vn = (q.vx - (w.vx ?? 0)) * nx + q.vy * ny;
            if (vn < 0) {
              q.vx -= (1 + (w.bounce ?? 0.6)) * vn * nx;
              q.vy -= (1 + (w.bounce ?? 0.6)) * vn * ny;
              if (vn < -200) {
                q.sqv += 6;
                hits.push([t, q.x, -vn, "wall", i]);
              }
              o.onwall?.(q, t, i, -vn);
            }
          }
        }
        const key = Math.floor(q.x / cell) * 4096 + Math.floor(q.y / cell);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(i);
      }
      for (const [key, list] of grid)
        for (const dk of [0, 1, 4096, 4097, 4095]) {
          const other = grid.get(key + dk);
          if (!other) continue;
          for (const i of list)
            for (const j of other) {
              if (dk === 0 && j <= i) continue;
              const p = b[i];
              const q = b[j];
              if (p.ghost || q.ghost) continue;
              const dx = q.x - p.x;
              const dy = q.y - p.y;
              const R = (p.r + q.r) * (o.gap ?? 1);
              const d2 = dx * dx + dy * dy;
              if (d2 >= R * R || d2 === 0) continue;
              const d = Math.sqrt(d2);
              const [nx, ny] = [dx / d, dy / d];
              const m = p.m + q.m;
              const pen = (R - d) * 0.5;
              p.x -= nx * pen * (q.m / m);
              p.y -= ny * pen * (q.m / m);
              q.x += nx * pen * (p.m / m);
              q.y += ny * pen * (p.m / m);
              const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
              if (vn < 0) {
                const e = vn < -80 ? rest : 0;
                const im = ((1 + e) * vn) / (1 / p.m + 1 / q.m);
                p.vx += (im / p.m) * nx;
                p.vy += (im / p.m) * ny;
                q.vx -= (im / q.m) * nx;
                q.vy -= (im / q.m) * ny;
              }
            }
        }
    }
  }
  const get = (t, i) => {
    const q = clamp(t * SAVE, 0, frames - 2);
    const f = Math.floor(q);
    const k = q - f;
    const a = (f * n + i) * 4;
    const c = a + n * 4;
    return { x: lerp(out[a], out[c], k), y: lerp(out[a + 1], out[c + 1], k), sq: clamp(lerp(out[a + 2], out[c + 2], k), -0.3, 0.4), live: out[a + 3] > 0, vx: (out[c] - out[a]) * SAVE, vy: (out[c + 1] - out[a + 1]) * SAVE };
  };
  return { get, n, hits };
}
