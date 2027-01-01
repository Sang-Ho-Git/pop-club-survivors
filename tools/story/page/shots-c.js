/** 컷 8~11: 무지개 대왕, 공 하나, 아침, 로고 */
import { W, H, INK, TAU, HEX, COLORS, clamp, lerp, E, kf, ramp, ring, wob, rnd, pick, hop, squash, layer, shake, who, pal, bubble, toward, blink, follow, pop, bond, dust, alert, veil, put, star4 } from "./kit.js";
import { backdrop, land, vignette, confetti } from "./sets.js";
import { R, hill, snore } from "./shots-a.js";
import { rainbowking } from "./foes.js";

/* ───── 무지개 궁전의 뜰 ───── */
const G = 900;
const yard = (x) => G + ((x - 1100) / 1700) ** 2 * 60;
const HR = 39;
const HX = 1330;
/** 방울 산: 짝꿍이 밤새 모아 색깔별로 나뉘어 있다. 빨강이 왼쪽 앞, 그 위로 노랑·초록·파랑 */
const HEAP = [];
for (let row = 0; row < 9; row++) {
  const n = 17 - row * 1 - Math.floor((row * row) / 9);
  for (let k = 0; k < n; k++) {
    const x = HX + (k - (n - 1) / 2) * HR * 1.93 + (rnd(k * 9 + row) - 0.5) * 7;
    const y = G - HR - row * HR * 1.68 + (rnd(k + row * 5) - 0.5) * 6;
    const g = (x - 700) / 74 + row * 0.55;
    const c = g < 4.6 ? 0 : g < 8.6 ? 1 : g < 12.4 ? 2 : 3;
    HEAP.push({ x, y, r: HR, c, color: ["red", "yellow", "green", "blue"][c], i: HEAP.length });
  }
}
const TOPY = Math.min(...HEAP.map((b) => b.y)) - HR;
const KR = 205;
/** 짝꿍이 마지막으로 밀어 넣는 자리 */
const LAST = HEAP.reduce((a, b) => (b.y > G - 2 * HR && b.x < a.x ? b : a), { x: 9999, y: 0 });
const CREW = [["boomer", 40, 96], ["cue", 175, 92], ["fizzy", 300, 96]];
const OX = 435;

function palaceBack(ctx, cam, u, light = 0) {
  backdrop(ctx, "palace", cam, u + 80, { moon: [360, 60, 1.15], hills: false });
  layer(ctx, cam, 0.35, () => {
    ctx.save();
    ctx.translate(960, 560);
    ctx.lineWidth = 46;
    ["#ff5470", "#ff9a3c", "#ffd43b", "#3ddc84", "#42a5ff", "#a183ff"].forEach((c, i) => {
      ctx.globalAlpha = 0.2 + 0.18 * light;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.moveTo(120 - 760 + i * 46, 900);
      ctx.arc(120, 180, 760 - i * 46, Math.PI, TAU);
      ctx.lineTo(120 + 760 - i * 46, 900);
      ctx.stroke();
    });
    ctx.restore();
    put(ctx, "palace", -340, -330);
  });
  layer(ctx, cam, 0.55, () => put(ctx, "mid.palace", -640, 420));
}
/** 산. dark(x) 0~1: 그 자리의 어둠. gone(b) 이면 이미 터졌다 */
function heap(ctx, u, { dark = () => 0, look, gone = () => false, jig = 0, halo = 0, wide = 1, seen = (b) => true }) {
  for (const b of HEAP) {
    if (gone(b) || !seen(b)) continue;
    const y = b.y + Math.sin(u * 3 + b.i) * 1.2 - jig * Math.abs(Math.sin(b.i * 1.7)) * 16;
    const red = b.c === 0 && halo > 0;
    bubble(ctx, { ...b, tag: `산${b.i}`, y, r: b.r * (1 + (red ? 0.1 * halo * halo : 0)), sq: 0.03 * Math.sin(u * 2.4 + b.i * 1.3) + jig * 0.16, rot: 0.08 * Math.sin(b.i * 5), look: look ? look(b) : [-1, 0.1], lid: blink(u, b.i + 200), wide: red ? 1.18 : wide, dark: dark(b.x, b.y) }, u);
  }
}
/** 어둠 속에서 둘러싼 눈 */
function eyesInDark(ctx, u, on, tx, ty) {
  for (let i = 0; i < 26; i++) {
    const a = on - rnd(i) * 0.5;
    if (a < 0) continue;
    const side = i % 2;
    const x = side ? 1560 + rnd(i + 2) * 420 : -160 + rnd(i + 2) * 260;
    const y = 890 - rnd(i + 5) * 420;
    const s = 11 + rnd(i + 8) * 9;
    const open = clamp(a * 7) * (1 - blink(u, i + 300));
    const [lx, ly] = toward(x, y, tx, ty);
    for (const q of [-1, 1]) {
      ctx.fillStyle = "#fff4d6";
      ctx.beginPath();
      ctx.ellipse(x + q * s * 1.45, y, s, s * 1.25 * open + 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = INK;
      if (open > 0.4) {
        ctx.beginPath();
        ctx.arc(x + q * s * 1.45 + lx * s * 0.4, y + ly * s * 0.4, s * 0.5, 0, TAU);
        ctx.fill();
      }
    }
  }
}

/* ───── 8. 대왕 ───── */
const LAND = [["fizzy", 0.34], ["cue", 0.56], ["boomer", 0.74]];
const SEE = 5.05; // 리본을 본 때
const CUT = 5.6; // 짝꿍 가까이
const WIDE = 7.75; // 뒤로 물러남
const king = {
  name: "8 무지개 대왕",
  skip: 0.1,
  end: 10.2,
  caps: [[8.75, 10.4, { ko: ["짝꿍은 밤새 모으고 있었다."], en: ["Buddy had been gathering all night long."] }]],
  cues: [[0.34, "thud", 1.1], [0.56, "thud", 1.25], [0.74, "thud", 0.95], [1.5, "plop"], [2.05, "drone", 5.4], [2.25, "eyes"], [2.95, "kingcome"], [3.5, "ho", 0], [3.72, "ho", 1], [3.94, "ho", 2], [4.16, "ho", 3], [SEE, "ribbon"], [CUT + 0.12, "strain"], [CUT + 0.55, "strain"], [CUT + 0.98, "lastpush"], [CUT + 1.52, "tinyhop"], [WIDE + 0.15, "reveal"], [9.25, "gulpking"]],
  draw(ctx, u) {
    if (u >= CUT && u < WIDE) return buddyAtWork(ctx, u - CUT);
    const wide = u >= WIDE;
    const see = u > 4.55 && !wide;
    const cam = wide
      ? { x: kf(u, [[WIDE, 900], [10.5, 960]]), y: kf(u, [[WIDE, 440], [WIDE + 1.5, 405, E.out]]), z: kf(u, [[WIDE, 0.92], [WIDE + 1.5, 0.79, E.out], [10.5, 0.78]]) }
      : see
        ? { x: OX + 90, y: 700, z: kf(u, [[4.55, 2.0], [CUT, 2.16]]) }
        : { x: kf(u, [[0, 330], [1.9, 330], [2.9, 1110], [4.5, 1190]]), y: kf(u, [[0, 700], [1.9, 700], [2.9, 215, E.io], [4.5, 190]]), z: kf(u, [[0, 1.42], [1.9, 1.42], [2.9, 1.06], [4.5, 1.16]]), ...shake(u, [[0.34, 9], [0.56, 8], [0.74, 8], [1.5, 13], [3.5, 7], [3.72, 7], [3.94, 7], [4.16, 7]]) };
    const laugh = [3.5, 3.72, 3.94, 4.16].reduce((s, t0) => s + (u > t0 ? ring(u, t0, 4, 9) : 0), 0);
    const front = wide ? kf(u, [[WIDE + 0.15, -200], [WIDE + 1.15, 2300, E.io]]) : -900;
    palaceBack(ctx, cam, u, wide ? ramp(u, WIDE + 0.2, WIDE + 1.2) : 0);
    layer(ctx, cam, 1, () => {
      land(ctx, yard, "palace", { seed: 21, x0: -900, x1: 3000 });
      const lit = ramp(u, 2.75, 3.2);
      const dark = wide ? (x) => 0.86 * (1 - ramp(front - x, -120, 200)) : (x, y) => lerp(0.9, 0.62, lit * clamp((560 - y) / 200));
      heap(ctx, u, { dark, jig: laugh * 0.5, look: wide && u > 9.2 ? (b) => toward(b.x, b.y, b.x, b.y - 100) : () => [-1, 0.2] });
      // 대왕: 눈이 먼저 뜨이고, 달빛에 드러나고, 껄껄 웃는다. 마지막엔 웃음이 멎고 아래를 본다
      const stop = wide && u > 9.2;
      if (!wide || true)
        rainbowking(ctx, {
          x: HX, y: TOPY + 26 + 5 * laugh, r: KR, sq: laugh * 0.13 + 0.02 * Math.sin(u * 2) + (stop ? 0.05 * ring(u, 9.2, 3, 6) : 0), rot: stop ? kf(u, [[9.2, 0], [9.6, -0.12], [9.95, -0.12], [10.2, 0.1]]) : 0,
          hue: wide ? 0.2 : 0.4 + u * 0.9, dark: wide ? dark(HX, 0) : lerp(0.92, 0, lit),
          lid: wide ? pick(u, [[0, 0], [9.72, 1], [9.8, 0]]) : 1 - ramp(u, 2.25, 2.4), wide: stop ? 1.15 : 1,
          look: wide ? kf(u, [[9.1, [-0.7, 0.4]], [9.3, [-0.5, 1], E.out], [9.95, [-0.5, 1]], [10.15, [0.7, 1], E.out]]) : see ? [-1, 0.6] : [-0.7, 0.7], mouth: wide ? 0 : clamp(laugh * 1.4 + (u > 3.5 && u < 4.5 ? 0.5 : 0)),
          crown: { dy: -9 * Math.abs(laugh), rot: stop ? kf(u, [[9.3, 0], [9.6, -0.2, E.back]]) : 0 },
        }, u);
      if (!wide) eyesInDark(ctx, u, u - 2.3, OX, 800);
      // 달빛이 왼쪽부터 산을 훑는다
      if (wide && front < 2400) {
        const g = ctx.createLinearGradient(front - 500, 0, front + 160, 0);
        g.addColorStop(0, "rgba(255,244,214,0)");
        g.addColorStop(0.75, "rgba(255,244,214,0.3)");
        g.addColorStop(1, "rgba(255,244,214,0)");
        ctx.fillStyle = g;
        ctx.save();
        ctx.transform(1, 0, -0.35, 1, 300, 0);
        ctx.fillRect(front - 500, -900, 660, 3000);
        ctx.restore();
      }
      // 짝꿍: 넓은 컷에서는 산 앞에 조그맣게
      if (wide) {
        const j = hop(u, [LAST.x - 74, G], [[WIDE + 0.5, 0.26, LAST.x - 74, G, 50], [9.0, 0.26, LAST.x - 74, G, 60]]);
        pal(ctx, { x: j.x, y: j.y, r: 34, sq: j.sq, look: [-1, 0], eyes: "happy", shadow: G }, u);
      }
      // 떨어지는 넷
      for (const [id, t0] of LAND) {
        const [, x, r] = CREW.find((c) => c[0] === id);
        const fall = u < t0;
        const y = fall ? yard(x) - (t0 - u) * 2700 : yard(x);
        if (fall && t0 - u > 0.6) continue;
        const scared = u > 2.0;
        const up = wide ? pick(u, [[0, [1, -0.1]], [9.5, [1, -0.4]]]) : u > 1.95 ? [1, -0.9] : [1, 0];
        const dizzy = id === "cue" && u < 1.4;
        who(ctx, id, {
          x, y, r, shadow: yard(x), sq: fall ? -0.2 : 0.34 * ring(u, t0, 3.2, 6) + 0.02 * Math.sin(u * 2 + x), lean: scared && !wide ? -0.07 : 0, rot: id === "boomer" && u < 1.3 ? 0.3 * (1 - ramp(u, 0.95, 1.3)) : 0,
          hat: [0, fall ? -20 : -34 * Math.max(0, wob(u, t0, 2.4, 6)), 0],
          hands: id === "boomer" ? [[0, fall ? -70 : 0]] : [], prop: id === "fizzy" && scared && !wide ? [-14, -34, 0] : undefined,
          face: { eyes: fall ? "squeeze" : dizzy ? "dizzy" : "open", look: up, turn: 0.5, mouth: id === "boomer" ? (wide ? "o" : "grin") : scared ? (wide ? "o" : "wavy") : "flat", brow: id === "fizzy" && !wide ? "brave" : null, lid: blink(u, x), wide: scared ? 1.12 : 1 },
        }, u);
        if (id === "fizzy") {
          const b = hop(u, [x, y - r * 2.6], [[t0 + 0.02, 0.4, x, yard(x) - r * 2.6, 70, 0.01]]);
          bubble(ctx, { tag: "투구노랑", color: "yellow", x: x + 2, y: b.y - 25, r: 27, sq: b.sq, look: [1, scared ? -0.8 : 0], wide: scared ? 1.25 : 1 }, u);
        }
        dust(ctx, x, yard(x), u - t0, 1.1, 8);
      }
      // 몽글은 한참 뒤에. 털썩
      const tf = 1.5;
      if (u > tf - 0.5) {
        const fall = u < tf;
        const ox = OX;
        const y = fall ? yard(ox) - (tf - u) * 2700 : yard(ox);
        const got = see && u > SEE;
        who(ctx, "olly", {
          x: ox, y, r: R, shadow: yard(ox), buddy: false, sq: fall ? -0.2 : 0.42 * ring(u, tf, 2.6, 5) + 0.02 * Math.sin(u * 2.6) - (got ? 0.1 * ring(u, SEE, 4, 7) : 0), lean: see ? 0.03 : 0, hat: [0, fall ? -24 : -40 * Math.max(0, wob(u, tf, 2.2, 5)), 0],
          hands: see && !got ? [[24, -14], [-24, -14]] : got ? [[6, -26], [-8, -44]] : wide ? [[0, 0], [0, -20]] : [],
          face: { eyes: fall || u < 1.72 ? "squeeze" : "open", look: wide ? [1, 0] : got ? [1, 0.45] : u > 1.95 ? [0.8, -0.9] : [0, 0], turn: 0.6, mouth: got ? "O" : see ? "wavy" : u > 1.95 ? "o" : wide ? "smile" : "flat", brow: see && !got ? "worry" : null, wide: got ? 1.25 : 1.08, lid: got || see ? pick(u, [[0, 0], [4.86, 1], [4.94, 0]]) : 0 },
        }, u);
        dust(ctx, ox, yard(ox), u - tf, 1.4, 9);
        alert(ctx, ox + 26, y - 225, u - SEE, 0.8);
      }
    });
    if (!wide) vignette(ctx, see ? 0.6 : 0.78, "10,3,30");
    else vignette(ctx, 0.5, "10,3,30");
    // 대왕의 그림자가 내려앉는다
    if (u < 2.9) veil(ctx, "#10062c", 0.3 * ramp(u, 1.8, 2.2));
    if (u < 0.2) veil(ctx, "#10062c", 1 - u / 0.2);
  },
};
/** 짝꿍은 아무렇지도 않다. 마지막 하나를 밀어 넣는 중 */
function buddyAtWork(ctx, u) {
  const tx = LAST.x;
  const cam = { x: tx - 70 + 14 * u, y: G - 78, z: 3.0 };
  palaceBack(ctx, cam, 6, 0.3);
  layer(ctx, cam, 1, () => {
    land(ctx, yard, "palace", { seed: 21, x0: -300, x1: 2200 });
    const bump = ring(u, 1.12, 4, 7);
    heap(ctx, u, { dark: (x) => clamp((x - 760) / 160) * 0.6, seen: (b) => b.x < 1050 && b.i !== LAST.i, look: (b) => (u > 1.1 ? [-1, 0.4] : [-0.8, 0.6]), jig: bump * 0.35 });
    // 두 번 끙끙, 세 번째에 쏙
    const rx = kf(u, [[0, tx - 86], [0.16, tx - 86], [0.4, tx - 66, E.out], [0.52, tx - 72], [0.6, tx - 72], [0.82, tx - 42, E.out], [0.96, tx - 48], [1.12, tx, E.in]]);
    bubble(ctx, { tag: "마지막빨강", color: "red", x: rx, y: LAST.y, r: HR, sq: 0.13 * bump - (u < 1.1 ? 0.05 * Math.sin(u * 40) : 0), rot: (rx - tx) / 120, look: u > 1.5 ? [-1, 0.2] : [0.6, 0], lid: blink(u, 401), wide: 1.05, shadow: G }, u);
    const lean = clamp((tx - rx) / 90) * 0.35;
    const h = hop(u, [rx - 73, G], [[1.52, 0.24, tx - 92, G, 34, 0.12], [1.84, 0.24, tx - 92, G, 40, 0.06]]);
    const bx = u < 1.45 ? Math.min(rx, tx) - 73 + (u > 1.12 ? -14 * ramp(u, 1.16, 1.34) : 0) : lerp(h.x, tx - 92, 1);
    const push = u < 1.12;
    pal(ctx, { x: bx, y: h.y, r: 34, sq: h.sq + (push ? 0.14 * Math.abs(Math.sin(u * 7.4)) : 0.1 * ring(u, 1.16, 4, 7)), rot: push ? 0.12 + lean : 0, look: push ? [1, 0.1] : u > 1.4 ? [-1, -0.2] : [1, 0], eyes: push ? "squeeze" : u > 1.62 ? "happy" : "dot", wide: u > 1.3 && u < 1.62 ? 1.45 : 1, mouth: push ? "flat" : "smile", shadow: G }, u);
    // 땀방울
    if (push)
      for (let k = 0; k < 3; k++) {
        const q = (u * 2.2 + k / 3) % 1;
        ctx.fillStyle = "#bfeaff";
        ctx.beginPath();
        ctx.arc(bx - 26 - q * 26, G - 66 - q * 22 + q * q * 40, 4 * (1 - q), 0, TAU);
        ctx.fill();
      }
  });
  vignette(ctx, 0.6, "10,3,30");
}

/* ───── 9. 공 하나 ───── */
const THROW = 0.95;
const TOK = 1.52;
const GO = 2.42;
const when = (b) => GO + [0, 0.62, 1.02, 1.36][b.c] + Math.hypot(b.x - LAST.x, (b.y - G) * 0.8) / 2900 + rnd(b.i) * 0.05;
const KFALL = GO + 1.95;
const KPOP = GO + 2.62;
const ball = {
  name: "9 공 하나",
  end: 5.6,
  cues: [[0.3, "charge"], [THROW, "throwBall"], [TOK, "stick"], ...[0, 0.12, 0.62, 0.75, 1.02, 1.14, 1.36, 1.5, 1.62].map((d, i) => [GO + d, "pop", i + 1, 1.1]), [KFALL, "kingthud"], [KPOP, "kingpop"]],
  draw(ctx, u) {
    const near = u < THROW + 0.1;
    const cam = near
      ? { x: OX + 40, y: 720, z: kf(u, [[0, 1.9], [0.8, 2.05]]) }
      : { x: kf(u, [[THROW, 640], [TOK, 730, E.out], [GO, 760], [GO + 0.55, 960, E.out], [KFALL, 1130], [KPOP, 1200]]), y: kf(u, [[THROW, 640], [GO, 680], [GO + 0.55, 440, E.out], [GO + 1.4, 440], [KFALL + 0.1, 600]]), z: kf(u, [[THROW, 1.3], [TOK, 1.4], [GO, 1.6], [GO + 0.55, 0.84, E.out], [GO + 1.4, 0.86], [KFALL, 1.05], [KPOP, 1.22, E.in]]), ...shake(u, [[GO, 13], [GO + 0.62, 13], [GO + 1.02, 14], [GO + 1.36, 15], [KFALL, 26], [KPOP, 46]]) };
    palaceBack(ctx, cam, u + 12, 1);
    layer(ctx, cam, 1, () => {
      land(ctx, yard, "palace", { seed: 21, x0: -900, x1: 3000 });
      // 손을 떠나는 자리에서 그대로 이어진다
      const from = [OX + 105, yard(OX) - 143];
      const to = [LAST.x - HR - 33, G - 74];
      const k = clamp((u - THROW) / (TOK - THROW));
      const bx = lerp(from[0], to[0], k);
      const by = lerp(from[1], to[1], k) - Math.sin(k * Math.PI) * 170;
      const swell = ramp(u, TOK + 0.12, GO, E.lin);
      const base = HEAP.filter((b) => u < when(b));
      if (!near) {
        if (swell > 0 && u < GO) bond(ctx, [...HEAP.filter((b) => b.c === 0), { x: to[0], y: to[1], r: 33 }], swell);
        heap(ctx, u, { gone: (b) => u >= when(b), halo: u < GO ? swell : 0, look: (b) => (u < TOK ? toward(b.x, b.y, bx, by) : u < GO ? (b.c === 0 ? toward(b.x, b.y, HX, TOPY - 200) : toward(b.x, b.y, 640, 860)) : [-0.6, 0.6]), jig: [0, 0.62, 1.02, 1.36].reduce((s, d) => s + ring(u, GO + d, 5, 9), 0) * 0.4, wide: u > GO ? 1.2 : 1 });
        // 대왕: 공을 내려다보고, 발밑이 사라지는 만큼 주저앉다가 떨어진다
        const under = base.filter((b) => Math.abs(b.x - HX) < 150);
        void under;
        const sit = kf(u, [[GO + 0.6, TOPY + 26], [GO + 0.9, TOPY + 40, E.out], [GO + 1.05, TOPY + 60], [GO + 1.3, TOPY + 90, E.out], [GO + 1.55, TOPY + 60, E.out], [KFALL, G, E.in]]);
        const splat = ring(u, KFALL, 2.4, 4.5);
        const boil = ramp(u, KFALL + 0.25, KPOP);
        if (u < KPOP)
          rainbowking(ctx, { x: HX + (boil ? Math.sin(u * 70) * 9 * boil : 0), y: sit, r: KR * (1 + 0.16 * boil), sq: u > KFALL ? 0.34 * splat : (u > GO + 1.5 ? -0.12 : 0) + 0.02 * Math.sin(u * 3), hue: u < GO + 1.3 ? 0.2 : (u - GO) * 5, rot: u < GO + 0.6 ? 0 : u < KFALL ? 0.08 * Math.sin(u * 14) : 0, lid: pick(u, [[0, 0], [TOK + 0.42, 1], [TOK + 0.5, 0]]), wide: u > GO ? 1.28 : u > TOK ? 1.12 : 1, look: u < TOK ? toward(HX, TOPY, bx, by) : u < GO ? [-0.75, 1] : u < GO + 1.3 ? [-0.4, 1] : u > KFALL ? [0, -0.2 + 0.2 * boil] : [0, -1], mouth: u > GO ? (u > KFALL + 0.1 ? 0.15 : 0.9) : 0, crown: { dy: u > GO + 1.55 && u < KFALL ? -60 * ramp(u, GO + 1.55, KFALL) : u > KFALL ? -60 * (1 - ramp(u, KFALL, KFALL + 0.12, E.in)) : 0, rot: u > KFALL + 0.12 ? -0.16 : 0 } }, u);
      }
      // 짝꿍은 어느새 몽글 쪽으로
      const pj = hop(u, [LAST.x - 74, G], [[THROW + 0.06, 0.3, OX + 210, G, 80, 0.08], [THROW + 0.42, 0.24, OX + 142, G, 60, 0.05]]);
      if (!near) pal(ctx, { x: pj.x, y: pj.y, r: 34, sq: pj.sq, look: [1, u > GO ? -0.4 : 0], eyes: u > GO ? "happy" : "dot", shadow: G, wide: 1.1 }, u);
      for (const [id, x, r] of CREW) who(ctx, id, { x, y: yard(x), r, shadow: yard(x), sq: 0.02 * Math.sin(u * 2 + x) + (u > GO ? 0.06 * Math.sin(u * 15 + x) : 0), hands: u > GO && id === "boomer" ? [[0, -70]] : [], face: { eyes: "open", look: u < THROW ? [x < OX ? 1 : -0.6, 0.1] : toward(x, 780, Math.max(bx, u > GO ? HX : 0), u > GO ? 500 : by), turn: near && x > OX ? -0.3 : 0.5, mouth: u > GO ? (id === "boomer" ? "yell" : "O") : "flat", lid: blink(u, x + 3), wide: u > GO ? 1.15 : 1 } }, u);
      const yb = yard(300) - 96 * 2.6 - 25;
      bubble(ctx, { tag: "투구노랑", color: "yellow", x: 302, y: yb, r: 27, look: [1, -0.1], wide: u > GO + 0.5 ? 1.35 : 1 }, u);
      // 몽글의 한 번
      const wind = kf(u, [[0.25, 0], [0.7, 1], [0.86, 1.1], [THROW, -1, E.in3], [1.5, 0]]);
      const glad = u > GO + 0.1;
      who(ctx, "olly", {
        x: OX, y: yard(OX), r: R, shadow: yard(OX), buddy: false, sq: 0.13 * Math.max(0, wind) - 0.13 * Math.max(0, -wind) + (glad ? 0.07 * Math.sin(u * 13) : 0), lean: -0.16 * wind, hat: [6 * wind, 0, 0.08 * wind],
        hands: [[lerp(0, 24, Math.max(0, wind)), -10 * Math.abs(wind)], glad ? [0, -60 - 14 * Math.sin(u * 13)] : [lerp(-30, -96, clamp(wind)) + 52 * Math.max(0, -wind), lerp(-40, -96, clamp(wind)) - 10 * Math.max(0, -wind)]],
        face: { eyes: glad ? "happy" : "open", turn: 0.6, look: [1, u < 0.3 ? 0.4 : 0], mouth: glad ? "joy" : u < 0.55 ? "smile" : u < THROW ? "tight" : u > TOK ? "o" : "tight", brow: u > 0.5 && u < TOK ? "brave" : null, lid: u < 0.5 ? pick(u, [[0, 0], [0.18, 1], [0.27, 0]]) : 0 },
      }, u);
      // 빨간 공 (흰 테: 내 공)
      if (u < GO) {
        const hold = u < THROW;
        const hx = OX + 88 * 0.92 + (lerp(-30, -96, clamp(wind)) + 52 * Math.max(0, -wind)) * 0.92 + 4;
        const hy = yard(OX) - 62 * 0.92 + (lerp(-40, -96, clamp(wind)) - 10 * Math.max(0, -wind)) * 0.92 - 40;
        const [x, y] = hold ? [hx, hy] : [bx, by];
        if (!hold && k < 1) {
          ctx.strokeStyle = "rgba(255,84,112,0.45)";
          ctx.lineWidth = 54;
          ctx.lineCap = "round";
          ctx.beginPath();
          const q = Math.max(0, k - 0.12);
          ctx.moveTo(lerp(from[0], to[0], q), lerp(from[1], to[1], q) - Math.sin(q * Math.PI) * 170);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        bubble(ctx, { tag: "빨간공", color: "red", x, y, r: 33 * (1 + 0.1 * swell), plain: true, halo: 0.55, sq: 0.25 * ring(u, TOK, 4, 8) }, u);
      }
      if (!near) for (const b of HEAP) if (u > when(b)) pop(ctx, b.x, b.y, b.r * 1.5, b.color, u - when(b), b.i, 0.7);
      dust(ctx, HX, G, u - KFALL, 3.4, 14, "255,190,240");
      // 대왕의 팡: 네 색이 겹겹이
      ["blue", "green", "yellow", "red"].forEach((c, i) => pop(ctx, HX, G - 200, 430 - i * 95, c, u - KPOP - i * 0.05, i * 5, 2));
      const crown = u - KPOP;
      if (crown > 0) {
        ctx.save();
        ctx.translate(HX - 90 * crown, G - 480 - 1500 * crown + 700 * crown * crown);
        ctx.rotate(-crown * 7);
        ctx.scale(1.7, 1.7);
        put(ctx, "king.crown", -200, -165);
        ctx.restore();
      }
    });
    vignette(ctx, 0.42, "10,3,30");
    veil(ctx, "#fff3d0", ramp(u, KPOP + 0.14, KPOP + 0.62, E.in));
  },
};

/* ───── 10. 아침 ───── */
/** 스무 친구가 서는 자리: 앞줄은 몽글 양옆, 뒷줄은 반 칸 어긋나게 (완주 장면과 같은 구도). 빨간 셋은 오른쪽에 띄엄띄엄 */
const FRONT = [["fizzy", -135], ["cue", -261], ["gulp", -387], ["echo", -513], ["string", -639], ["sprout", -765], ["boomer", 158], ["breeze", 290], ["thump", 423], ["frost", 549], ["clap", 684], ["spark", 806]];
const BACK = [["pale", -68], ["stack", -200], ["yoyo", -324], ["prank", -454], ["twinkle", -585], ["wave", 81], ["sand", 220]];
const MX = 930;
let rim = null;
const EYE = 5.3;
const SHOVE = [5.86, 6.5];
const END = 7.9;
const dawn = {
  name: "10 아침",
  day: true,
  skip: 0.25,
  end: END,
  caps: [[1.5, 4.5, { ko: ["방울 나라에 아침이 왔다."], en: ["Morning comes to Bubble Land."] }, 1012]],
  cues: [[0.75, "step", 2], [1.02, "step", 3], [1.32, "home"], [2.24, "crowndrop"], ...Array.from({ length: 12 }, (_, i) => [2.0 + i * 0.16, "patter", i]), [4.45, "crownoff"], [EYE, "gleam"], [5.5, "hop"], [SHOVE[0], "bump"], [SHOVE[0] + 0.34, "scrape"], [SHOVE[1], "bump"], [SHOVE[1] + 0.34, "stick"]],
  draw(ctx, u) {
    const tight = ramp(u, 5.0, 5.7);
    const cam = { x: lerp(kf(u, [[0, 930], [2, 948]]), 1212, tight), y: lerp(kf(u, [[0, 640], [1.7, 640], [3.6, 540]]), 700, tight), z: lerp(kf(u, [[0, 1.6], [1.7, 1.62], [3.6, 1.1], [5.0, 1.14]]), 1.62, tight) + 0.06 * ramp(u, 6.9, END) };
    // 셋이 서로를 보는 마지막 한 박자는 바짝 붙는다
    if (u > SHOVE[1] + 0.5) Object.assign(cam, { x: MX + 322, y: 730, z: 2.3 + 0.12 * ramp(u, SHOVE[1] + 0.5, END, E.lin) });
    const day = kf(u, [[0, 0.55], [2.2, 1]]);
    backdrop(ctx, "night", cam, u + 90, { moon: [1500, 120, 0.9], dawn: day, sun: kf(u, [[0, 0.25], [3, 1, E.out]]), sunAt: [960, 470] });
    layer(ctx, cam, 1, () => {
      land(ctx, hill, "night", { dawn: day });
      const beat = (x) => (u > 3.95 && u < 5.2 ? Math.sin(((u - 3.95) * 1.7 - (x / W) * 0.6) * TAU) : 0);
      const cheer = (x) => Math.max(0, beat(x));
      // 폴짝 사이마다 내려앉아 눌렸다가 다시 힘을 모은다
      const sit = (x) => 0.17 * Math.max(0, -beat(x)) ** 1.5 * ramp(u, 4.05, 4.3);
      const g = (x) => hill(x);
      // 짝꿍의 마지막 버릇
      const shoveX = [ramp(u, SHOVE[0], SHOVE[0] + 0.34, E.out), ramp(u, SHOVE[1], SHOVE[1] + 0.34, E.out)];
      const boomX = MX + 158;
      const moveOf = { thump: -101 * shoveX[0], clap: -196 * shoveX[1] };
      const stand = (id, dx, row, i, pen = ctx) => {
        const side = dx < 0 ? -1 : 1;
        const near = Math.abs(dx);
        const x1 = MX + dx + (moveOf[id] ?? 0);
        const y = g(MX + dx) + (row ? -68 : 22);
        const t0 = (row ? 2.35 : 1.75) + near * 0.0013;
        const x0 = MX + side * (1250 + near * 0.2);
        const crewHere = id === "fizzy" || id === "cue" || id === "boomer";
        const hops = 3;
        const h = crewHere ? hop(u, [x1, y], []) : hop(u, [x0, y], Array.from({ length: hops }, (_, k) => [t0 + k * 0.32, 0.27, lerp(x0, x1, (k + 1) / hops), y, 70 - k * 12, 0.05]));
        if (!crewHere && u < t0 - 0.02) return null;
        const c = cheer(x1);
        const pushed = id === "thump" ? ring(u, SHOVE[0], 3.6, 6) * 0.2 : id === "clap" ? ring(u, SHOVE[1], 3.6, 6) * 0.2 + ring(u, SHOVE[1] + 0.34, 4, 7) * 0.14 : id === "boomer" ? ring(u, SHOVE[0] + 0.34, 4, 7) * 0.14 + ring(u, SHOVE[1] + 0.34, 4, 7) * 0.1 : 0;
        // 살랑과 꽁꽁은 밀려오는 친구를 피해 뒷줄로 폴짝 비킨다
        const dodge = id === "breeze" ? SHOVE[0] - 0.04 : id === "frost" ? SHOVE[1] - 0.08 : 0;
        if (dodge && u > dodge - 0.1) Object.assign(h, hop(u, [x1, y], [[dodge, 0.26, x1 + (id === "frost" ? 26 : -4), id === "frost" ? y - 34 : y - 88, 60, 0.06]]));
        const x = h.x;
        const sq = h.sq + pushed + sit(x1) - 0.09 * c + 0.015 * Math.sin(u * 2.2 + i);
        const red = id === "boomer" || id === "thump" || id === "clap";
        const stare = u > SHOVE[1] + 0.5;
        const watch = u > EYE + 0.5;
        const palX = buddyPos(u).x;
        let f = { eyes: c > 0.1 ? "happy" : "open", mouth: c > 0.1 ? "joy" : { boomer: "grin", prank: "smirk", fizzy: "smile", cue: "smirk" }[id] ?? "smile", look: [-side * 0.5, -0.3], turn: -side * 0.35, lid: blink(u, i + 500) };
        if (watch) f = { ...f, eyes: "open", mouth: "flat", look: [clamp((palX - x1) / 200, -1, 1), 0.35], turn: clamp((palX - x1) / 260, -0.6, 0.6) };
        if (red && u > SHOVE[0] && (id !== "clap" || u > SHOVE[1])) f = { ...f, mouth: "o", wide: 1.12 };
        if (stare) {
          // 셋이 서로를 본다. 나머지는 슬금슬금 물러난다
          const t3 = u - SHOVE[1] - 0.5;
          if (red) f = { eyes: "open", mouth: t3 > 0.35 ? "wavy" : "o", wide: 1.22, turn: 0, look: id === "boomer" ? [1, 0] : id === "clap" ? [-1, 0] : t3 < 0.36 ? [-1, 0] : [1, 0], lid: 0 };
          else f = { ...f, mouth: "o", wide: 1.15, look: [clamp((boomX + 90 - x1) / 90, -1, 1), 0.1] };
        }
        if (id === "sand") f = { eyes: u > 4.75 && u < 5.25 ? "wink" : "shut", mouth: "o", look: [0, 0], turn: 0 };
        const shy = stare && !red && id !== "sand" ? (x1 < boomX ? -1 : 1) * 16 * ramp(u, SHOVE[1] + 0.6, SHOVE[1] + 0.9) : 0;
        const r = row ? 66 : 73;
        const fl = follow(h);
        who(pen, id, { x: x + shy, y: h.y - c * 52, r, flip: x1 > MX && !["boomer", "thump", "clap", "sand"].includes(id) ? -1 : 1, shadow: pen === ctx ? y : undefined, sq, hat: fl.hat, face: { ...f, look: x1 > MX && !["boomer", "thump", "clap", "sand"].includes(id) ? [-f.look[0], f.look[1]] : f.look, turn: x1 > MX && !["boomer", "thump", "clap", "sand"].includes(id) ? -(f.turn ?? 0) : f.turn } }, u);
        if (id === "fizzy") bubble(ctx, { tag: "투구노랑", color: "yellow", x: x + shy + 1, y: h.y - c * 52 - r * 2.62 * squash(sq)[1] - 17, r: 19, look: [1, 0.2], sq: 0.1 * c, lid: blink(u, 555) }, u);
        if (id === "sand") snore(ctx, x + 26, h.y - 84, u, 5.32);
        return { x: x + shy, y: h.y - c * 52 - r * 1.1, r };
      };
      BACK.forEach(([id, dx], i) => stand(id, dx, 1, i));
      const at = {};
      const later = [];
      FRONT.forEach(([id, dx], i) => {
        if (moveOf[id] !== undefined || id === "boomer") later.push([id, dx, i]);
        else at[id] = stand(id, dx, 0, i);
      });
      // 붙은 셋의 흰 테
      const glow = ramp(u, SHOVE[1] + 0.42, END - 0.1, E.lin);
      if (glow > 0) {
        // 셋의 윤곽을 따라 번지는 테: 한 장에 그려 크림색으로 채운 뒤 둘레로 밀어 찍는다
        rim ??= Object.assign(document.createElement("canvas"), { width: ctx.canvas.width, height: ctx.canvas.height });
        const c = rim.getContext("2d");
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-over";
        c.clearRect(0, 0, rim.width, rim.height);
        c.setTransform(ctx.getTransform());
        for (const [id, dx, i] of later) stand(id, dx, 0, i, c);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-in";
        c.fillStyle = "#fff8e7";
        c.fillRect(0, 0, rim.width, rim.height);
        const d = 26 * glow * (rim.width / W);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (let k = 0; k < 24; k++) ctx.drawImage(rim, Math.cos((k / 24) * TAU) * d, Math.sin((k / 24) * TAU) * d);
        ctx.restore();
      }
      for (const [id, dx, i] of later) at[id] = stand(id, dx, 0, i);
      // 몽글과 돌아온 짝꿍
      const b = buddyPos(u);
      const home = u > 1.32 && u < 5.5;
      const c = cheer(MX);
      const crownY = kf(u, [[1.55, -900], [2.24, 0, E.in]]);
      const clank = ring(u, 2.24, 4, 7);
      const oy = hill(MX) + 22;
      who(ctx, "olly", {
        x: MX, y: oy - c * 60, r: R, shadow: oy, sq: 0.02 * Math.sin(u * 2.4) + 0.22 * ring(u, 1.32, 3.2, 6) + 0.1 * clank + sit(MX) - 0.08 * c - 0.1 * ring(u, 5.5, 3, 6),
        buddy: home ? { sq: 0.3 * ring(u, 1.32, 3.4, 7) + 0.24 * clank + (u > 5.3 ? 0.24 * ramp(u, 5.3, 5.5) : 0), eyes: u < 2.2 ? "happy" : u > 4.45 ? "dot" : "shut", look: u > EYE ? [1, 0.3] : u > 4.6 ? [0.2, 0] : [0, 0], wide: u > EYE ? 1.6 : 1, mouth: "smile" } : false,
        hat: [0, 12 * Math.max(0, ring(u, 1.32, 3, 6)) + 6 * Math.max(0, clank), 0.06 * wob(u, 1.32, 2.6, 5)],
        hands: u < 1.3 ? [[-8, -40], [8, -46]] : c > 0.1 ? [[-10, -60], [10, -60]] : [[0, 0], [0, 0]],
        face: { eyes: u > 1.32 && u < 4.6 ? "happy" : "open", mouth: u < 1.3 ? "O" : u < 4.7 ? "joy" : u > SHOVE[1] + 0.5 ? "o" : "flat", look: u < 1.32 ? [clamp((b.x - MX) / 100, -1, 1), clamp((b.y - 700) / 200, -1, 0.4)] : u > 5.5 ? [1, 0.2] : u > 4.7 ? [0.3, -1] : [0, 0], turn: u < 1.2 ? 0.5 : u > 5.5 ? 0.6 : 0, wide: u > 5.4 ? 1.12 : 1 },
      }, u);
      // 떨어진 왕관이 짝꿍을 통째로 덮는다
      if (u > 1.5 && u < 5.4) {
        const off = u > 4.45;
        const cx = MX + 24 + (off ? -(u - 4.45) * 520 : 0);
        const cy = oy - c * 60 - 230 + (off ? -700 * (u - 4.45) + 1900 * (u - 4.45) ** 2 : crownY + 8 * clank);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(off ? -(u - 4.45) * 7 : u < 2.24 ? (2.24 - u) * 8 : 0.1 + 0.1 * wob(u, 2.24, 3, 4) + 0.03 * Math.sin(u * 3));
        ctx.scale(0.62, 0.62);
        put(ctx, "king.crown", -200, -168);
        ctx.restore();
      }
      if (!home) pal(ctx, { x: b.x, y: b.y, r: 34, sq: b.sq, rot: b.rot, look: u < 1.4 ? [-1, -0.2] : u > SHOVE[1] + 0.6 ? [0.8, -0.7] : [1, -0.1], eyes: u < 1.4 ? "happy" : (u > SHOVE[0] && u < SHOVE[0] + 0.32) || (u > SHOVE[1] && u < SHOVE[1] + 0.32) ? "squeeze" : u > SHOVE[1] + 0.6 ? "happy" : "dot", wide: 1.15, shadow: hill(b.x) + 30, mouth: "smile" }, u);
    });
    confetti(ctx, u - 2.6, 70, 1 - ramp(u, 5.0, 5.6));
    veil(ctx, "#fff3d0", 1 - ramp(u, 0, 0.7));
  },
};
/** 아침의 짝꿍: 뛰어와 머리 위로, 나중에는 빨강을 향해 */
function buddyPos(u) {
  const y = (x) => hill(x) + 30;
  const [hx, hy] = [MX + (26 * R) / 100, hill(MX) + 22 - ((112 + 127 - 37) * R) / 100];
  if (u < 1.4) return { ...hop(u, [1330, y(1330)], [[0.42, 0.28, 1210, y(1210), 60, 0.06], [0.75, 0.24, 1090, y(1090), 56, 0.05], [1.0, 0.32, hx, hy, 130, 0.1]]), rot: -0.1 };
  const th = MX + 423;
  const cl = MX + 684;
  // 짝꿍은 미는 친구의 오른쪽 옆구리에 붙는다
  const by = 112;
  const h = hop(u, [hx, hy], [[5.5, 0.3, th + by, y(th), 120, 0.2], [SHOVE[0], 0.34, th - 101 + by, y(th - 101), 10, 0.05], [6.22, 0.26, cl + by, y(cl), 130, 0.08], [SHOVE[1], 0.34, cl - 196 + by, y(cl - 196), 10, 0.05], [7.02, 0.24, cl - 172 + by, y(cl - 172), 40, 0.1]]);
  const push = (u > SHOVE[0] && u < SHOVE[0] + 0.34) || (u > SHOVE[1] && u < SHOVE[1] + 0.34);
  return { ...h, rot: push ? -0.3 : 0 };
}

/* ───── 11. 로고 ───── */
let LOGO = null;
let EN = false;
export const setLogo = (img, lang) => {
  LOGO = img;
  EN = lang === "en";
};
const title = {
  name: "11 팡",
  day: true,
  end: 3.25,
  caps: [[0.95, 9, { ko: ["같은 색 셋이 모이면, 팡!"], en: ["Three of a color go POP!"] }, 892, 92]],
  cues: [[0, "finalpop"]],
  draw(ctx, u) {
    const cam = { x: 960, y: 400, z: 1.06 - 0.02 * E.out(clamp(u / 3.5)), ...shake(u, [[0, 40]]) };
    backdrop(ctx, "night", cam, u + 90, { dawn: 1, sun: 1, sunAt: [960, 430], moon: null });
    layer(ctx, cam, 1, () => land(ctx, (x) => hill(x) + 175, "night", { dawn: 1 }));
    ["blue", "green", "yellow", "red"].forEach((c, i) => pop(ctx, 960, 470, 620 - i * 120, i === 3 ? "red" : c, u - (3 - i) * 0.035, 9 + i, 2.2));
    const k = clamp((u - 0.07) / 0.3);
    if (k > 0) {
      const s = kf(u, [[0.07, 0.2], [0.24, 1.2, E.out], [0.4, 0.94], [0.54, 1.03], [0.7, 1]]);
      const sq = 0.06 * ring(u, 0.3, 3, 5);
      const [sx, sy] = squash(sq);
      ctx.save();
      ctx.translate(960, 440 + 6 * Math.sin(u * 2.2));
      ctx.rotate(0.05 * wob(u, 0.2, 2.4, 4));
      ctx.scale(s * sx * (EN ? 0.95 : 0.98), s * sy * (EN ? 0.95 : 0.98));
      ctx.drawImage(LOGO, -640, -280, 1280, 560);
      ctx.restore();
    }
    // 짝꿍이 또 하나를 밀고 지나간다
    const x = 260 + (u - 1.5) * 250;
    if (u > 0.4) {
      const g = (q) => hill(q) + 190;
      const bob = Math.abs(Math.sin(u * 8));
      const bx = Math.min(x, 2200);
      bubble(ctx, { color: "red", x: bx + 82, y: g(bx + 82) - 44 - bob * 8, r: 44, rot: 0.1 * Math.sin(u * 8), look: [-0.5, 0.4], shadow: g(bx + 82), sq: 0.08 * Math.cos(u * 16) }, u);
      pal(ctx, { x: bx, y: g(bx) - bob * 6, r: 36, rot: 0.2, sq: 0.1 * Math.sin(u * 16), look: [1, 0], wide: 1.1, shadow: g(bx) }, u);
    }
    confetti(ctx, u + 0.3, 50, 0.9);
    veil(ctx, "#0a0726", ramp(u, 2.95, 3.25, E.lin));
  },
};
export const SHOTS_C = [king, ball, dawn, title];
void [H, HEX, COLORS, star4, hop];
