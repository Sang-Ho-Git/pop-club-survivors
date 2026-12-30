/**
 * 보스 등장 순간의 화면 연출. 보스마다 다르다: 솜사탕 거인은 솜사탕이 화면 양옆에서 밀려들었다 물러나고,
 * 보름달은 밤이 내려앉으며 달과 달빛 줄기가 뜨고, 무지개 대왕은 무지개가 펼쳐지며 색종이가 쏟아진다.
 * 1.8초 안에 끝난다. 그동안에도 판은 흘러가므로 바닥 층에 그려 방울·예고·주인공이 늘 위에 보인다. 판정과 시간에는 손대지 않는다. calm이면 움직임 없이 옅은 빛깔만 스친다.
 */
const INK = "#170f3a";
export const INTRO_TIME = 1.8;
/** 띠의 줄과 화면 가장자리 빛의 색 */
export const INTRO_TINT: Record<string, { line: string; edge: readonly string[] }> = {
  wool_giant: { line: "#ff8fd0", edge: ["#ff7ac3", "#ffc0e6"] },
  moon_bubble: { line: "#ffe9a0", edge: ["#8fb4ff", "#fff0b8"] },
  rainbow_king: { line: "#ffd43b", edge: ["#ff5470", "#ffd43b", "#3ddc84", "#42a5ff"] },
};
const rnd = (i: number, s: number): number => {
  const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** 0~1로 부드럽게 */
const ease = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

let now: { kind: string; age: number; calm: boolean } | null = null;
/** 이번 프레임에 보일 연출 (main.ts가 띠의 나이로 정한다) */
export function setBossIntro(kind: string | null, age: number, calm: boolean): void {
  now = kind ? { kind, age, calm } : null;
}

export function drawBossIntro(ctx: CanvasRenderingContext2D, u: number): void {
  if (!now) return;
  const { kind, age, calm } = now;
  if (age < 0 || age >= INTRO_TIME || !INTRO_TINT[kind]) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  // 들어왔다 나가는 정도
  const show = Math.min(1, age / 0.25) * Math.min(1, (INTRO_TIME - age) / 0.5);
  ctx.save();
  if (calm) {
    ctx.globalAlpha = 0.16 * show;
    ctx.fillStyle = INTRO_TINT[kind].edge[0]!;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === "wool_giant") cotton(ctx, w, h, age, u);
  else if (kind === "moon_bubble") moonrise(ctx, w, h, age, u, show);
  else rainbow(ctx, w, h, age, u, show);
  ctx.restore();
}

/** 양옆에서 뭉게뭉게 밀려든 솜사탕이 가운데를 살짝 비우고 멈췄다가 물러난다 */
function cotton(ctx: CanvasRenderingContext2D, w: number, h: number, age: number, u: number): void {
  const come = ease(age / 0.4) * (1 - ease((age - 1.05) / 0.7));
  const reach = Math.min(w * 0.3, 420 * u) * come;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : w;
    for (const [layer, col] of [[0, INK], [1, "#e86bb4"], [2, "#ff9ed2"], [3, "#ffc9e8"]] as const) {
      ctx.fillStyle = col;
      ctx.globalAlpha = layer === 0 ? 0.55 : 0.9;
      ctx.beginPath();
      for (let k = 0; k < 9; k++) {
        const y = (h * (k + 0.5)) / 9 + Math.sin(age * 5 + k) * 8 * u;
        const q = (74 + rnd(k, side + 3) * 52) * u;
        // 뒤 겹일수록 멀리 나온다
        const out = reach * (0.72 + rnd(k, side + 7) * 0.5) - (layer < 1 ? -7 * u : (layer - 1) * 52 * u);
        const x = edge - side * (out - q);
        const r = q + (layer === 0 ? 7 * u : 0);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
}

/** 밤이 내려앉고 띠 뒤로 큰 달이 떠오른다. 달빛 줄기 다섯이 비스듬히 내려온다 */
function moonrise(ctx: CanvasRenderingContext2D, w: number, h: number, age: number, u: number, show: number): void {
  ctx.globalAlpha = 0.5 * show;
  ctx.fillStyle = "#070a30";
  ctx.fillRect(0, 0, w, h);
  const up = ease(age / 0.7);
  const x = w / 2;
  const y = h * 0.3 + (1 - up) * 260 * u;
  const r = 190 * u;
  ctx.globalAlpha = 0.16 * show;
  ctx.fillStyle = "#fff0b8";
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k - 2) * 0.36 + Math.sin(age * 1.4 + k) * 0.04;
    const long = Math.hypot(w, h) * up;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 0.07) * long, y + Math.sin(a - 0.07) * long);
    ctx.lineTo(x + Math.cos(a + 0.07) * long, y + Math.sin(a + 0.07) * long);
    ctx.fill();
  }
  for (const [grow, col, al] of [[46, "#fff0b8", 0.18], [20, "#fff0b8", 0.3], [6, INK, 0.9], [0, "#ffeeb0", 1]] as const) {
    ctx.globalAlpha = al * show;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r + grow * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f2d684";
  for (const [dx, dy, q] of [[-0.45, -0.5, 0.2], [0.5, -0.42, 0.15], [0.62, 0.35, 0.21], [-0.6, 0.38, 0.13]] as const) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, q * r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 띠 뒤로 무지개 부채가 활짝 펴지고 색종이가 쏟아진다 */
function rainbow(ctx: CanvasRenderingContext2D, w: number, h: number, age: number, u: number, show: number): void {
  const x = w / 2;
  const y = h * 0.42;
  const open = ease(age / 0.55);
  const lw = 34 * u;
  ctx.lineCap = "butt";
  ["#ff5470", "#ff9a3c", "#ffd43b", "#3ddc84", "#42a5ff", "#a183ff"].forEach((col, i) => {
    ctx.globalAlpha = 0.72 * show;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw + 1;
    ctx.beginPath();
    ctx.arc(x, y, (430 - i * 34) * u, Math.PI, Math.PI + Math.PI * open);
    ctx.stroke();
  });
  ctx.globalAlpha = 0.8 * show;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6 * u;
  for (const r of [450, 243]) {
    ctx.beginPath();
    ctx.arc(x, y, r * u, Math.PI, Math.PI + Math.PI * open);
    ctx.stroke();
  }
  // 색종이
  const cols = ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff", "#c9b2ff"];
  for (let k = 0; k < 56; k++) {
    const t = age - rnd(k, 2) * 0.6;
    if (t < 0) continue;
    const px = rnd(k, 3) * w + Math.sin(t * 5 + k) * 22 * u;
    const py = -20 * u + t * (520 + rnd(k, 4) * 420) * u;
    if (py > h) continue;
    const a = t * (4 + rnd(k, 5) * 5) + k;
    const s = (7 + rnd(k, 6) * 5) * u;
    ctx.globalAlpha = show;
    ctx.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s * 0.55, Math.cos(a) * s * 0.55, px, py);
    ctx.fillStyle = INK;
    ctx.fillRect(-1.3, -1.5, 2.6, 3);
    ctx.fillStyle = cols[k % 5]!;
    ctx.fillRect(-1, -1, 2, 2);
  }
}
