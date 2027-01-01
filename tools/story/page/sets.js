/** 무대: 하늘·달·구름·언덕의 겹과, 발밑의 땅·젤리·바람 */
import { W, H, INK, TAU, clamp, lerp, E, rnd, layer, put, star4 } from "./kit.js";

/** 별이 깜빡인다 */
function twinkle(ctx, t, a = 1) {
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 22; i++) {
    const k = 0.5 + 0.5 * Math.sin(t * (1.1 + (i % 4) * 0.45) + i * 1.7);
    ctx.globalAlpha = (0.2 + 0.65 * k) * a;
    star4(ctx, ((i * 331.7 + 60) % 2100) - 60, ((i * 149.3) % 980) - 420, (5 + (i % 3) * 4) * (0.6 + 0.4 * k));
  }
  ctx.globalAlpha = 1;
}
/**
 * 먼 풍경. o = { moon: [x, y, 배율]|null, clouds: 흐르는 빠르기, dawn: 0~1 (밤에서 아침으로), sun: 0~1 }
 */
export function backdrop(ctx, name, cam, t, o = {}) {
  const { moon = [1560, 190, 1], dawn = 0, wind = 6 } = o;
  const both = (kind, x, y) => {
    if (dawn < 1) put(ctx, `${kind}.${name}`, x, y);
    if (dawn > 0) put(ctx, `${kind}.dawn`, x, y, dawn);
  };
  layer(ctx, cam, 0.05, () => both("sky", -190, -560));
  if (dawn < 1) layer(ctx, cam, 0.07, () => twinkle(ctx, t, 1 - dawn));
  if (moon)
    layer(ctx, cam, 0.12, () => {
      ctx.translate(moon[0], moon[1]);
      ctx.scale(moon[2], moon[2]);
      put(ctx, "moon", -450, -450, 1 - dawn * 0.75);
    });
  if (o.sun !== undefined) layer(ctx, cam, 0.16, () => sun(ctx, t, o.sun, o.sunAt ?? [960, 560]));
  layer(ctx, cam, 0.2, () => {
    for (const [x, y, k, c, a] of [[1720, 330, 1.3, "blue", 0.6], [1350, 350, 0.8, "pink", 0.45], [180, 470, 1.4, "pink", 0.5], [620, 250, 0.8, "blue", 0.32], [2180, 520, 1.3, "pink", 0.5], [-160, 300, 1, "blue", 0.4]]) {
      const px = ((x + t * wind * (0.7 + k * 0.4) + 500) % 3000) - 500;
      ctx.save();
      ctx.translate(px, y);
      ctx.scale(k, k);
      put(ctx, `cloud.${c}`, -200, -80, a);
      ctx.restore();
    }
  });
  if (o.hills === false) return;
  layer(ctx, cam, 0.32, () => both("back", -640, 270));
  if (o.haze !== 0)
    layer(ctx, cam, 0.4, () => {
      const g = ctx.createLinearGradient(0, 560, 0, 900);
      const c = dawn > 0.5 ? "255,214,190" : name === "storm" ? "150,170,196" : name === "grape" ? "255,130,210" : name === "meadow" ? "120,226,180" : "196,110,214";
      g.addColorStop(0, `rgba(${c},0)`);
      g.addColorStop(1, `rgba(${c},0.3)`);
      ctx.fillStyle = g;
      ctx.fillRect(-900, 560, 3800, 700);
    });
  layer(ctx, cam, 0.58, () => both("mid", -640, 350));
}
function sun(ctx, t, up, [x, y]) {
  if (up <= 0) return;
  const cy = lerp(y + 560, y, up);
  const r = 168;
  ctx.fillStyle = "#fff0a0";
  ctx.globalAlpha = 0.26 * up;
  ctx.beginPath();
  for (let q = 0; q < 16; q++) {
    const a = t * 0.1 + (q / 16) * TAU;
    const w = q % 2 ? 0.05 : 0.09;
    ctx.moveTo(x, cy);
    ctx.lineTo(x + Math.cos(a - w) * 1700, cy + Math.sin(a - w) * 1700);
    ctx.lineTo(x + Math.cos(a + w) * 1700, cy + Math.sin(a + w) * 1700);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(x, cy, r * 0.8, x, cy, r * 2.6);
  glow.addColorStop(0, "rgba(255,240,170,0.65)");
  glow.addColorStop(1, "rgba(255,240,170,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 3, cy - r * 3, r * 6, r * 6);
  const d = ctx.createRadialGradient(x - r * 0.3, cy - r * 0.4, r * 0.1, x, cy, r);
  d.addColorStop(0, "#fffdf0");
  d.addColorStop(1, "#ffd95a");
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, TAU);
  ctx.fill();
}

const TONE = {
  night: ["#7a5fe0", "#4a3aa8", "#1c1458", "#cdbcff"],
  dawn: ["#c89af4", "#8d68d8", "#4a3298", "#fff0d8"],
  storm: ["#7484a2", "#465470", "#161d30", "#c8d8e8"],
  grape: ["#b45ccc", "#74309c", "#2c0e4c", "#ffb8ec"],
  meadow: ["#4cc49a", "#1f7f76", "#0a2c40", "#c8ffe0"],
  palace: ["#7a3f9c", "#4a2478", "#190a3c", "#ffb0e0"],
};
/** 발밑의 땅. fn(x) = 땅의 높이. dawn이면 아침 빛으로 물든다 */
export function land(ctx, fn, name, { x0 = -500, x1 = 2500, dawn = 0, deep = 520, seed = 1, sprinkle = 60 } = {}) {
  const path = (off = 0) => {
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 12) ctx.lineTo(x, fn(x) + off);
  };
  const paint = (tone, a) => {
    if (a <= 0) return;
    const top = Math.min(fn(x0), fn((x0 + x1) / 2), fn(x1));
    const g = ctx.createLinearGradient(0, top, 0, top + deep);
    g.addColorStop(0, tone[0]);
    g.addColorStop(0.16, tone[1]);
    g.addColorStop(1, tone[2]);
    ctx.globalAlpha = a;
    path();
    ctx.lineTo(x1, 3000);
    ctx.lineTo(x0, 3000);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    path(5);
    ctx.strokeStyle = tone[3];
    ctx.globalAlpha = a * 0.55;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  paint(TONE[name], 1);
  paint(TONE.dawn, dawn);
  // 사탕 가루
  const cols = ["#ff8fcf", "#7ee8ff", "#ffd43b", "#8ff5b5"];
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.42;
  for (let k = 0; k < sprinkle; k++) {
    const x = lerp(x0, x1, rnd(k + seed * 31));
    const y = fn(x) + 34 + rnd(k * 1.7 + seed) ** 1.4 * 330;
    const a = rnd(k + 5) * Math.PI;
    ctx.strokeStyle = cols[k % 4];
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 5);
    ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 5);
    ctx.stroke();
  }
  // 윤기
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 11;
  for (let k = 0; k < 6; k++) {
    const x = lerp(x0, x1, (k + 0.3 + rnd(k + seed) * 0.4) / 6);
    for (const [a, b] of [[0, 120], [150, 162]]) {
      ctx.beginPath();
      for (let q = a; q <= b; q += 12) ctx.lineTo(x + q, fn(x + q) + 26);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 포도 젤리 길: 겉이 출렁이고 발이 닿은 자리가 눌린다. feet = [[x, 깊이, 폭], …] */
export function jelly(ctx, fn, x0, x1, t, under = fn) {
  const top = under((x0 + x1) / 2);
  const shape = (off) => {
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, fn(x) + off);
  };
  ctx.save();
  ctx.lineJoin = "round";
  shape(0);
  ctx.lineTo(x1, 3000);
  ctx.lineTo(x0, 3000);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top - 10, 0, top + 300);
  g.addColorStop(0, "#b07af6");
  g.addColorStop(0.18, "#7a46cf");
  g.addColorStop(1, "#33146e");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // 속에 비치는 말랑한 덩이: 크기와 자리가 저마다 달라 벽돌로 보이지 않게
  for (let k = 0; k < 34; k++) {
    const x = lerp(x0, x1, (k + rnd(k)) / 34);
    const d = 34 + rnd(k + 4) * 230;
    const q = 26 + rnd(k + 8) * 46;
    const y = top + d + q + (under(x) - top) * Math.max(0, 1 - d / 260) + Math.sin(t * 2.2 + k * 1.3) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd(k + 2) * 0.7 - 0.35);
    ctx.fillStyle = `rgba(220,184,255,${0.24 - d * 0.0006})`;
    ctx.beginPath();
    ctx.roundRect(-q, -q * 0.8, q * 2, q * 1.6, q * 0.5);
    ctx.fill();
    ctx.strokeStyle = `rgba(250,240,255,${0.5 - d * 0.0014})`;
    ctx.lineWidth = q * 0.13;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-q * 0.5, -q * 0.3, q * 0.26, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  shape(9);
  ctx.strokeStyle = "rgba(255,240,255,0.75)";
  ctx.lineWidth = 9;
  ctx.stroke();
  shape(0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();
  // 땅과 만나는 가장자리
  ctx.beginPath();
  ctx.moveTo(x0, fn(x0) - 3);
  ctx.lineTo(x0, 3000);
  ctx.stroke();
  ctx.restore();
}

/** 바람 가닥: 끝이 말린 줄 (게임의 돌풍 그림) */
export function gusts(ctx, t, power = 1, dir = -1) {
  ctx.save();
  ctx.lineCap = "round";
  for (let k = 0; k < 9; k++) {
    const life = 1.1 + rnd(k) * 0.7;
    const q = ((t + rnd(k + 3) * 5) % life) / life;
    const n = Math.floor((t + rnd(k + 3) * 5) / life);
    const y = 90 + rnd(k * 7 + n) * 740;
    const span = 260 + rnd(k + n * 3) * 420;
    const x = (dir < 0 ? 1 - q * 1.3 : q * 1.3 - 0.15) * 2100;
    ctx.globalAlpha = 0.5 * power * Math.sin(q * Math.PI);
    ctx.strokeStyle = "#cfe6ff";
    ctx.lineWidth = 5 + rnd(k) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - dir * span * 0.5, y + 26, x - dir * span, y - 6);
    ctx.stroke();
    if (k % 3 === 0) {
      ctx.beginPath();
      ctx.arc(x, y - 22, 22, Math.PI * 0.5, Math.PI * (dir < 0 ? 1.7 : -0.7), dir > 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}
/** 카메라 앞을 스치는 흐린 언덕: 왼쪽 아래와 오른쪽 아래 */
export function fore(ctx, name, cam, { left = -240, right = 1700, y = 760, a = 0.92 } = {}) {
  layer(ctx, { ...cam, y: 540 + (cam.y - 540) * 0.4, z: 1 + ((cam.z ?? 1) - 1) * 0.5 }, 1.45, () => {
    if (left !== null) put(ctx, `fore.${name}`, left, y, a);
    if (right !== null) {
      ctx.translate(right + 700, y + 40);
      ctx.scale(-1, 1);
      put(ctx, `fore.${name}`, 0, 0, a);
    }
  });
}
/** 가장자리를 어둡게 */
export function vignette(ctx, a = 0.5, color = "8,4,34") {
  const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.48, W / 2, H * 0.5, H * 1.08);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(1, `rgba(${color},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
export function confetti(ctx, t, n = 80, a = 1) {
  const cols = ["#ff7ac3", "#ffe14d", "#7ee8ff", "#3ddc84", "#ff8f5a"];
  for (let i = 0; i < n; i++) {
    const age = t - rnd(i) * 1.6;
    if (age < 0) continue;
    const y = ((age * (170 + rnd(i + 90) * 170)) % 1200) - 40;
    ctx.save();
    ctx.translate(rnd(i + 30) * W + Math.sin(age * 3 + i) * 26, y);
    ctx.rotate(age * 4 + i);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * 5 + i)));
    ctx.globalAlpha = a;
    ctx.fillStyle = cols[i % 5];
    const s = 8 + rnd(i + 60) * 7;
    ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
    ctx.restore();
  }
}
