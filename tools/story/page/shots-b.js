/** 컷 5~7: 돌방울 사태, 각 재기, 폭죽 통과 밤하늘 */
import { W, H, INK, TAU, clamp, lerp, E, kf, ramp, ring, wob, rnd, pick, hop, squash, layer, shake, who, bubble, toward, blink, follow, pop, bond, dust, alert, veil, roll, put, star4, note } from "./kit.js";
import { backdrop, land, gusts, vignette } from "./sets.js";
import { R } from "./shots-a.js";
import { moonking } from "./foes.js";

/* ───── 5. 돌방울 사태 (13스테이지 블록 폭풍) ───── */
const slope = (x) => 830 - (x > 1080 ? ((x - 1080) / 900) ** 1.6 * 420 : 0);
const FX = 880; // 뽀글이 버티는 자리
const HIT = 2.02;
const STONES = 14;
let rocks = null;
const shield = (t) => {
  // 하나 막을 때마다 조금씩 밀린다. 마지막 큰 놈에게는 주욱
  const slip = kf(t, [[HIT, 0], [HIT + 0.12, 26, E.out], [2.5, 34], [2.62, 50, E.out], [3.18, 54], [3.62, 128, E.out3]]);
  return FX - slip;
};
const getRocks = () =>
  (rocks ??= roll({
    secs: 6, g: 2500, rest: 0.42, fric: 0.05,
    // 작은 것들이 앞서 우르르, 큰 놈이 한참 뒤에 혼자
    bodies: Array.from({ length: STONES }, (_, i) => ({ x: 2060 + rnd(i) * 40, y: slope(2060) - 120 - rnd(i + 4) * 90, r: i === STONES - 1 ? 108 : 42 + rnd(i + 2) * 22, vx: -900 - rnd(i + 6) * 120, vy: 0, at: i === STONES - 1 ? 2.22 : 0.98 + i * 0.085 })),
    ground: slope,
    walls: (t) => [{ x: shield(t) + 92, y: 742, r: 86, bounce: 0.2 }],
    onwall: (q, t, i, v) => {
      if (q.done) return;
      if (i === STONES - 1) {
        // 큰 놈은 방패에 기대어 버티다가, 기우뚱 뒤로 넘어간다
        q.vx = Math.max(q.vx, -80);
        if (t > 3.62) [q.vx, q.ghost] = [420, true];
        return;
      }
      if (v < 200) return;
      q.done = q.ghost = true;
      q.vx = 620 + rnd(i + 11) * 620;
      q.vy = -1050 - rnd(i + 13) * 620;
    },
    push: (q, t, dt, i) => {
      if (i === STONES - 1) {
        if (t > 3.62) q.vx += 2600 * dt;
        else if (q.x > shield(t)) q.vx -= 420 * dt;
      } else if (q.done) q.vx += 900 * dt;
    },
  }));
const storm = {
  name: "5 돌방울 사태",
  end: 5.65,
  get cues() {
    const hits = getRocks().hits.filter((h) => h[3] === "wall" && h[0] < 3.7).filter((h, i, a) => i === 0 || h[0] - a[i - 1][0] > 0.07).slice(0, 12).map((h, i) => [h[0], "clang", i, clamp(h[2] / 1100, 0.35, 1)]);
    const falls = getRocks().hits.filter((h) => h[3] === "ground" && h[0] < 3.6 && h[2] > 260).filter((h, i, a) => i === 0 || h[0] - a[i - 1][0] > 0.05).slice(0, 26).map((h) => [h[0], "stone", clamp(h[2] / 1400, 0.2, 1)]);
    return [[0, "wind", 5.9], [1.78, "slide"], ...hits, ...falls, [3.2, "slide"], [4.72, "tinyland"]];
  },
  draw(ctx, u) {
    const K = getRocks();
    const fx = shield(u);
    const jolt = shake(u, [[HIT, 26], [2.5, 12], [3.2, 26]]);
    const calm = ramp(u, 3.6, 4.6);
    const cam = { x: kf(u, [[0, 760], [1.5, 900], [2.3, 880], [3.6, 850], [4.7, 730], [5.9, 720]]), y: kf(u, [[0, 560], [3.6, 590], [4.7, 640]]), z: kf(u, [[0, 1.08], [1.6, 1.16], [HIT, 1.16], [HIT + 0.1, 1.32, E.out3], [3.4, 1.22], [4.7, 1.62], [5.9, 1.66]]), rot: 0.012 * Math.sin(u * 1.7) * (1 - calm), ...jolt };
    backdrop(ctx, "storm", cam, u + 30, { moon: null, wind: -60 });
    layer(ctx, cam, 0.8, () => gusts(ctx, u, 0.75 * (1 - calm * 0.8)));
    // 바람에 날아가는 먼 블록
    layer(ctx, cam, 0.7, () => {
      for (const [t0, y, k] of [[-0.4, 330, 0.5], [0.7, 210, 0.36], [2.4, 280, 0.44]]) {
        const q = (u - t0) / 1.9;
        if (q < 0 || q > 1) continue;
        ctx.save();
        ctx.translate(2100 - q * 2500, y + Math.sin(q * 5) * 60);
        ctx.rotate(-q * 5);
        ctx.scale(k, k);
        put(ctx, "block", -150, -150);
        ctx.restore();
      }
    });
    layer(ctx, cam, 1, () => {
      ctx.save();
      ctx.translate(1700, slope(1700) - 60);
      ctx.rotate(0.2);
      put(ctx, "block", -150, -150);
      ctx.restore();
      land(ctx, slope, "storm", { seed: 8 });
      // 몽글: 바람을 안고 한 걸음씩, 그러다 굳는다
      const px = kf(u, [[0, 410], [0.3, 480, E.out], [0.6, 480], [0.9, 552, E.out], [1.15, 552], [1.4, 610, E.out], [3.2, 610], [3.62, 590], [4.2, 590]]);
      const wind = (1 - calm) * (0.7 + 0.3 * Math.sin(u * 5));
      const cower = ramp(u, 1.72, 1.88) * (1 - ramp(u, 3.75, 4.0));
      const small = [1.0, 1.3, 1.55].reduce((s, t0) => s + ring(u, t0, 6, 12) * 0.05, 0);
      who(ctx, "olly", {
        x: px, y: slope(px), r: R, shadow: slope(px), buddy: false, sq: 0.16 * cower + small + 0.02 * Math.sin(u * 23) * cower + 0.06 * ring(u, HIT, 5, 7),
        lean: 0.2 * wind * (1 - cower) - 0.06 * cower + 0.02 * Math.sin(u * 17) * (1 - calm), hat: [-9 * wind, -4 * wind + 9 * ring(u, HIT, 4, 6), -0.09 * wind],
        hands: [[lerp(-12, 34, cower), lerp(-8, -50, cower)], [lerp(8, -34, cower), lerp(-26, -50, cower)]],
        feet: u < 1.5 ? [10 * Math.sin(u * 11), -8 * Math.max(0, Math.sin(u * 11)), -10 * Math.sin(u * 11), -8 * Math.max(0, -Math.sin(u * 11))] : undefined,
        face: { eyes: cower > 0.5 ? "squeeze" : "open", lid: u < 1.1 ? 0.42 : 0, mouth: pick(u, [[0, "tight"], [1.2, "O"], [1.78, "wavy"], [3.85, "o"], [4.3, "smile"], [4.9, "o"]]), brow: u < 3.8 ? "worry" : null, turn: 0.7, look: pick(u, [[0, [0.8, 0]], [1.15, [1, -0.7]], [4.8, [0.8, -0.9]]]), wide: 1.05 },
      }, u);
      // 뽀글
      if (u > 1.74) {
        const come = ramp(u, 1.76, HIT - 0.02, E.out);
        const x = lerp(300, fx, come);
        const hit = getHits(K).reduce((s, h) => s + (u > h[0] ? ring(u, h[0], 5, 11) * 0.12 * clamp(h[2] / 900, 0.3, 1.2) : 0), 0);
        const proud = ramp(u, 4.0, 4.25);
        const tok = ring(u, 4.72, 4, 7);
        const skid = come < 1 ? 1 - come : 0;
        who(ctx, "fizzy", {
          x, y: slope(x) - 26 * Math.sin(come * Math.PI) * (come < 1 ? 1 : 0), r: 98, shadow: slope(x),
          sq: hit + 0.1 * ring(u, HIT, 4, 6) - 0.05 * proud + 0.13 * tok, lean: lerp(0.24, -0.03, proud) + skid * -0.5 - hit * 0.4, hat: [0, -6 * hit * 10 + 10 * Math.max(0, tok), 0],
          prop: [lerp(26, 0, proud) - hit * 90, lerp(-34, 4, proud), lerp(-0.12, 0, proud) + hit * 0.8], hands: [[lerp(24, -4, proud), lerp(-6, 0, proud)]],
          feet: [lerp(-26, 0, proud), 0, lerp(20, 0, proud), 0],
          face: { eyes: "open", brow: u < 4.85 ? "brave" : null, turn: pick(u, [[0, 0.8], [4.05, -0.75], [4.95, 0]]), look: pick(u, [[0, [1, 0]], [4.05, [-1, 0]], [4.95, [0.1, -1]], [5.55, [-1, 0.1]]]), mouth: pick(u, [[0, "tight"], [4.05, "smile"], [4.8, "flat"]]), lid: Math.max(blink(u, 12), pick(u, [[0, 0], [5.3, 1], [5.4, 0]])) },
        }, u);
        if (come < 1 || (u > 3.18 && u < 3.7)) for (let k = 0; k < 5; k++) dust(ctx, x - 40 + k * 18, slope(x), (u * 3 + k * 0.17) % 0.7, 0.75, 3, "190,205,255");
        // 투구에 톡 앉는 작은 노랑
        const top = slope(x) - 98 * 2.62 * (1 - 0.13 * tok);
        const y = kf(u, [[4.2, top - 760], [4.72, top - 26, E.in], [4.86, top - 62, E.out], [4.99, top - 26, E.in]]);
        if (u > 4.2) bubble(ctx, { tag: "투구노랑", color: "yellow", x: x + 2 + kf(u, [[4.2, 60], [4.72, 0]]), y, r: 27, sq: 0.25 * ring(u, 4.72, 4, 8) + 0.2 * ring(u, 4.99, 4, 8), look: pick(u, [[0, [0, 1]], [5.1, [1, 0.3]], [5.5, [0, 0.8]]]), lid: pick(u, [[0, 0], [5.3, 1], [5.4, 0]]) }, u);
      }
      for (let i = 0; i < STONES; i++) {
        const q = K.get(u, i);
        if (!q.live || q.x > 3000 || u > 4.75) continue;
        const r = i === STONES - 1 ? 104 : 44 + rnd(i + 2) * 20;
        bubble(ctx, { tag: `돌${i}`, color: ["blue", "blue", "green", "blue", "red"][i % 5], charm: "stone", x: q.x, y: q.y, r, sq: q.sq * 0.4, rot: clamp(q.vx / 4000, -0.5, 0.5), look: q.vy < -100 ? [0.6, -0.6] : [-1, 0.2], wide: q.vy < -100 ? 1.2 : 1, shadow: slope(q.x) }, u);
      }
      // 부딪는 순간
      for (const h of getHits(K)) {
        const a = u - h[0];
        if (a < 0 || a > 0.16) continue;
        ctx.save();
        ctx.translate(fx + 150, 720 - rnd(h[0] * 9) * 90);
        ctx.fillStyle = "#fffbe6";
        const s = (40 + 80 * clamp(h[2] / 1200)) * (1 - a / 0.2);
        star4(ctx, 0, 0, s * 1.5);
        ctx.rotate(0.8);
        star4(ctx, 0, 0, s);
        ctx.restore();
      }
    });
    vignette(ctx, 0.5);
    veil(ctx, "#ffffff", u > HIT && u < HIT + 0.05 ? 0.35 : 0);
  },
};
let wallHits = null;
const getHits = (K) => (wallHits ??= K.hits.filter((h) => h[3] === "wall" && h[0] < 3.7).filter((h, i, a) => i === 0 || h[0] - a[i - 1][0] > 0.07));

/* ───── 6. 통통이 각을 잰다 ───── */
const flat = () => 830;
const CX = 610;
const START = [735, 742];
const BLOCK = [1190, 600];
const FLOWER = [900, 250];
const SHOOT = 4.35;
const COME = 6.62;
/** 재는 각 셋 (점선의 꺾인 점들) */
const AIMS = [
  [START, [1078, 540], [820, 300], [1500, 190]],
  [START, [1080, 610], [890, 330], [1330, 90]],
  [START, [1082, 580], [872, 318], [1240, 60]],
];
const legs = (p) => {
  const l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  return { l, sum: l.reduce((a, b) => a + b, 0) };
};
function along(p, d) {
  const { l } = legs(p);
  for (let i = 0; i < l.length; i++) {
    if (d <= l[i] || i === l.length - 1) return [lerp(p[i][0], p[i + 1][0], d / l[i]), lerp(p[i][1], p[i + 1][1], d / l[i])];
    d -= l[i];
  }
}
/** 길을 막은 방울 담: 앞 셋이 초록 */
const WALL = [];
for (let row = 0; row < 7; row++)
  for (let k = 0; k < 7 - (row > 4 ? row - 4 : 0); k++) {
    const x = 1420 + k * 84 + (row % 2) * 42;
    const y = 830 - 46 - row * 74;
    const i = WALL.length;
    // 초록 → 빨강 → 노랑 → 파랑 덩어리
    const g = k + row * 0.35;
    WALL.push({ x: x + rnd(i) * 8, y, r: 45, color: g < 2.1 ? "green" : g < 4 ? "red" : g < 5.6 ? "yellow" : "blue", wait: Math.hypot(x - 1420, y - 700) / 820 });
  }
const STICK = COME + 0.86;
const BURST = STICK + 0.4;
const angle = {
  name: "6 각 재기",
  skip: 0.3,
  end: 9.62,
  caps: [[0.5, 4.2, { ko: ["통통은 각을 잰다.", [2.1, " 오래 잰다."]], en: ["Bouncy lines up the shot.", [2.1, " And lines it up."]] }]],
  cues: [[0.55, "aim", 0], [1.35, "aim", 1], [2.3, "aim", 2], [3.2, "aim", 3], [2.9, "yawn"], [SHOOT, "cue"], [SHOOT + 0.24, "cushion", 1], [SHOOT + 0.46, "cushion", 2], [SHOOT + 0.72, "cushion", 3], [6.0, "ahem"], [COME - 0.12, "cushion", 5], [COME + 0.18, "cushion", 7], [COME + 0.5, "cushion", 8], [STICK, "stick"], ...[0, 0.11, 0.24, 0.36, 0.5, 0.62].map((d, i) => [BURST + d, "pop", i + 1]), [8.85, "tip"]],
  draw(ctx, u) {
    // 컷 안에서 붙었다 떨어진다: 재는 동안의 지루함, 친 뒤의 정적, 시치미는 얼굴로 본다
    const jolt = shake(u, [[SHOOT, 9], [BURST, 14], [BURST + 0.3, 12]]);
    const faces = u >= 2.42 && u < SHOOT - 0.1;
    const hush = u >= 5.12 && u < COME + 0.2;
    const smug = u >= 8.42;
    // 첫머리는 겨누는 눈부터
    const eye = u < 1.12;
    const cam = eye
      ? { x: kf(u, [[0.3, 660], [1.12, 690, E.lin]]), y: 716, z: 2.35 }
      : faces
      ? { x: kf(u, [[2.42, 420], [SHOOT, 470, E.lin]]), y: 690, z: kf(u, [[2.42, 1.92], [SHOOT, 2.0, E.lin]]) }
      : hush
        ? { x: 400, y: 672, z: 1.78, ...jolt }
        : smug
          ? { x: kf(u, [[8.42, 540], [9.6, 560]]), y: 690, z: kf(u, [[8.42, 1.95], [9.6, 2.08]]) }
          : { x: kf(u, [[0, 740], [2.4, 760], [SHOOT - 0.1, 860], [4.9, 960], [COME + 0.2, 700], [COME + 0.55, 980, E.out], [STICK, 1090], [8.4, 1110]]), y: kf(u, [[0, 560], [4.9, 540], [COME + 0.2, 600], [STICK, 565]]), z: kf(u, [[0, 1.14], [2.4, 1.2], [SHOOT - 0.1, 1.06], [4.9, 1.0, E.out], [COME + 0.2, 1.3], [STICK, 1.16], [BURST, 1.24], [8.4, 1.12]]), ...jolt };
    backdrop(ctx, "meadow", cam, u + 40, { moon: [600, 150, 0.95] });
    layer(ctx, cam, 1, () => {
      land(ctx, flat, "meadow", { seed: 11 });
      // 쿠션이 되는 블록과 꽃 범퍼
      const bk = ring(u, SHOOT + 0.24, 6, 9) * 0.07 + ring(u, COME + 0.5, 6, 9) * 0.05;
      const fl = ring(u, SHOOT + 0.46, 5, 7);
      // 꽃 범퍼의 줄기와 잎
      ctx.lineCap = "round";
      for (const [c, w] of [[INK, 26], ["#3ddc84", 14]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(...FLOWER);
        ctx.quadraticCurveTo(FLOWER[0] - 26 + 16 * fl, 560, FLOWER[0] + 6, 826);
        ctx.stroke();
      }
      ctx.fillStyle = "#3ddc84";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(FLOWER[0] - 6, 720);
      ctx.quadraticCurveTo(FLOWER[0] + 30, 650, FLOWER[0] + 92, 672);
      ctx.quadraticCurveTo(FLOWER[0] + 66, 738, FLOWER[0] - 6, 720);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(...FLOWER);
      ctx.rotate(u * 0.3 + fl * 0.3);
      ctx.scale(0.62 * (1 + 0.2 * fl), 0.62 * (1 + 0.2 * fl));
      put(ctx, "bumper", -150, -150);
      ctx.restore();
      for (const [dy, k] of [[116, 0.98], [-76, 0.82]]) {
        ctx.save();
        ctx.translate(BLOCK[0], BLOCK[1] + dy);
        ctx.scale(k * (1 - bk), k * (1 + bk));
        put(ctx, "block", -150, -150);
        ctx.restore();
      }
      // 담
      const alive = WALL.filter((b) => u < BURST + b.wait);
      const near = ramp(u, STICK, BURST, E.lin);
      const shot = alive.map((b, i) => {
        const ii = WALL.indexOf(b);
        const nod = u > 5.2 && u < 6.4;
        const see = u > COME + 0.3 && u < STICK;
        const y = b.y + 3 * Math.sin(u * 2.6 + ii);
        return { ...b, tag: `담${ii}`, y, rot: 0.05 * Math.sin(u * 1.7 + ii * 2), sq: 0.04 * Math.sin(u * 3 + ii), look: see ? toward(b.x, y, ...ballAt(u)) : nod ? [ii % 2 ? -1 : 1, 0.1] : u > SHOOT && u < 5.2 ? [-0.4, -1] : [-1, 0.1], lid: blink(u, ii + 100), wide: see || near ? 1.15 : 1, r: b.r * (1 + (b.color === "green" ? 0.1 * near * near : 0)) };
      });
      if (near > 0 && u < BURST) bond(ctx, [...shot.filter((b) => b.color === "green"), { x: ballAt(9)[0], y: ballAt(9)[1], r: 34 }], near);
      for (const b of shot) bubble(ctx, b, u);

      // 구경꾼: 뽀글(머리에 노랑)과 몽글
      const waitF = 330;
      const tok2 = ring(u, COME + 0.18, 5, 8);
      const fy = flat() + 0;
      const duck = u > COME - 0.25 && u < COME + 0.4 ? 1 : 0;
      who(ctx, "olly", {
        x: 128, y: fy, r: R, shadow: fy, buddy: false, sq: 0.02 * Math.sin(u * 2) + 0.12 * (u > 2.6 && u < 4.3 ? 1 : 0) * ramp(u, 2.6, 2.9) - 0.1 * ring(u, SHOOT, 4, 6) + 0.18 * ramp(u, COME - 0.2, COME - 0.05) * (1 - ramp(u, COME + 0.3, COME + 0.5)),
        hands: [[0, 0], u > 2.6 && u < 4.3 ? [-6, 24 - 14 * Math.max(0, Math.sin(u * 12))] : u > 8 ? [10, -60 - 16 * Math.abs(Math.sin(u * 10))] : [0, 0]],
        face: { eyes: duck ? "squeeze" : u > 8 && u < 9 ? "happy" : "open", turn: 0.6, look: pick(u, [[0, [1, 0]], [2.7, [0.7, 0.4]], [3.4, [0, 0.2]], [SHOOT, [0.8, -0.6]], [5.4, [0.2, -1]], [6.1, [1, 0]], [7.0, [1, -0.2]]]), lid: u > 2.8 && u < 4.2 ? 0.4 : blink(u, 9), mouth: pick(u, [[0, "w"], [2.7, "flat"], [SHOOT, "O"], [5.3, "o"], [6.1, "flat"], [COME - 0.2, "wavy"], [7.0, "o"], [8.0, "joy"]]) },
      }, u);
      who(ctx, "fizzy", {
        x: waitF, y: fy, r: 96, shadow: fy, sq: 0.02 * Math.sin(u * 2.2 + 1) + 0.12 * tok2 + (u > 2.8 && u < 3.6 ? -0.07 * Math.sin(((u - 2.8) / 0.8) * Math.PI) : 0), prop: [-26 * Math.max(0, tok2), 2, 0.4 * tok2], lean: -0.05 * tok2,
        // 기다리다 못해 발을 까딱인다
        feet: u > 1.1 && u < SHOOT - 0.2 ? [0, 0, 3, -17 * Math.max(0, Math.sin(u * 13))] : undefined,
        face: { eyes: u > 2.85 && u < 3.55 ? "shut" : "open", turn: pick(u, [[0, 0.6], [COME + 0.2, 0]]), look: pick(u, [[0, [1, 0]], [SHOOT, [0.8, -0.7]], [5.4, [0.3, -1]], [6.0, [1, 0]], [COME + 0.18, [1, 0.6]], [7.1, [1, -0.3]]]), mouth: pick(u, [[0, "flat"], [2.85, "yell"], [3.55, "flat"], [SHOOT, "o"], [6, "flat"], [COME + 0.18, "O"], [8, "smile"]]), lid: blink(u, 14), wide: u > COME + 0.18 && u < 7.4 ? 1.2 : 1 },
      }, u);
      bubble(ctx, { tag: "투구노랑", color: "yellow", x: waitF + 2, y: fy - 96 * 2.62 - 25 + 9 * tok2, r: 27, sq: 0.06 * Math.sin(u * 2) + 0.2 * tok2, eyes: u > 2.2 && u < COME + 0.18 ? "shut" : "open", look: [1, -0.2], wide: u > COME + 0.18 ? 1.2 : 1 }, u);

      // 점선
      if (u < SHOOT) {
        const i = u < 1.3 ? 0 : u < 2.25 ? 1 : 2;
        const jig = u > 3.1 ? [0, 5 * Math.sin(u * 5.5)] : [0, 0];
        const p = AIMS[i].map((q, k) => [q[0] + (k ? jig[0] * k : 0), q[1] + (k ? jig[1] * k : 0)]);
        const { sum } = legs(p);
        const show = ramp(u, [0.45, 1.3, 2.25][i], [1.05, 1.8, 2.9][i], E.out) * sum;
        ctx.fillStyle = "#fff8e7";
        for (let d = 26 + ((u * 60) % 34); d < show; d += 34) {
          const [x, y] = along(p, d);
          ctx.globalAlpha = 0.85 * (1 - (d / sum) * 0.6);
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // 통통
      const pull = kf(u, [[0.6, 0], [0.95, -14], [1.3, 0], [2.4, 0], [2.75, -18], [3.1, 0], [3.7, 0], [4.18, -58, E.out], [SHOOT, 60, E.in3], [4.75, 40], [5.9, 0]]);
      const crouch = 1 - ramp(u, 5.75, 6.05);
      const away = u > 6.1;
      const cough = ring(u, 6.02, 5, 9);
      const tip = ramp(u, 8.72, 8.9) * (1 - ramp(u, 9.35, 9.6));
      const jump = ring(u, BURST, 4, 7);
      const CS = CX;
      who(ctx, "cue", {
        x: CS + pull * 0.25, y: fy, r: 96, flip: away ? -1 : 1, shadow: fy, sq: 0.13 * crouch + 0.1 * cough + 0.07 * jump, lean: crouch * 0.2 + pull * 0.0016, prop: false,
        backAt: crouch > 0.02 ? [pull * 0.9 + 26, 62] : [0, 0], back: crouch * 0.62,
        hands: [[crouch * (30 + pull * 0.9), crouch * 12], [lerp(-8, -34, crouch), lerp(0, 16, crouch) - 150 * tip * 0.9]],
        hat: [6 * tip, tip * 9, 0.09 * tip],
        face: { eyes: crouch > 0.5 && u < SHOOT + 0.05 ? "wink" : u > 8.7 ? "wink" : "open", turn: crouch > 0.5 ? 0.85 : away ? 0.5 : 0, look: pick(u, [[0, [1, -0.2]], [SHOOT + 0.05, [1, -0.6]], [5.2, [0.7, -0.9]], [5.7, [0, 0]], [6.2, [0.6, 0.3]], [COME, [0.5, 0]], [BURST, [-0.6, 0.1]], [8.5, [0.3, 0]]]), mouth: pick(u, [[0, "flat"], [1.3, "tight"], [2.3, "flat"], [SHOOT, "smile"], [5.0, "flat"], [6.0, "wavy"], [BURST + 0.05, "o"], [8.7, "smirk"]]), lid: u > 5 ? pick(u, [[0, 0], [5.45, 1], [5.53, 0], [8.4, 1], [8.48, 0]]) : 0 },
      }, u);
      // 흰 공
      if (u < SHOOT || (u > SHOOT && u < SHOOT + 1) || (u > COME - 0.12 && u < BURST)) {
        const [x, y] = ballAt(u);
        note(ctx, "흰공", x, y, 0);
        const [ax, ay] = ballAt(u - 0.035);
        if (u > SHOOT && u < STICK) {
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.lineCap = "round";
          ctx.lineWidth = 46;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(u * 9);
        ctx.scale(0.86, 0.86);
        put(ctx, "cue.prop", -200 - 97, -260 - 56);
        ctx.restore();
      }
      for (const [t0, x, y] of [[SHOOT + 0.24, 1082, 580], [SHOOT + 0.46, 872, 318], [COME + 0.18, waitF + 150, 690], [COME + 0.5, 1120, 440]]) {
        const a = u - t0;
        if (a > 0 && a < 0.15) {
          ctx.fillStyle = "#fffbe6";
          star4(ctx, x, y, 90 * (1 - a / 0.2));
        }
      }
      WALL.forEach((b, i) => pop(ctx, b.x, b.y, b.r * 1.25, b.color, u - BURST - b.wait, i * 3.1, 0.8));
      dust(ctx, CS + 30, fy, u - SHOOT, 0.8);
    });
    vignette(ctx, 0.42);
  },
};
/** 흰 공의 자리: 놓임 → 쿠션 셋을 지나 화면 밖 → 뒤에서 돌아옴 → 초록에 붙음 */
function ballAt(u) {
  if (u < SHOOT) return START;
  if (u < COME - 0.3) {
    const p = [START, [1082, 580], [872, 318], [1300, -140], [1700, -900]];
    return along(p, (u - SHOOT) * 1720);
  }
  const p = [[-520, 380], [482, 690], [1120, 440], [1392, 640]];
  const t = [COME - 0.35, COME + 0.18, COME + 0.5, STICK];
  if (u >= STICK) return p[3];
  for (let i = 1; i < 4; i++)
    if (u < t[i]) {
      const k = clamp((u - t[i - 1]) / (t[i] - t[i - 1]));
      return [lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k) - Math.sin(k * Math.PI) * (i === 1 ? 60 : 90)];
    }
  return p[3];
}

/* ───── 7. 폭죽 통 ───── */
const cliff = (x) => (x < 1190 ? 800 : 800 + ((x - 1190) / 60) ** 2 * 60);
const BANG = 3.05;
const keg = {
  name: "7 폭죽 통",
  end: 3.3,
  caps: [[1.75, 3.02, { ko: ["그리고 펑펑은", [0.75, "…"]], en: ["And then there's Boomy", [0.75, "…"]] }]],
  cues: [[0.42, "kegdown"], [0.75, "fuse", 2.3], [1.2, "turn", 0], [1.72, "turn", 1], [2.2, "turn", 2], [BANG, "bang"]],
  draw(ctx, u) {
    const cam = { x: kf(u, [[0, 900], [3, 860]]), y: 590, z: kf(u, [[0, 1.2], [2.4, 1.3], [BANG, 1.42, E.in]]), ...shake(u, [[0.42, 7], [BANG, 44]]) };
    backdrop(ctx, "night", cam, u + 60, { moon: [330, 110, 0.85], hills: false });
    layer(ctx, cam, 0.3, () => {
      // 멀리 무지개가 걸린 궁전
      ctx.save();
      ctx.translate(1560, 610);
      ctx.lineWidth = 15;
      ["#ff5470", "#ff9a3c", "#ffd43b", "#3ddc84", "#42a5ff", "#a183ff"].forEach((c, i) => {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.arc(0, 0, 250 - i * 15, Math.PI, TAU);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      ctx.scale(0.3, 0.3);
      put(ctx, "palace", -1300, -1080);
      ctx.restore();
    });
    layer(ctx, cam, 0.45, () => {
      for (const [x, y, k, c] of [[1500, 700, 2.6, "pink"], [1050, 770, 2.2, "blue"], [1980, 780, 2.6, "blue"], [620, 820, 2.4, "pink"]]) {
        ctx.save();
        ctx.translate(x + u * 9, y);
        ctx.scale(k, k);
        put(ctx, `cloud.${c}`, -200, -80, 0.9);
        ctx.restore();
      }
      // 구름의 평평한 밑을 안개로 묻는다
      const g = ctx.createLinearGradient(0, 740, 0, 860);
      g.addColorStop(0, "rgba(92,58,150,0)");
      g.addColorStop(1, "rgba(92,58,150,1)");
      ctx.fillStyle = g;
      ctx.fillRect(-600, 740, 3200, 900);
    });
    layer(ctx, cam, 1, () => {
      land(ctx, cliff, "night", { x1: 1420, seed: 5, sprinkle: 30 });
      const y = 800;
      const kx = 900;
      const thud = ring(u, 0.42, 4, 7);
      // 셋이 통 → 성 → 펑펑을 차례로 본다. 몽글은 늘 반 박자 늦다
      const eyes = (d) => pick(u - d, [[0, [1, 0.6]], [1.2, [1, -0.5]], [1.72, [0.8, 0.5]], [2.2, [1, -0.1]]]);
      const dread = ramp(u, 2.45, 2.7);
      const crew = [["cue", 560, 92, 0], ["fizzy", 735, 96, 0.05], ["olly", 380, R, 0.3]];
      crew.forEach(([id, x, r, d], i) => {
        const l = eyes(d);
        who(ctx, id, { x: x - dread * 14, y, r, shadow: y, buddy: false, sq: 0.05 * thud + 0.02 * Math.sin(u * 2.4 + i) + 0.1 * dread + 0.012 * dread * Math.sin(u * 50 + i), lean: -0.08 * dread, hands: id === "olly" ? [[20 * dread, -40 * dread], [-20 * dread, -40 * dread]] : [], prop: id === "fizzy" ? [-20 * dread, -30 * dread, 0] : undefined, face: { eyes: dread > 0.6 ? "squeeze" : "open", look: l, turn: 0.55, mouth: dread > 0.4 ? "tight" : u - d > 2.2 ? "o" : "flat", lid: blink(u, 50 + i) } }, u);
        if (id === "fizzy") bubble(ctx, { tag: "투구노랑", color: "yellow", x: x - dread * 14 + 2, y: y - r * 2.62 * (1 - 0.1 * dread) - 25, r: 27, look: [1, 0.5], wide: dread > 0.3 ? 1.3 : 1, sq: 0.1 * thud }, u);
      });
      const fall = kf(u, [[0.2, -260], [0.42, 0, E.in]]);
      const nod = u > 2.24 && u < 2.7 ? 0.07 * Math.sin((u - 2.24) * 27) : 0;
      who(ctx, "boomer", { x: 1085, y, r: 98, flip: -1, shadow: y, sq: 0.03 * Math.sin(u * 5) + nod + (u < 0.42 ? -0.1 : 0.12 * thud), prop: false, hands: [[-4, kf(u, [[0.3, -70], [0.45, 0], [2.2, 0], [2.36, -64, E.back], [BANG, -64]])], [kf(u, [[0, 26], [0.5, 0]]), kf(u, [[0.2, -90], [0.44, 10], [0.7, 0]])]], hat: [0, 8 * thud, 0], face: { eyes: u > 2.24 ? "happy" : "open", brow: u > 2.24 ? null : "brave", look: [0.8, u < 1.1 ? 0.5 : -0.1], turn: 0.5, mouth: "grin", lid: blink(u, 60) } }, u);
      // 통과 심지
      ctx.save();
      ctx.translate(kx, y + 6 + fall);
      const [sx, sy] = squash(0.2 * thud + (u > 2.5 ? 0.05 * Math.sin(u * 60) * ramp(u, 2.5, BANG) - 0.12 * ramp(u, 2.8, BANG) : 0));
      ctx.scale(sx * 0.86, sy * 0.86);
      put(ctx, "keg", -100, -190);
      if (u > 0.7) {
        const f = ramp(u, 0.7, BANG, E.lin);
        const [ex, ey] = [lerp(16, 0, f), lerp(-166, -140, f)];
        ctx.fillStyle = "#ffe14d";
        ctx.globalCompositeOperation = "lighter";
        const s = 22 + 12 * Math.sin(u * 47) + 12 * f;
        star4(ctx, ex, ey, s * 1.7);
        ctx.globalCompositeOperation = "source-over";
        for (let k = 0; k < 7; k++) {
          const q = (u * 2.6 + k / 7) % 1;
          ctx.fillStyle = k % 2 ? "#ff8f3a" : "#fff3a6";
          ctx.beginPath();
          ctx.arc(ex + Math.cos(k * 2.4 + Math.floor(u * 2.6 + k / 7)) * q * 62, ey - q * 50 + q * q * 90, 5 * (1 - q), 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
      pop(ctx, kx, y - 80, 330, "#ff8f3a", u - BANG, 4, 2);
    });
    vignette(ctx, 0.45);
    veil(ctx, "#fff6d8", ramp(u, BANG + 0.05, BANG + 0.22, E.in));
  },
};

/* 밤하늘을 난다 */
const SMACK = 2.52;
const fly = {
  name: "7 밤하늘",
  end: 4.5,
  cues: [[0, "whoosh", 2.6], [SMACK, "boing", 3], [2.86, "moonopen"], [3.2, "whoosh", 0.8], [4.1, "moonsigh"]],
  draw(ctx, u) {
    const MX = 1290;
    const MY = 420;
    const come = kf(u, [[1.4, 1500], [SMACK, 0, E.out]]);
    const cam = { x: 960, y: 540, z: kf(u, [[0, 0.9], [2.2, 1], [3.2, 1.05], [4.75, 1.12]]), rot: kf(u, [[0, -0.1], [2.4, -0.02], [3, 0]]), ...shake(u, [[SMACK, 18]]) };
    const go = u < SMACK ? u * 1.0 : SMACK + (1 - Math.exp(-(u - SMACK) * 5)) / 5;
    layer(ctx, cam, 0.05, () => put(ctx, "sky.night", -190 - go * 40, -330 + go * 16));
    layer(ctx, cam, 0.5, () => {
      ctx.fillStyle = "#fff";
      for (let k = 0; k < 40; k++) {
        const x = ((rnd(k) * 2600 - go * (260 + rnd(k + 3) * 380)) % 2600 + 2600) % 2600 - 300;
        ctx.globalAlpha = 0.35 + 0.5 * rnd(k + 6);
        const l = u < SMACK ? 26 + rnd(k) * 60 : 6;
        ctx.save();
        ctx.translate(x, rnd(k + 8) * 1080);
        ctx.rotate(-0.24);
        ctx.beginPath();
        ctx.ellipse(0, 0, l, 2.4, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });
    const clouds = (f, y0, k0, a) => {
      for (let k = 0; k < 6; k++) {
        const x = ((k * 620 + rnd(k + f) * 200 - go * 900 * f) % 3700 + 3700) % 3700 - 700;
        ctx.save();
        ctx.translate(x, y0 + rnd(k + f * 3) * 150);
        ctx.scale(k0, k0);
        put(ctx, k % 2 ? "cloud.pink" : "cloud.blue", -200, -80, a);
        ctx.restore();
      }
    };
    layer(ctx, cam, 0.7, () => clouds(0.6, 720, 1.7, 0.7));
    layer(ctx, cam, 1, () => {
      const dent = 0.2 * ring(u, SMACK, 2.6, 4);
      const open = kf(u, [[2.86, 0], [3.0, 0.5, E.out], [3.5, 0.5], [3.62, 0.62], [4.3, 0.62], [4.55, 0.1]]);
      const P = fliers(u);
      const olly = P.olly;
      if (come < 1300) moonking(ctx, { x: MX + come + 30 * ring(u, SMACK, 1.6, 3), y: MY - 10 * ring(u, SMACK, 1.2, 2.4), r: 270, sqx: dent, open, look: toward(MX, MY, olly.x, olly.y), brow: u > 3.5 }, u);
      for (const id of ["boomer", "cue", "fizzy", "olly"]) {
        const p = P[id];
        if (p.x < -300 || p.x > 2300 || p.y > 1500) continue;
        // 뒤에 끌리는 연기
        if (u < SMACK + 0.2)
          for (let k = 9; k > 0; k--) {
            const q = fliers(u - k * 0.045)[id];
            ctx.fillStyle = `rgba(255,${200 - k * 8},${150 - k * 4},${0.2 * (1 - k / 10)})`;
            ctx.beginPath();
            ctx.arc(q.x - k * 26, q.y + k * 9, p.r * (0.75 - k * 0.055), 0, TAU);
            ctx.fill();
          }
        who(ctx, id, { ...p, buddy: false }, u);
      }
    });
    layer(ctx, cam, 1.3, () => clouds(1.7, 960, 2.6, 0.5));
    vignette(ctx, 0.4);
    veil(ctx, "#fff6d8", 1 - ramp(u, 0, 0.22));
  },
};
function fliers(u) {
  const k = (t0, d) => clamp((u - t0) / d);
  const rise = (d, x0, y0, x1, y1) => {
    const q = E.out(k(d, 1.5));
    return [lerp(x0, x1, q) + Math.sin(u * 2.3 + d * 9) * 16, lerp(y0, y1, q) + Math.sin(u * 3.1 + d * 5) * 20];
  };
  const out = kf(u, [[1.9, 0], [3.0, 1, E.in]]);
  // 펑펑은 신이 났고, 통통은 거꾸로, 뽀글은 방패를 썰매처럼 탄다
  const b = rise(0.0, -260, 1050, 1090, 250);
  const c = rise(0.14, -300, 1150, 640, 330);
  const f = rise(0.08, -240, 1200, 830, 690);
  let o = rise(0.28, -340, 1180, 430, 560);
  let sq = -0.1;
  let spin = u * 1.6;
  let fc = { eyes: "open", mouth: "O", look: [1, -0.2], turn: 0.6, wide: 1.15, brow: "worry" };
  const hit = [1290 - 296, 470];
  if (u > 1.95) {
    const q = clamp((u - 1.95) / (SMACK - 1.95));
    const s = rise(0.28, -340, 1180, 430, 560);
    o = [lerp(s[0], hit[0], E.in(q)), lerp(s[1], hit[1], E.in(q)) - 30 * Math.sin(q * Math.PI)];
    spin = lerp(1.95 * 1.6, TAU, q);
  }
  if (u > SMACK) {
    // 달에 찰싹: 한 박자 붙어 있다가 주르륵, 떨어진다
    const hold = 0.62;
    const d = Math.max(0, u - SMACK - hold);
    o = [hit[0] + 8 - d * 260, hit[1] + 26 * ramp(u, SMACK + 0.2, SMACK + hold, E.in) + 1500 * d * d];
    sq = -0.3 * ring(u, SMACK, 3, 5) + (d > 0 ? -0.14 : 0);
    spin = TAU + (d > 0 ? -d * 5 : 0);
    fc = { eyes: u < SMACK + 0.3 ? "squeeze" : "open", mouth: d > 0 ? "yell" : "wavy", look: u > 2.9 ? [0.9, -0.9] : [0.6, 0], turn: 0.7, wide: d > 0 ? 1.2 : 1 };
  }
  const flap = Math.sin(u * 21) * 22;
  return {
    boomer: { x: b[0] + out * 1700, y: b[1] - out * 40 + out * out * 300, r: 96, rot: -0.24 + 0.1 * Math.sin(u * 4), sq: -0.07, face: { eyes: "happy", mouth: "yell", turn: 0.4 }, hands: [[-12, -70]], prop: [4, -60, 0.2], hat: [-4, 6, -0.08] },
    cue: { x: c[0] + out * 1900, y: c[1] - out * 60 + out * out * 300, r: 92, spin: Math.PI + 0.3 * Math.sin(u * 2.4), sq: -0.04, face: { eyes: "open", mouth: "flat", look: [0.4, 0.2], lid: blink(u, 71) }, hat: [0, -13, 0] },
    fizzy: { x: f[0] + out * 1800, y: f[1] - out * 30 + out * out * 300, r: 96, rot: -0.3 + 0.06 * Math.sin(u * 5), sq: -0.05, prop: [-60, 74, 1.5], hands: [[-20, -34 + flap * 0.4]], face: { eyes: "open", brow: "brave", mouth: "tight", look: [1, 0], turn: 0.7 }, hat: [-6, 4, -0.06] },
    olly: { x: o[0], y: o[1] + 100, r: R, spin, sq, face: fc, hands: [[-10, -40 + flap], [10, -40 - flap]], hat: [-4, 4, 0] },
  };
}
export const SHOTS_B = [storm, angle, keg, fly];
void [W, H, INK, wob, hop, follow, alert];
