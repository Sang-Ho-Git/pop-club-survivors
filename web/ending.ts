/**
 * 완주한 순간의 축하 장면: 밤하늘이 밝아 오고, 지금까지 만난 친구들이 주인공 곁으로 모여 폴짝 뛴다.
 * 그림뿐이다. 기록과 코인은 이 장면이 시작되기 전에 이미 저장되어 있다 (main.ts의 finishRun).
 * 장면이 끝난 뒤에는 결과 창 뒤의 배경으로 남는다 (글 없이).
 */
import { PALETTE, drawBubble, drawMenuBackdrop, drawStander } from "./render.ts";

const INK = "#170f3a";
export type EndingKind = "clear" | "hard" | "endless";
export interface Ending {
  kind: EndingKind;
  /** 흐른 시간 (s) */
  t: number;
  /** 장면의 길이 (s) */
  span: number;
  /** 주인공과 곁에 모일 친구들 */
  hero: { id: string; skin: boolean };
  friends: readonly { id: string; skin: boolean }[];
  title: string;
  line: string;
  count: string;
  /** 왕관 내기에서 이겼으면 그 줄 (주인공이 왕관을 쓴다). 아니면 빈 글 */
  bonus: string;
  hint: string;
  /** 결과 창이 떴다: 글을 지우고 배경으로만 남는다 */
  over: boolean;
}

/** 하늘빛: 위·가운데·지평선, 해(달)와 빛살 */
const SKY: Record<EndingKind, readonly [string, string, string, string]> = {
  clear: ["#5f8dff", "#ffa6cf", "#ffe3a0", "#ffe14d"],
  hard: ["#7a2a9c", "#ff5a6a", "#ffb45a", "#ff8f3a"],
  endless: ["#2a1a7c", "#8a5cff", "#7ee8ff", "#d9c6ff"],
};
const CANDY = ["#ff7ac3", "#ffe14d", "#7ee8ff", "#3ddc84", "#ff8f5a"] as const;
const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const ease = (k: number): number => 1 - (1 - clamp(k)) ** 3;
/** 씨앗 하나로 늘 같은 0~1 값 */
const rnd = (n: number): number => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Slot {
  x: number;
  y: number;
  r: number;
}
/** 친구들이 설 자리: 앞줄은 주인공 양옆, 모자라면 뒷줄로 */
function slots(n: number, w: number, h: number, u: number): Slot[] {
  const out: Slot[] = [];
  const foot = h - 58 * u;
  const gap = 90 * u;
  // 끝에 선 친구도 몸이 다 들어오게 (16:10에서 양 끝이 반쯤 잘렸다)
  const each = Math.max(1, Math.floor((w / 2 - 142 * u) / gap) + 1);
  for (let k = 0; k < Math.min(n, each * 2); k++) {
    const side = k % 2 ? 1 : -1;
    out.push({ x: w / 2 + side * (100 * u + (k >> 1) * gap), y: foot - 4 * u, r: 31 * u });
  }
  // 뒷줄도 가운데는 비운다 (주인공 머리에 가린다). 줄마다 반 칸씩 어긋난다
  for (let line = 1; out.length < n; line++) {
    const m = Math.min(each * 2, n - out.length);
    for (let k = 0; k < m; k++) out.push({ x: w / 2 + (k % 2 ? 1 : -1) * ((line % 2 ? 62 : 100) * u + (k >> 1) * gap), y: foot - 4 * u - line * 62 * u, r: (31 - line * 2) * u });
  }
  return out;
}

/** 밤하늘 위로 하늘빛이 번진다 (dawn 0~1) */
function paintSky(ctx: CanvasRenderingContext2D, kind: EndingKind, dawn: number, clock: number): void {
  const [w, h] = [ctx.canvas.width, ctx.canvas.height];
  drawMenuBackdrop(ctx, clock, kind === "endless");
  if (dawn <= 0) return;
  const [top, mid, low] = SKY[kind];
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.86);
  sky.addColorStop(0, top);
  sky.addColorStop(0.5, mid);
  sky.addColorStop(0.86, low);
  sky.addColorStop(1, `${low}00`);
  ctx.globalAlpha = dawn * (kind === "endless" ? 0.42 : 0.66);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.86);
  ctx.globalAlpha = 1;
}
/** 앞마당: 친구들이 설 둥근 언덕 */
function paintHill(ctx: CanvasRenderingContext2D, kind: EndingKind, w: number, h: number, u: number): void {
  ctx.globalAlpha = 1;
  const hill = ctx.createLinearGradient(0, h - 170 * u, 0, h);
  hill.addColorStop(0, kind === "hard" ? "#8a3a9c" : "#6d55d8");
  hill.addColorStop(1, "#2c1f78");
  ctx.fillStyle = hill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(-20 * u, h + 20 * u);
  ctx.lineTo(-20 * u, h - 74 * u);
  ctx.quadraticCurveTo(w / 2, h - 176 * u, w + 20 * u, h - 74 * u);
  ctx.lineTo(w + 20 * u, h + 20 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
interface Still {
  key: string;
  sky: HTMLCanvasElement;
  hill: HTMLCanvasElement;
}
let kept: Still | null = null;
/** 다 밝은 하늘 한 장과 언덕 한 장 (둘 사이에 해와 빛살이 돈다).*/
function scenery(ctx: CanvasRenderingContext2D, kind: EndingKind): Still | null {
  const [w, h] = [ctx.canvas.width, ctx.canvas.height];
  const key = `${kind}:${w}x${h}`;
  if (kept?.key === key) return kept;
  const sheet = (tall: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = tall;
    return [c, c.getContext("2d")];
  };
  const [sky, a] = sheet(h);
  const [hill, b] = sheet(Math.ceil((Math.min(w, h) / 720) * 190));
  if (!a || !b) return null;
  paintSky(a, kind, 1, 0);
  b.lineJoin = b.lineCap = "round";
  paintHill(b, kind, w, hill.height, Math.min(w, h) / 720);
  kept = { key, sky, hill };
  return kept;
}

export function drawEnding(ctx: CanvasRenderingContext2D, e: Ending, clock: number, calm: boolean): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const u = Math.min(w, h) / 720;
  // 처음 보는 장면(4초)을 기준으로 짠 때를 길이에 맞춰 줄인다. 줄이기 설정이면 다 모인 모습에서 시작한다
  const t = calm ? 9 : (e.t * 4) / e.span;
  const sunny = SKY[e.kind][3];
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  // 동이 다 트면 밤하늘·하늘빛·언덕은 더 바뀌지 않는다: 한 번 그려 둔 것을 쓴다 (화면만 한 번짐이 셋이라 1080p에서 끊겼다)
  // 굽는 것은 아직 어두운 첫 프레임에 (밝은 때 구우면 한 번 멈칫한다)
  const baked = scenery(ctx, e.kind);
  const still = t >= 2.1 ? baked : null;
  if (still) ctx.drawImage(still.sky, 0, 0);
  else paintSky(ctx, e.kind, ease((t - 0.5) / 1.6), calm ? 0 : clock);
  // 동이 튼다
  const dawn = ease((t - 0.5) / 1.6);
  if (dawn > 0) {
    // 친구들 뒤로 떠오르는 해와 천천히 도는 빛살
    const [sx, sy, sr] = [w / 2, h * (0.92 - 0.38 * dawn), 112 * u];
    const turn = calm ? 0.1 : clock * 0.12;
    const far = Math.hypot(w, h) * 0.62;
    // 색 하나로 칠한다 (화면만 한 번짐을 하나 더 얹으면 느린 기기에서 끊긴다)
    ctx.globalAlpha = dawn * 0.24;
    ctx.fillStyle = sunny;
    ctx.beginPath();
    for (let q = 0; q < 16; q++) {
      const a = turn + (q / 16) * Math.PI * 2;
      const wide = q % 2 ? 0.05 : 0.09;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a - wide) * far, sy + Math.sin(a - wide) * far);
      ctx.lineTo(sx + Math.cos(a + wide) * far, sy + Math.sin(a + wide) * far);
    }
    ctx.fill();
    ctx.globalAlpha = dawn;
    const disc = ctx.createRadialGradient(sx - sr * 0.3, sy - sr * 0.4, sr * 0.1, sx, sy, sr);
    disc.addColorStop(0, "#fffdf0");
    disc.addColorStop(1, e.kind === "endless" ? "#cdb8ff" : e.kind === "hard" ? "#ff9d5c" : "#ffd95a");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (still) ctx.drawImage(still.hill, 0, h - still.hill.height);
  else paintHill(ctx, e.kind, w, h, u);

  // 친구들: 가까운 쪽 화면 밖에서 두 번 통통 뛰어 들어와, 다 모이면 물결처럼 폴짝 뛴다
  const at = slots(e.friends.length, w, h, u);
  const cheer = (x: number): number => (calm || t < 1.9 ? 0 : Math.max(0, Math.sin(((t - 1.9) * 1.45 - (x / w) * 0.55) * Math.PI * 2)) ** 0.8);
  const step = 1.05 / Math.max(6, at.length);
  for (let i = at.length - 1; i >= 0; i--) {
    const s = at[i]!;
    const f = e.friends[i]!;
    const k = clamp((t - 0.3 - i * step) / 0.6);
    if (k <= 0) continue;
    const side = s.x < w / 2 ? -1 : 1;
    const from = side < 0 ? -60 * u : w + 60 * u;
    const run = k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) : 0;
    drawStander(ctx, f.id, f.skin, s.x + (from - s.x) * (1 - k), s.y, s.r, Math.max(run, cheer(s.x)), k < 1 ? -side : -side * 0.99, 34 * u);
  }
  const up = calm ? 0 : t < 0.45 ? Math.sin(clamp(t / 0.45) * Math.PI) : cheer(w / 2);
  drawStander(ctx, e.hero.id, e.hero.skin, w / 2, h - 40 * u, 50 * u, up, 1, 52 * u);

  if (e.bonus) drawCrown(ctx, w / 2, h - 40 * u - up * 52 * u - 134 * u - (calm ? 0 : (1 - ease((t - 1.5) / 0.35)) * h * 0.7), 0.82 * u, clamp((t - 1.5) / 0.1), calm ? 0 : clock);

  if (!calm) {
    // 색종이: 다 모인 때부터 내린다
    if (t > 1.6)
      for (let i = 0; i < 70; i++) {
        const age = t - 1.6 - rnd(i) * 1.2;
        if (age < 0) continue;
        const fall = (age * (150 + rnd(i + 90) * 130) * u) % (h * 1.1);
        const x = rnd(i + 30) * w + Math.sin(age * 3 + i) * 16 * u;
        const s = (6 + rnd(i + 60) * 5) * u;
        ctx.save();
        ctx.translate(x, fall - 20 * u);
        ctx.rotate(age * 4 + i);
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * 5 + i)));
        ctx.globalAlpha = e.over ? 0.55 : 0.95;
        ctx.fillStyle = CANDY[i % CANDY.length]!;
        ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
        ctx.restore();
      }
    // 하늘에서 방울이 잇달아 팡
    if (!e.over)
      for (let i = 0; i < 7; i++) {
        const age = (t - 1.55 - i * 0.3) / 0.7;
        if (age < 0 || age > 1) continue;
        const x = w * (0.5 + (i % 2 ? 1 : -1) * (0.27 + rnd(i + 5) * 0.17));
        const y = h * (0.14 + rnd(i + 11) * 0.3);
        const color = PALETTE[(["red", "yellow", "blue", "green"] as const)[i % 4]!];
        const R = 92 * u * ease(age);
        ctx.globalAlpha = 1 - age;
        for (const [c, lw] of [[INK, 12], [color, 7]] as const) {
          ctx.strokeStyle = c;
          ctx.lineWidth = lw * u * (1 - age * 0.7);
          ctx.beginPath();
          ctx.arc(x, y, R, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = color;
        for (let q = 0; q < 9; q++) {
          const a = (q / 9) * Math.PI * 2 + i;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * R * 1.3, y + Math.sin(a) * R * 1.3 + 40 * u * age * age, 7 * u * (1 - age * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
  }
  if (!e.over) drawWords(ctx, e, calm ? e.t + 1.2 : t, w, h, u, calm);
  // 앞 화면에서 스며든다
  const veil = 1 - clamp(e.t / 0.3);
  if (veil > 0) {
    ctx.globalAlpha = veil;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/**
 * 이긴 결과 창의 머리 그림: 아침 하늘 아래 주인공을 가운데 두고 친구들이 늘어서서 차례로 폴짝 뛴다.
 * 축하 장면은 몇 초 만에 지나가고 결과 창이 그 위를 덮어, 이긴 창이 쓰러진 창과 같은 상자로만 남았다.
 */
export function drawVictory(ctx: CanvasRenderingContext2D, kind: EndingKind, hero: Ending["hero"], friends: Ending["friends"], clock: number, calm: boolean): void {
  const [w, h] = [ctx.canvas.width, ctx.canvas.height];
  const u = h / 150;
  const [top, mid, low, sunny] = SKY[kind];
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of [[0, top], [0.55, mid], [1, low]] as const) sky.addColorStop(k, c);
  ctx.globalAlpha = 1;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const [sx, sy] = [w / 2, 88 * u];
  const turn = calm ? 0.1 : clock * 0.12;
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = sunny;
  ctx.beginPath();
  for (let q = 0; q < 18; q++) {
    const a = turn + (q / 18) * Math.PI * 2;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a - 0.08) * w, sy + Math.sin(a - 0.08) * w);
    ctx.lineTo(sx + Math.cos(a + 0.08) * w, sy + Math.sin(a + 0.08) * w);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
  const disc = ctx.createRadialGradient(sx, sy, 4 * u, sx, sy, 74 * u);
  disc.addColorStop(0, "#fffdf0");
  disc.addColorStop(0.8, sunny);
  disc.addColorStop(1, `${sunny}00`);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sx, sy, 74 * u, 0, Math.PI * 2);
  ctx.fill();
  // 언덕
  ctx.fillStyle = kind === "hard" ? "#8a3a9c" : "#6d55d8";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(-9 * u, h + 9 * u);
  ctx.lineTo(-9 * u, 116 * u);
  ctx.quadraticCurveTo(w / 2, 96 * u, w + 9 * u, 116 * u);
  ctx.lineTo(w + 9 * u, h + 9 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const hop = (x: number): number => (calm ? 0 : Math.max(0, Math.sin((clock * 0.75 - Math.abs(x / w - 0.5) * 1.1) * Math.PI * 2)) ** 1.4);
  // 한 줄에 다 서면 자리를 넓혀 크게, 모자라면 뒷줄로 (뒷줄 먼저 그린다)
  const gap = Math.min(64 * u, Math.max(46 * u, (w / 2 - 88 * u) / Math.ceil(friends.length / 2 || 1)));
  const each = Math.max(1, Math.floor((w / 2 - 74 * u) / gap));
  const seat = (k: number): [number, number, number] => {
    const line = k < each * 2 ? 0 : 1;
    const n = k - line * each * 2;
    return [w / 2 + (n % 2 ? 1 : -1) * ((line ? 46 : 72) * u + (n >> 1) * gap), (line ? 112 : 132) * u, line ? 16 * u : Math.min(24 * u, gap * 0.4)];
  };
  for (let k = Math.min(friends.length, each * 4) - 1; k >= 0; k--) {
    const [x, y, r] = seat(k);
    drawStander(ctx, friends[k]!.id, friends[k]!.skin, x, y, r, hop(x), x < w / 2 ? 1 : -1, 15 * u);
  }
  drawStander(ctx, hero.id, hero.skin, w / 2, 140 * u, 33 * u, hop(w / 2), 1, 18 * u);
  if (calm) return;
  for (let i = 0; i < Math.min(46, Math.round(w / (22 * u))); i++) {
    const y = ((clock * (26 + rnd(i + 90) * 22) + rnd(i) * 170) % 170) - 10;
    ctx.save();
    ctx.translate(rnd(i + 30) * w + Math.sin(clock * 2 + i) * 7 * u, y * u);
    ctx.rotate(clock * 3 + i);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(clock * 4 + i)));
    ctx.fillStyle = CANDY[i % CANDY.length]!;
    ctx.fillRect(-3.4 * u, -2 * u, 6.8 * u, 4 * u);
    ctx.restore();
  }
}

/**
 * 쓰러진 결과 창의 머리 그림: 밤 언덕에 주저앉은 주인공과, 둘레에서 통통 뛰며 놀리는 방울들.
 * 제목 글은 그림 위 가운데에 얹히므로 가운데는 비우고, 왼쪽에 주인공, 오른쪽에 방울 무리를 둔다.
 */
export function drawFallen(ctx: CanvasRenderingContext2D, hero: Ending["hero"], clock: number, calm: boolean, crowded: boolean, room: number): void {
  const [w, h] = [ctx.canvas.width, ctx.canvas.height];
  /** 하늘의 배율. room은 글이 시작하는 자리(캔버스 픽셀): 좁은 창에서 머리 칸이 높아져도 그림은 그 왼쪽에 */
  let u = h / 120;
  const t = calm ? 0.35 : clock;
  ctx.globalAlpha = 1;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#1d1552");
  sky.addColorStop(1, "#4b3aa6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.round(w / (26 * u)); i++) {
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
    ctx.fillStyle = "#fff6d0";
    ctx.beginPath();
    ctx.arc(rnd(i) * w, rnd(i + 50) * 62 * u, (0.8 + rnd(i + 20)) * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 언덕과 친구들은 바닥에 붙여 그린다. 주인공과 두 방울이 차지하는 폭은 160u다
  u = Math.min(u, room / 160);
  ctx.save();
  ctx.translate(0, h - 120 * u);
  ctx.fillStyle = "#3a2b8c";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(-6 * u, h + 6 * u);
  ctx.lineTo(-6 * u, 94 * u);
  ctx.quadraticCurveTo(w / 2, 82 * u, w + 6 * u, 94 * u);
  ctx.lineTo(w + 6 * u, h + 6 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  /** 놀리는 방울: 통통 뛰고 내려앉을 때 납작해진다 */
  const tease = (x: number, foot: number, r: number, k: number): void => {
    const beat = calm ? 0.9 : (t / (0.62 + (k % 3) * 0.09) + k * 0.31) % 1;
    const up = calm ? 0 : Math.sin(beat * Math.PI) * 15 * u;
    const flat = calm ? 0 : Math.max(0, 1 - up / (4 * u)) * 0.14;
    ctx.fillStyle = "rgba(12,8,40,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, foot, r * 0.9, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    drawBubble(ctx, (["red", "yellow", "blue", "green"] as const)[k % 4]!, x, foot - r * (1 - flat) - up, r, true, 1 + flat, 1 - flat);
  };
  const hx = 80 * u;
  tease(hx - 52 * u, 103 * u, 11 * u, 0);
  tease(hx + 56 * u, 102 * u, 12 * u, 1);
  // 주저앉은 주인공: 눌린 몸으로 천천히 숨을 쉰다
  const sigh = calm ? 0 : Math.sin(t * 2.2) * 0.02;
  ctx.save();
  ctx.translate(hx, 110 * u);
  ctx.transform(1.1 - sigh, 0, -0.1, 0.84 + sigh, 0, 0);
  drawStander(ctx, hero.id, hero.skin, 0, 0, 33 * u, 0, 1, 0, true);
  ctx.restore();
  // 머리 위를 도는 별 셋 (쓰러지는 순간과 같은 표시)
  for (let q = 0; q < 3; q++) {
    const a = (q / 3) * Math.PI * 2 + t * 2.4;
    const [x, y] = [hx + 4 * u + Math.cos(a) * 34 * u, 24 * u + Math.sin(a) * 7 * u];
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const d = (j % 2 ? 2.8 : 6) * u;
      ctx.lineTo(x + Math.cos((j / 10) * Math.PI * 2 - Math.PI / 2) * d, y + Math.sin((j / 10) * Math.PI * 2 - Math.PI / 2) * d);
    }
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.fillStyle = "#ffe14d";
    ctx.fill();
  }
  // 오른쪽에 모여 구경하는 무리 (좁은 창에서는 글과 겹치지 않는 만큼만. 오른쪽에 솜씨 별이 있으면 없다)
  const crowd = !crowded ? 0 : Math.max(0, Math.min(5, Math.floor((w - 430 * u) / (30 * u))));
  for (let k = 0; k < crowd; k++) tease(w - (26 + k * 29) * u, (k % 2 ? 99 : 107) * u, (k % 2 ? 11 : 13) * u, k + 2);
  ctx.restore();
}

/** 하늘에서 내려와 머리에 얹히는 왕관 */
function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, alpha: number, clock: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(-0.1);
  ctx.scale(k, k);
  const gold = ctx.createLinearGradient(0, -36, 0, 30);
  gold.addColorStop(0, "#fff6b0");
  gold.addColorStop(0.45, "#ffd43b");
  gold.addColorStop(1, "#e0820f");
  ctx.fillStyle = gold;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  const body = new Path2D("M-36 28L-42 -22L-18 -4L0 -36L18 -4L42 -22L36 28Q0 38 -36 28Z");
  ctx.stroke(body);
  ctx.fill(body);
  for (const [jx, jy, color] of [[-41, -23, "#ff5470"], [0, -37, "#7ee8ff"], [41, -23, "#ff5470"], [0, 14, "#3ddc84"]] as const) {
    ctx.beginPath();
    ctx.arc(jx, jy, 7, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
  }
  // 반짝
  const s = 9 * (0.6 + 0.4 * Math.sin(clock * 5));
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  for (let q = 0; q < 8; q++) {
    const d = q % 2 ? s * 0.28 : s;
    ctx.lineTo(24 + Math.cos((q / 8) * Math.PI * 2) * d, -2 + Math.sin((q / 8) * Math.PI * 2) * d);
  }
  ctx.fill();
  ctx.restore();
}

/** 글자가 하나씩 튀어나오는 제목과 두 줄 */
function drawWords(ctx: CanvasRenderingContext2D, e: Ending, t: number, w: number, h: number, u: number, calm: boolean): void {
  const room = w - 48 * u;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const face = '"Bagel Fat One", Jua, sans-serif';
  let size = 112 * u;
  ctx.font = `${size}px ${face}`;
  const full = ctx.measureText(e.title).width;
  if (full > room) size *= room / full;
  ctx.font = `${size}px ${face}`;
  const ty = h * 0.2;
  let x = w / 2 - ctx.measureText(e.title).width / 2;
  const letters = [...e.title].map((c, i) => {
    const cw = ctx.measureText(c).width;
    x += cw;
    return { c, x: x - cw / 2, k: calm ? clamp(t - 1.2) * 3 : (t - 1.5 - i * 0.055) / 0.26, color: CANDY[i % CANDY.length]! };
  });
  // 테두리를 모두 먼저: 옆 글자의 테두리가 앞 글자를 덮지 않게
  for (const outline of [true, false])
    for (const [i, l] of letters.entries()) {
      if (l.k <= 0) continue;
      const k = clamp(l.k);
      const pop = calm ? 1 : k < 0.6 ? 0.3 + (k / 0.6) * 0.95 : 1.25 - ((k - 0.6) / 0.4) * 0.25;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(l.x, ty - (calm ? 0 : Math.sin(t * 4 - i * 0.5) * 4 * u));
      ctx.rotate(i % 2 ? 0.05 : -0.05);
      ctx.scale(pop, pop);
      if (outline) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = size * 0.2;
        ctx.strokeText(l.c, 0, size * 0.06);
        ctx.strokeText(l.c, 0, 0);
      } else {
        ctx.fillStyle = l.color;
        ctx.fillText(l.c, 0, 0);
      }
      ctx.restore();
    }
  const say = (text: string, y: number, px: number, color: string, from: number): void => {
    const k = clamp((t - from) / 0.3);
    if (k <= 0) return;
    let s = px * u;
    ctx.font = `${s}px Jua, sans-serif`;
    const wide = ctx.measureText(text).width;
    if (wide > room) ctx.font = `${(s *= room / wide)}px Jua, sans-serif`;
    ctx.globalAlpha = k;
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.32;
    ctx.strokeText(text, w / 2, y);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, y);
  };
  say(e.line, ty + size * 0.5 + 34 * u, 36, "#fff8e7", 2.05);
  say(e.count, ty + size * 0.5 + 78 * u, 26, "#ffe14d", 2.3);
  if (e.bonus) say(e.bonus, ty + size * 0.5 + 114 * u, 26, "#ffcf5a", 2.5);
  say(e.hint, h - 18 * u, 17, "#d9d2ff", 1.4);
}
