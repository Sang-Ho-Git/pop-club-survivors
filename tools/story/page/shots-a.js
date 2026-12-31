/** 컷 1~4: 밤 언덕, 방울 하나, 떼, 젤리 길 */
import { W, H, TAU, HEX, COLORS, clamp, lerp, E, kf, ramp, ring, wob, rnd, pick, hop, squash, layer, shake, who, pal, bubble, toward, blink, follow, pop, bond, dust, alert, veil, roll, PAL, star4, put } from "./kit.js";
import { backdrop, land, jelly, vignette } from "./sets.js";

/** 언덕의 땅 */
export const hill = (x) => 800 + ((x - 960) / 1500) ** 2 * 170;
export const R = 92;
const onHead = (x, y, r = R, flip = 1) => [x + ((PAL.x * r) / 100) * flip, y - ((112 - PAL.y - PAL.r) * r) / 100];

/* ───── 1. 밤 언덕: 짝꿍의 버릇 ───── */
const REDS = [[1300, 45], [1390, 45]];
const night = {
  name: "1 밤 언덕",
  skip: 0.4,
  end: 7.8,
  caps: [[2.7, 5.9, { ko: ["몽글의 짝꿍은 같은 색만 보면 모은다."], en: ["Puffy's buddy can't leave matching colors apart."] }]],
  cues: [[2.35, "blip", 0], [3.2, "hop"], [3.66, "tap"], [3.98, "bump"], [4.3, "step", 0], [4.62, "step", 1], [4.94, "step", 2], [5.28, "stick"], [5.86, "pop", 1], [6.62, "hop"], [7.12, "land"]],
  draw(ctx, u) {
    const cam = { x: 960, y: kf(u, [[0, 40], [0.35, 40], [2.5, 540, E.io]]), z: kf(u, [[0, 1.12], [2.6, 1.34], [3.2, 1.36], [5.3, 1.5], [6.5, 1.5], [7.9, 1.66]]) };
    cam.x = kf(u, [[2.2, 850], [3.3, 850], [5.3, 1060], [6.3, 1040], [7.3, 900]]);
    cam.y += (cam.z - 1) * 235;
    backdrop(ctx, "night", cam, u, { moon: [1500, 20, 1.05] });
    layer(ctx, cam, 1, () => {
      land(ctx, hill, "night");
      const px = 880;
      // 잠깐 혼자인 빨강: 달을 보며 들어온다
      const lone = hop(u, [250, hill(250)], [[0.9, 0.36, 330, hill(330), 46], [1.42, 0.36, 410, hill(410), 46], [1.94, 0.38, 505, hill(505), 50]]);
      let red = { x: lone.x, y: lone.y, sq: lone.sq, look: pick(u, [[0, [1, 0]], [2.3, [0.3, -0.9]], [3.6, [-0.9, 0]], [3.98, [1, 0.2]]]) };
      // 짝꿍이 밀 때마다 한 번씩 통 튄다
      const push = [[3.98, 0.32, 690, hill(690), 60, 0.02], [4.3, 0.32, 875, hill(875), 34, 0.02], [4.62, 0.32, 1050, hill(1050), 34, 0.02], [4.94, 0.34, 1210, hill(1210), 40, 0.02]];
      if (u > 3.9) {
        const h = hop(u, [505, hill(505)], push);
        red = { ...red, x: h.x, y: h.y, sq: h.sq, wide: u < 4.6 ? 1.12 : 1 };
      }
      const [hx, hy] = onHead(px, hill(px));
      const away = u > 3.2 && u < 7.12;
      const jump = hop(u, [hx, hy], [[3.2, 0.46, 430, hill(430), 150, 0.2], [3.86, 0.14, 474, hill(474), 6, 0.1], [4.14, 0.18, 620, hill(620), 26, 0.06], [4.46, 0.18, 806, hill(806), 22, 0.06], [4.78, 0.18, 985, hill(985), 22, 0.06], [5.1, 0.2, 1122, hill(1122), 24, 0.06], [5.5, 0.22, 1085, hill(1085), 40, 0.08], [6.1, 0.3, 1085, hill(1085), 85, 0.1], [6.62, 0.5, hx, hy, 170, 0.2]]);
      const b0 = kf(u, [[2.2, 0], [2.36, 0.18], [2.5, -0.26], [2.75, 0]]);
      const seen = u > 2.36;
      const palLook = pick(u, [[0, [0, 0]], [2.36, [-1, 0.2]], [2.68, [1, 0.3]], [2.94, [-1, 0.3]], [3.9, [1, 0.1]], [6.0, [0, -0.4]], [6.4, [-1, -0.3]], [7.2, [0, 0.2]]]);
      const popped = u - 5.86;
      const h1 = follow({ vx: 0, vy: 0, sq: 0 });
      // 몽글: 졸다가, 짝꿍이 뛰어내리는 힘에 눌리고, 눈으로 좇는다
      const breathe = Math.sin(u * 2.1) * 0.018;
      const kick = 0.13 * ring(u, 3.2, 3, 6) + 0.2 * ring(u, 7.12, 3.2, 6) + (u > 3.02 && u < 3.2 ? 0.06 * ramp(u, 3.02, 3.2) : 0);
      const mx = away ? clamp((jump.x - px) / 330, -1, 1) : pick(u, [[0, 0], [2.6, -0.6], [3.2, -1]]);
      who(ctx, "olly", {
        x: px, y: hill(px), r: R, shadow: hill(px),
        sq: breathe + kick - 0.1 * ring(u, 5.88, 3, 5),
        lean: away ? mx * 0.05 : 0,
        buddy: away ? false : { sq: b0 + 0.3 * ring(u, 7.12, 3.4, 7), look: palLook, lid: seen && u < 7.2 ? 0 : u > 7.3 ? 0 : 0.55 + 0.1 * Math.sin(u * 2), eyes: u > 7.3 ? "happy" : "dot", wide: seen && u < 3.3 ? 1.25 : 1 },
        hat: [0, 0, wob(u, 3.2, 2.6, 5) * 0.1 + wob(u, 7.12, 2.6, 5) * 0.08],
        hands: popped > 0 && u < 7 ? [[-10 - 8 * Math.sin(u * 16), -48 - 14 * Math.abs(Math.sin(u * 9))], [10 + 8 * Math.sin(u * 16), -48 - 14 * Math.abs(Math.sin(u * 9))]] : [[0, 2 * Math.sin(u * 2.1)], [0, 2 * Math.sin(u * 2.1)]],
        face: {
          eyes: u < 2.5 ? "shut" : popped > 0.05 && u < 6.7 ? "happy" : u > 7.35 ? "happy" : "open",
          mouth: popped > 0 && u < 6.9 ? "joy" : u < 2.5 ? "o" : "w",
          look: away ? [mx, clamp((jump.y - 720) / 300, -0.8, 0.5)] : pick(u, [[0, [0, 0]], [2.6, [-0.6, -0.4]], [6.9, [0.3, -1]]]),
          turn: kf(u, [[2.6, 0], [3.4, -0.8], [4.2, -0.8], [5.1, 0.8], [6.5, 0.7], [7.1, 0]]),
          lid: u > 2.5 ? blink(u, 3) : 0,
          wide: 1 + 0.1 * ring(u, 2.6, 2, 5),
        },
      }, u);
      void h1;
      // 기다리는 둘
      const swell = ramp(u, 5.3, 5.8, E.lin);
      const trio = [
        ...REDS.map(([x, r], i) => {
          const idle = hop((u + i * 0.6) % 2.1, [x, hill(x)], [[0.5, 0.26, x, hill(x), 24]]);
          const y = u > 5.0 ? hill(x) : idle.y;
          return { tag: `빨강${i}`, color: "red", x: x + (u > 5.28 ? 7 * ring(u, 5.28, 5, 8) : 0), y: y - r, r, sq: (u > 5.0 ? 0 : idle.sq) + (i === 0 ? 0.16 * ring(u, 5.28, 5, 8) : 0), look: u > 4.2 ? [-1, 0] : pick((u + i) % 2.4, [[0, [i ? -1 : 1, 0]], [1.3, [i ? 0.5 : -0.4, -0.6]]]), shadow: hill(x), lid: blink(u, 20 + i), wide: u > 5.35 ? 1.12 : 1 };
        }),
        { tag: "빨강밀림", color: "red", x: red.x, y: red.y - 45, r: 45, sq: red.sq, look: red.look, shadow: hill(red.x), lid: u < 3.8 ? blink(u, 31) : 0, wide: red.wide ?? 1 },
      ];
      if (popped < 0) {
        const grow = trio.map((b) => ({ ...b, r: b.r * (1 + 0.13 * swell * swell), y: b.y - b.r * 0.13 * swell * swell }));
        if (swell > 0) bond(ctx, grow, swell);
        for (const b of grow) bubble(ctx, b, u);
      } else trio.forEach((b, i) => pop(ctx, b.x, b.y, b.r * 1.35, "red", popped - (i === 2 ? 0 : 0.035 + i * 0.03), i * 7, 1.2));
      if (away) pal(ctx, { x: jump.x, y: jump.y, r: (PAL.r * R) / 100 + 0.01, sq: jump.sq, shadow: hill(jump.x), look: palLook, rot: clamp(jump.vx / 5200, -0.25, 0.25) + (u > 3.9 && u < 5.2 ? 0.12 : 0), eyes: u > 5.9 && u < 6.55 ? "happy" : "dot", wide: u < 3.9 ? 1.2 : 1, mouth: u > 3.9 && u < 5.2 ? "flat" : "smile" }, u);
      for (const [t0, x] of [[3.66, 430], [4.32, 620], [4.96, 985], [5.3, 1122]]) dust(ctx, x, hill(x), u - t0, 0.5, 5);
    });
    vignette(ctx, 0.45);
    veil(ctx, "#0a0726", 1 - ramp(u, 0.1, 1.1, E.lin));
  },
};

/* ───── 2. 방울 하나 ───── */
const one = {
  name: "2 방울 하나",
  // 앞의 눈 맞춤은 빠르게, 땅이 울리는 데서 제 빠르기로
  warp: [[0, 0.24], [0.95, 1.6], [1.75, 2.78], [2.95, 4.02]],
  cues: [[0.2, "step", 0], [0.55, "step", 1], [0.95, "step", 2], [1.75, "tinywave"], [2.8, "far", 0.5], [3.35, "far", 0.75], [3.78, "far", 1], [3.98, "far", 1.1]],
  draw(ctx, u) {
    const quake = shake(u, [[2.8, 5], [3.35, 9], [3.78, 13], [3.98, 14]]);
    const cam = { x: kf(u, [[2.8, 900], [4.02, 850]]), y: 660, z: kf(u, [[2.8, 1.62], [4.02, 1.5]]), ...quake };
    backdrop(ctx, "night", cam, u + 8, { moon: [1500, 20, 1.05] });
    layer(ctx, cam, 1, () => {
      // 언덕 너머로 시커멓게 솟는 떼의 등
      const loom = ramp(u, 2.8, 4.02, E.in);
      if (loom > 0)
        for (let i = 0; i < 90; i++) {
          const x = -160 + rnd(i + 4) * 640 + loom * 90;
          const top = 640 + (x + 160) * 0.42 - loom * 330;
          bubble(ctx, { color: colorOf(i), x, y: top + rnd(i) * 420 + 9 * Math.sin(u * 13 + i), r: 34 + rnd(i + 8) * 18, dark: 0.82, look: [0.9, 0.3], lid: blink(u, i + 700) }, u);
        }
      land(ctx, hill, "night");
      const [px, bx] = [1080, 700];
      const thump = [2.8, 3.35, 3.78, 3.98].reduce((s, t0, i) => s + (0.05 + i * 0.02) * ring(u, t0, 4, 8), 0);
      const fear = u > 3.35;
      const look = pick(u, [[0, [-1, 0.1]], [2.9, [-0.2, 0.1]], [3.5, [-1, -0.35]]]);
      const wave = clamp((u - 1.62) * 6) * clamp((2.72 - u) * 5);
      // 반가워서 제자리에서 한 번 콩
      const glad = hop(u, [px, hill(px)], [[1.42, 0.24, px - 26, hill(px - 26), 34, 0.16]]);
      who(ctx, "olly", {
        x: glad.x, y: glad.y, r: R, shadow: hill(px), sq: Math.sin(u * 3.2) * 0.026 + glad.sq + thump, lean: -0.03 * ramp(u, 0.4, 1) - 0.05 * ramp(u, 3.4, 3.7),
        hat: [0, -7 * Math.max(0, thump) * 10, thump * 0.4],
        hands: [[-22 * wave + 16 * wave * Math.sin(u * 19), -74 * wave], [0, 0]],
        buddy: { look: pick(u, [[0, [-1, 0.6]], [2.2, [-0.6, 0.8]], [3.0, [-1, 0]]]), sq: thump * 1.6, lid: blink(u, 5), wide: fear ? 1.2 : 1, mouth: fear ? "o" : "smile" },
        face: { eyes: "open", look, turn: -0.75, mouth: pick(u, [[0, "w"], [1.6, "smile"], [2.85, "flat"], [3.45, "o"]]), lid: Math.max(blink(u + 0.4, 8), pick(u, [[0, 0], [1.28, 1], [1.38, 0]])), wide: fear ? 1.14 : 1 },
      }, u);
      const h = hop(u, [300, hill(300)], [[0, 0.3, 450, hill(450), 60], [0.36, 0.3, 590, hill(590), 52, 0.06], [0.74, 0.28, bx, hill(bx), 40, 0.08]]);
      const back = u > 3.02;
      bubble(ctx, { tag: "파랑", color: "blue", x: h.x, y: h.y - 52, r: 52, sq: h.sq + thump, shadow: hill(h.x), look: back ? [-1, u > 3.5 ? -0.3 : 0.1] : [1, u > 1.1 ? -0.2 : 0.1], lid: Math.max(pick(u, [[0, 0], [1.48, 1], [1.58, 0], [1.68, 1], [1.76, 0]]), 0), wide: u > 3.5 ? 1.2 : 1 }, u);
    });
    vignette(ctx, 0.45);
  },
};

/* ───── 3. 떼 ───── */
const valley = (x) => (x < 700 ? 800 - (700 - x) * 0.2 + ((700 - x) / 700) ** 2 * 60 : 800 + ((x - 1100) / 1500) ** 2 * 120 - (400 / 1500) ** 2 * 120);
let flood = null;
const FLOOD = 190;
const getFlood = () =>
  (flood ??= roll({
    secs: 7.5, g: 2300, rest: 0.35, fric: 0.05,
    bodies: Array.from({ length: FLOOD }, (_, i) => {
      const r = 34 + rnd(i) * 30;
      return { x: -300 - rnd(i + 3) * 700 - i * 9, y: 520 - rnd(i + 9) * 330, r, vx: 640 + rnd(i + 5) * 300, at: 0 };
    }),
    ground: valley,
    // 떼는 오른쪽으로 밀려간다
    push: (q, t, dt, i) => {
      // 끝물에는 뒤에서 밀리듯 우르르 빠진다. 몇은 뒤처진다
      const late = t > 3.5 ? 1500 * Math.min(1, (t - 3.5) / 0.5) : 0;
      const want = 700 + 260 * rnd(i + 5) + 90 * Math.sin(t * 3 + i) + late;
      q.vx += (want - q.vx) * (late ? 4 : 2.6) * dt;
    },
  }));
const colorOf = (i) => COLORS[Math.floor(rnd(i * 3.3 + 1) * 4)];
/** 그 자리에서 떼의 윗면 */
function crest(F, t, x, half = 110) {
  let top = valley(x);
  for (let i = 0; i < FLOOD; i++) {
    const q = F.get(t, i);
    if (Math.abs(q.x - x) < half) top = Math.min(top, q.y - 34);
  }
  return top;
}
const SMOOTH = new Map();
/** 윗면은 울퉁불퉁하니 앞뒤를 고르게 */
function ride(F, t, x) {
  let s = 0;
  let w = 0;
  for (let k = -10; k <= 10; k++) {
    const q = Math.round((t + k * 0.034) * 60) / 60;
    const key = `${q.toFixed(3)}|${x}`;
    if (!SMOOTH.has(key)) SMOOTH.set(key, crest(F, Math.max(0, q), x));
    const g = Math.exp(-(k * k) / 30);
    s += SMOOTH.get(key) * g;
    w += g;
  }
  return s / w;
}
const PX = 1120;
const HOUSE = 690;
const JUMP = 3.35;
const swarm = {
  name: "3 떼",
  // 빈 머리를 더듬는 데서 조금 더 머문다
  warp: [[0, 0.2], [5.8, 6.0], [6.55, 6.5], [7.05, 6.9], [8.2, 8.05]],
  caps: [[0.35, 2.4, { ko: ["밤이면 방울이 몰려온다."], en: ["Every night, the bubbles come rolling in."] }]],
  cues: [[0, "flood", 4.6], [0.35, "step", 2], [0.62, "step", 3], [0.88, "step", 4], [2.75, "gleam"], [JUMP, "hop"], [JUMP + 0.34, "tap"], [JUMP + 0.72, "tap"], [5.36, "thud"], [6.02, "pat"], [6.3, "pat"], [7.02, "gasp"], [7.42, "hop"]],
  draw(ctx, u) {
    const F = getFlood();
    const close = ramp(u, 2.42, 2.62, E.io) * (1 - ramp(u, 4.3, 4.85, E.io));
    const rumble = u < 4.6 ? 3.5 * Math.sin(u * 1.4 + 0.4) ** 2 : 0;
    const y0 = ride(F, u, PX);
    const float = u < 4.9;
    // 떼가 빠지면 물에 뜬 것처럼 있다가 떨어진다 (4.9초에 툭 끊기지 않게 미리 잇는다)
    const py = float ? lerp(Math.min(valley(PX), y0 + 26), valley(PX), ramp(u, 4.45, 4.9, E.in)) : valley(PX);
    const cam = { x: lerp(kf(u, [[0, 800], [1.3, 860], [2.2, 960], [4.6, 1080], [5.4, 1120], [7.5, 1130]]), PX + kf(u, [[2.6, 60], [3.1, 90], [3.7, 190], [4.3, 215]]), close), y: lerp(kf(u, [[0, 500], [2.2, 560], [4.6, 600], [5.4, 690], [8, 690]]), py - kf(u, [[2.6, 190], [3.2, 170]]), close), z: lerp(kf(u, [[0, 0.86], [2.2, 1.06], [4.4, 1.1], [5.5, 1.62], [7.2, 1.66]]), kf(u, [[2.6, 2.35], [3.2, 2.2], [3.6, 1.72], [4.4, 1.66]]), close), sx: rumble * Math.sin(u * 61), sy: rumble * Math.cos(u * 53) };
    // 떼가 빠진 뒤: 빈 자리를 바짝, 그리고 떼가 간 쪽으로
    const miss = ramp(u, 5.62, 5.95) * (1 - ramp(u, 7.3, 7.6));
    cam.x = lerp(cam.x, kf(u, [[5.9, PX + 10], [6.75, PX + 20], [7.05, PX + 150, E.out]]), miss);
    cam.y = lerp(cam.y, 668, miss);
    cam.z = lerp(cam.z, 2.35, miss);
    backdrop(ctx, "night", cam, u + 12, { moon: [1420, 30, 1.05] });
    layer(ctx, cam, 1, () => {
      // 떼가 지나가며 집을 덮는다. 창의 불이 꺼지고, 지나간 뒤에도 어둡다
      put(ctx, "house", HOUSE - 200, valley(HOUSE) - 372);
      put(ctx, "housedark", HOUSE - 200, valley(HOUSE) - 372, ramp(u, 1.0, 1.35));
      land(ctx, valley, "night", { x0: -900, x1: 3000 });
      if (u > 4.6) {
        // 지붕에 걸린 채 못 내려오는 하나
        const left = { color: "green", x: HOUSE + 4 + 3 * Math.sin(u * 4), y: valley(HOUSE) - 312, r: 40, rot: 0.12 * Math.sin(u * 4), look: [u < 6.6 ? -1 : 1, 0.7], lid: blink(u, 88), wide: 1.1 };
        bubble(ctx, left, u);
      }
      const many = (front) => {
        for (let i = 0; i < FLOOD; i++) {
          if ((rnd(i + 77) < 0.36) !== front) continue;
          const q = F.get(u, i);
          if (q.x < -700 || q.x > 2700) continue;
          const r = 34 + rnd(i) * 30;
          bubble(ctx, { tag: `떼${i}`, color: colorOf(i), x: q.x, y: q.y + (front ? 26 : 0), r, sq: q.sq, rot: clamp(q.vx / 9000, -0.2, 0.2) + 0.12 * Math.sin(u * 7 + i), look: [0.8, clamp(q.vy / 900, -0.8, 0.8)], lid: blink(u, i), shadow: front ? undefined : valley(q.x) }, u);
        }
      };
      many(false);
      // 멀리 실려 가는 분홍 리본 한 점
      if (u > 6.2 && u < 8) {
        const far = (u - 6.2) / 1.8;
        const fx = PX + 205 + far * 250;
        for (let k = 5; k >= 0; k--) {
          const q = Math.abs(Math.sin(u * 7 + k * 1.1));
          const r = 17 - far * 5;
          bubble(ctx, { color: ["red", "blue", "red", "yellow", "green", "blue"][k], x: fx + (k - 1) * r * 1.8, y: 700 + (k % 2) * 9 - q * 12 - r, r, look: [1, 0] }, u);
          if (k === 0) pal(ctx, { x: fx, y: 700 - q * 12 - r * 2.5, r: 17 - far * 5, look: [-1, 0], wide: 1.4, mouth: "o" }, u);
        }
      }
      // 도망가는 파랑
      const run = hop(u, [820, valley(820)], [[0.1, 0.24, 930, valley(930), 60, 0.08], [0.38, 0.24, 1060, valley(1060), 66, 0.04], [0.64, 0.24, 1210, valley(1210), 70, 0.03], [0.9, 0.24, 1370, valley(1370), 72, 0.03], [1.16, 0.24, 1540, valley(1540), 74, 0.03], [1.42, 0.24, 1720, valley(1720), 74, 0.03], [1.68, 0.24, 1910, valley(1910), 74, 0.03]]);
      if (u < 2) bubble(ctx, { tag: "파랑", color: "blue", x: run.x, y: run.y - 52, r: 52, sq: run.sq, look: [-0.7, -0.1], wide: 1.22, shadow: valley(run.x) }, u);

      // 짝꿍이 노리는 빨강 둘
      const mark = [[PX + 215, 0], [PX + 330, 1]].map(([x, k]) => {
        const xx = x + (u > JUMP ? (u - JUMP) ** 1.5 * 420 : -Math.max(0, 2.9 - u) * 300);
        return { tag: `노린빨강${k}`, color: "red", x: xx, y: ride(F, Math.min(u, 7), PX + 220) - 14 - k * 18 + Math.sin(u * 6 + k * 2) * 7, r: 47, look: [k ? -1 : 1, -0.1], lid: blink(u, k + 60) };
      });
      const [hx, hy] = onHead(PX, py);
      const r1 = mark[0];
      const r2 = mark[1];
      const pl = hop(u, [hx, hy], [[JUMP, 0.34, r1.x - 4, r1.y - 40, 100, 0.2], [JUMP + 0.46, 0.26, r2.x - 20, r2.y - 42, 70, 0.1]]);
      const gone = u > JUMP;
      if (u > 1.9 && r1.x < 2500) for (const b of mark) bubble(ctx, { ...b, sq: b === r1 ? 0.2 * ring(u, JUMP + 0.34, 4, 7) : 0.2 * ring(u, JUMP + 0.72, 4, 7) }, u);
      if (gone && pl.x < 2500) pal(ctx, { x: pl.x, y: pl.y, r: 34, sq: pl.sq, look: u > JUMP + 0.9 ? [-1, 0] : [1, 0.4], eyes: "dot", wide: u > JUMP + 0.95 ? 1.35 : 1.15, mouth: u > JUMP + 0.95 ? "o" : "smile", rot: 0.1 * Math.sin(u * 9) }, u);

      // 몽글
      const spin = float && u > 1.3 ? 0.16 * Math.sin(u * 3.3) + (u > 4.3 ? (u - 4.3) * 1.7 : 0) : 0;
      const down = u > 4.9;
      // 거꾸로 떨어져 앉았다가 벌떡
      const stand = hop(u, [PX, valley(PX)], [[5.36, 0.3, PX, valley(PX), 70, 0.12], [7.42, 0.3, PX + 60, valley(PX), 54, 0.22], [7.74, 0.24, PX + 260, valley(PX + 260), 40, 0.04], [7.98, 0.24, PX + 480, valley(PX + 480), 40, 0.03]]);
      const turn = down ? lerp(1.02 + 0.2 * wob(u, 4.9, 3, 5), 0, ramp(u, 5.36, 5.6)) : spin;
      const pat = [6.02, 6.3].reduce((s, t0) => s + (u > t0 - 0.13 ? Math.max(0, 1 - Math.abs(u - t0) / 0.13) : 0), 0);
      const reach = gone && !down ? ramp(u, JUMP + 0.05, JUMP + 0.3) : 0;
      const up = ramp(u, 5.7, 5.9) * (1 - ramp(u, 6.95, 7.1));
      const flail = float && u > 0.95 && u < 2.4 ? 1 : 0;
      const run2 = u > 7.4;
      who(ctx, "olly", {
        x: down ? stand.x : PX, y: down ? stand.y : py, r: R, shadow: float ? undefined : valley(stand.x),
        rot: turn, sq: down ? stand.sq + 0.1 * pat : 0.05 * Math.sin(u * 9), lean: run2 ? 0.16 : reach * 0.1,
        buddy: gone ? false : { look: pick(u, [[0, [-1, 0]], [2.62, [0.2, 0]], [2.75, [1, 0.35]]]), wide: pick(u, [[0, 1.25], [2.3, 1.1], [2.75, 1.5]]), sq: kf(u, [[2.7, 0], [2.78, 0.14], [2.9, -0.2], [3.1, 0]]) + (u > JUMP - 0.2 ? 0.24 * ramp(u, JUMP - 0.2, JUMP) : 0) + 0.06 * Math.sin(u * 11), mouth: u > 2.75 ? "smile" : "o", rot: 0.08 * Math.sin(u * 8) },
        hat: [0, pat * 20, gone ? wob(u, JUMP, 2.5, 4) * 0.12 : 0],
        hands: down ? [[0, 0], [lerp(0, -44, up), lerp(0, -164 + pat * 30, up)]] : [[-14 * flail * Math.sin(u * 17), -60 * flail - 20 * flail * Math.sin(u * 13)], [lerp(14 * flail * Math.sin(u * 15), 74, reach), lerp(-60 * flail - 20 * flail * Math.cos(u * 14), -46 + 8 * Math.sin(u * 20), reach)]],
        feet: run2 ? [Math.sin(u * 30) * 20, -Math.max(0, Math.cos(u * 30)) * 26, -Math.sin(u * 30) * 20, -Math.max(0, -Math.cos(u * 30)) * 26] : undefined,
        face: {
          eyes: down && u < 5.5 ? "dizzy" : "open",
          look: pick(u, [[0, [-1, -0.2]], [1.2, [0, -0.3]], [2.45, [0.2, 0.3]], [JUMP + 0.02, [1, -0.1]], [5.5, [0, 0]], [5.8, [0.2, -1]], [6.5, [0, 0]], [6.78, [-1, 0]], [7.0, [1, 0]]]),
          turn: pick(u, [[0, -0.6], [1.2, 0], [JUMP + 0.05, 0.8], [5.4, 0], [6.8, -0.4], [7.02, 0.8]]),
          mouth: pick(u, [[0, "O"], [2.4, "wavy"], [JUMP + 0.1, "yell"], [4.6, "O"], [5.4, "flat"], [6.5, "o"], [7.02, "O"]]),
          wide: pick(u, [[0, 1.12], [2.4, 1], [JUMP, 1.18], [5.4, 1], [6.5, 1.1], [7.02, 1.22]]), lid: u > 5.5 && u < 7 ? pick(u, [[0, 0], [6.62, 1], [6.7, 0]]) : 0,
          brow: reach ? "worry" : u > 7.02 ? "worry" : null,
        },
      }, u);
      alert(ctx, stand.x + 10, stand.y - 215, u - 7.02, 0.9);
      if (u > 5.6) for (const [t0, x] of [[7.44, PX], [7.76, PX + 90], [8, PX + 280]]) dust(ctx, x, valley(x), u - t0, 0.8);
      many(true);
    });
    vignette(ctx, lerp(0.4, 0.62, ramp(u, 5.4, 6.4)));
  },
};

/* ───── 4. 젤리 길 ───── */
const JX = 700;
const road = (x) => 800;
const stepsAt = [[2.05, 780], [2.95, 880], [3.95, 965], [4.95, 1040], [6.0, 1100]];
const jellyRoad = {
  name: "4 젤리 길",
  skip: 0.25,
  end: 6.52,
  caps: [[0.25, 6.2, { ko: ["몽글은 느리다.", [2.35, " 젤리 길에서는 더 느리다."]], en: ["Puffy is slow.", [2.35, " On the jelly path, slower."]] }]],
  cues: [...Array.from({ length: 9 }, (_, k) => [0.05 + k * 0.215, "patter", k]), [2.02, "sploop", 1], [2.95, "sploop", 0.94], [3.95, "sploop", 0.86], [4.95, "sploop", 0.78], [6.0, "sploop", 0.7], [3.05, "boing", 0], [4.25, "boing", 1], [5.45, "boing", 2], [5.0, "snorepop"]],
  draw(ctx, u) {
    const cam = { x: kf(u, [[0, 640], [2, 860], [6.9, 1000]]), y: 610, z: 1.34 };
    backdrop(ctx, "grape", cam, u + 20, { moon: [1180, 70, 0.95] });
    // 다섯 번의 무거운 걸음
    const X = (t) => (t < 2.05 ? kf(t, [[0, 180], [2.05, 690, E.lin]]) : kf(t, [[2.05, 690], ...stepsAt.flatMap(([t0, x]) => [[t0 + 0.12, x - 24, E.out], [t0 + 0.8, x, E.out]])]));
    const x = X(u);
    const deep = u > 2.02;
    let dent = 0;
    for (const [t0] of stepsAt) dent += u > t0 ? 0.62 * ring(u, t0 + 0.05, 1.3, 2.4) : 0;
    const sink = deep ? 52 + dent * 34 : 0;
    const nap = hop(u, [-60, road(0)], [[0.95, 0.85, 250, road(0), 90, 0.25], [2.05, 0.95, 620, road(0) + 6, 150, 0.22], [3.25, 0.95, 960, road(0) + 6, 170, 0.26], [4.45, 0.95, 1330, road(0) + 6, 170, 0.26], [5.65, 1, 1760, road(0) + 6, 170, 0.26]]);
    const napDent = [[3.0, 620], [4.2, 960], [5.4, 1330]].map(([t0, q]) => [q, u > t0 ? 40 * ring(u, t0, 1.5, 2.6) + (nap.air ? 0 : 0) : 0]);
    const skin = (q) => {
      let y = road(q) + Math.sin(q / 60 + u * 3) * 2.4;
      if (deep) y += sink * Math.exp(-(((q - x) / 92) ** 2)) - 15 * Math.exp(-(((q - x - 135) / 60) ** 2)) - 15 * Math.exp(-(((q - x + 135) / 60) ** 2));
      for (const [nx, d] of napDent) y += d * Math.exp(-(((q - nx) / 100) ** 2));
      return y;
    };
    layer(ctx, cam, 1, () => {
      jelly(ctx, skin, JX, 2600, u);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-900, -900, 900 + JX + 1, 3000);
      ctx.clip();
      land(ctx, road, "grape", { x1: JX + 40, seed: 4 });
      ctx.restore();
      // 자면서 앞질러 가는 느긋 (노란 방울을 탄다)
      const ny = nap.y + (nap.air ? 0 : 24 * clamp(nap.sq * 3));
      const nb = { tag: "느긋의노랑", color: "yellow", x: nap.x, y: ny - 62, r: 62, sq: nap.sq, look: [1, 0.1], lid: blink(u, 41), shadow: nap.x < JX ? 800 : undefined };
      bubble(ctx, nb, u);
      who(ctx, "sand", { x: nap.x - 4, y: ny - 112 * squash(nap.sq)[1] + 8, r: 74, sq: nap.sq * 0.6, rot: 0.1 * Math.sin(u * 2.6) + clamp(nap.vy / 9000, -0.08, 0.08), face: { eyes: "shut", mouth: "o" }, hat: follow(nap).hat }, u);
      snore(ctx, nap.x + 34, ny - 196, u, 5.0);
      // 몽글
      const fast = !deep;
      const ph = u * 29;
      const heavy = ring(u, 2.05, 1.5, 2.5);
      const pull = stepsAt.reduce((s, [t0]) => s + (u > t0 - 0.3 && u < t0 ? Math.sin(((u - t0 + 0.3) / 0.3) * Math.PI) : 0), 0);
      const watch = nap.x > x - 330 && u > 3.2;
      const wl = toward(x, 0, nap.x, 0)[0];
      who(ctx, "olly", {
        x, y: fast ? road(x) - Math.abs(Math.sin(ph * 0.5)) * 13 : skin(x) + 4, r: R, shadow: fast ? road(x) : undefined, buddy: false,
        sq: fast ? 0.05 * Math.sin(ph) : 0.16 * heavy + 0.1 * dent - 0.16 * pull, lean: fast ? 0.17 : 0.07 + 0.1 * pull,
        hat: [fast ? -5 : 0, fast ? 5 * Math.sin(ph) : -10 * dent, fast ? -0.05 : 0.05 * dent],
        hands: fast ? [[16 * Math.sin(ph * 0.5), -10 - 10 * Math.cos(ph * 0.5)], [-16 * Math.sin(ph * 0.5), -10 + 10 * Math.cos(ph * 0.5)]] : [[-6, -16 - 26 * pull], [8, -16 - 26 * pull]],
        feet: fast ? [Math.sin(ph) * 24, -Math.max(0, Math.cos(ph)) * 30, -Math.sin(ph) * 24, -Math.max(0, -Math.cos(ph)) * 30] : [0, -14 * pull, 0, 0],
        face: {
          eyes: "open", mouth: pick(u, [[0, "joy"], [2.05, "O"], [2.6, "wavy"], [3.9, "flat"]]), brow: fast ? "brave" : u < 3.6 ? "worry" : null,
          look: u > 5.95 ? [0, 0.1] : watch ? [wl, -0.5] : [1, 0], turn: u > 5.95 ? 0 : watch ? clamp((nap.x - x) / 260, -0.8, 0.8) : 0.7,
          lid: pick(u, [[0, 0], [6.34, 1], [6.46, 0]]), wide: 1 + 0.15 * ring(u, 2.05, 1, 2),
        },
      }, u);
      // 발치를 덮는 젤리 앞자락
      if (deep) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.max(JX + 4, x - 230), 600, 460, 700);
        ctx.clip();
        jelly(ctx, (q) => skin(q) - 24 * Math.exp(-(((q - x) / 88) ** 2)), JX, 2600, u, skin);
        ctx.restore();
      }
      if (fast) for (let k = 0; k < 8; k++) dust(ctx, X(0.1 + k * 0.215) - 50, 800, u - 0.1 - k * 0.215, 0.5, 4);
    });
    vignette(ctx, 0.45);
  },
};
/** 코에서 부푸는 잠방울 */
export function snore(ctx, x, y, u, popAt = 99) {
  const age = u - popAt;
  const k = age < 0 ? 0.5 + 0.5 * Math.sin(u * 2.4) : age < 0.3 ? 0 : clamp((age - 0.3) / 1.6);
  if (age >= 0 && age < 0.25) return pop(ctx, x + 14, y - 12, 20, "#bfeaff", age, 2, 0.6);
  const r = 8 + 20 * k;
  ctx.save();
  ctx.fillStyle = "rgba(201,241,255,0.72)";
  ctx.strokeStyle = "#170f3a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + r * 0.7, y - r * 0.6, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.2;
  ctx.beginPath();
  ctx.arc(x + r * 0.7, y - r * 0.6, r * 0.62, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}
export const SHOTS_A = [night, one, swarm, jellyRoad];
void [W, H, HEX, star4];
