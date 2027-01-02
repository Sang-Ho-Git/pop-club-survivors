import { cameraCenter } from "../src/core/camera.ts";
import { RULES } from "../src/core/rules.ts";
import { drawGust, drawPools } from "./gust.ts";
import { drawJelly } from "./jelly.ts";
import { drawBossIntro } from "./boss-intro.ts";
import { backdropScale, flatten, floorBlit, fogRects, type Rect } from "./quality.ts";
import type { Color, Enemy, Game } from "../src/core/types.ts";
import { BLADE_RADIUS } from "../src/weapons/weapons.ts";
import { predictBallPath } from "../src/combat/ball.ts";
import { ART, ready, PLACEHOLDER, skinFilter } from "./art.ts";
import { stepShape } from "./steps.ts";
import { drawSparkle } from "./sparkle-fx.ts";
import { firefly, fireflyCount } from "./fireflies.ts";
import { cherryHeight, drawCommotionFloor } from "./commotion.ts";
import { FULL_STARS, SHINE_STARS } from "../src/progression/mastery.ts";

/**
 * 캔버스 그리기. 시뮬 상태를 읽기만 한다.
 * 화면은 1280×720 월드 단위를 캔버스에 맞춰 늘리고(가로세로 비율 유지), 플레이어를 따라간다.
 * 색약을 위해 색마다 모양 표식을 함께 그린다 (빨강 ●, 파랑 ■, 노랑 ▲, 초록 ◆).
 */

/**
 * 그림 방식: 방울 아케이드 (docs/2026-12-04-방울-아케이드-디자인.md).
 * 남색 밤 무대 위에 사탕색 방울. 모든 몸은 원 + 남색 굵은 외곽선 + 왼쪽 위 윤기 + 눈.
 */
export const PALETTE: Record<Color, string> = {
  red: "#ff5470",
  blue: "#42a5ff",
  yellow: "#ffd43b",
  green: "#3ddc84",
  rainbow: "#ffffff",
  gray: "#9aa3b5",
};

const GRASS_A = "#12163f";
const OUTSIDE = "#080a24";
/** 안개 빛깔: 밤에 낀 푸르스름한 솜안개 */
interface Mist {
  /** 짙은 바탕 */
  base: readonly [number, number, number];
  /** 솜구름 테 */
  puff: readonly [number, number, number];
}
const MIST: Mist = { base: [30, 32, 82], puff: [150, 160, 232] };
/** 안개 스테이지 셋(4·11·14)이 똑같은 푸른 안개라 같은 곳으로 보였다: 솜구름 골짜기는 뽀얀 하늘빛, 젤리 정원은 풀빛, 꽃안개 미로는 꽃빛 */
const MISTS: Record<number, Mist> = {
  4: { base: [30, 48, 92], puff: [142, 176, 222] },
  11: { base: [13, 43, 60], puff: [98, 184, 176] },
  14: { base: [66, 28, 72], puff: [232, 150, 200] },
};
let glowArt: { fr: number; mist: Mist; canvas: HTMLCanvasElement } | null = null;
/** 안개 속 불빛: 가운데는 비고 바깥은 안개색인 정사각 그림. 반지름이 바뀔 때(창 크기)만 다시 굽는다 */
function fogGlow(fr: number, mist: Mist): HTMLCanvasElement {
  if (glowArt?.fr === fr && glowArt.mist === mist) return glowArt.canvas;
  const canvas = document.createElement("canvas");
  const half = Math.ceil(fr);
  canvas.width = canvas.height = half * 2;
  const x = canvas.getContext("2d")!;
  const grad = x.createRadialGradient(half, half, fr * 0.55, half, half, fr);
  grad.addColorStop(0, `rgba(${mist.base},0)`);
  grad.addColorStop(1, `rgba(${mist.base},0.87)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, half * 2, half * 2);
  glowArt = { fr, mist, canvas };
  return canvas;
}
/** 울타리 사탕 벽돌 [벽돌, 밝은 줄, 이음매]: 구간마다 (분홍 / 보랏빛 / 민트 / 끝없는 밤은 금빛) */
const FENCES = [
  ["#ff6fb5", "#ffc2e2", "#a8327c"],
  ["#b48bff", "#e6d6ff", "#6a3cc0"],
  ["#5fe0b4", "#d0ffec", "#1f8a6c"],
  ["#ffc65a", "#fff0c0", "#a8681c"],
] as const;
const INK = "#170f3a";

/** 두 색을 섞는다 (#rrggbb, k=0이면 a, 1이면 b) */
function mix(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number): number => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export interface Fx {
  kind: "ring" | "text" | "line" | "spark" | "star" | "bubble" | "flash" | "gust" | "swap" | "bolt" | "slurp" | "wave" | "rays" | "shard" | "coin" | "clap" | "splat" | "shape" | "rain" | "prize" | "bye" | "fallen" | "burst";
  /** kind "shape"의 모양 (steps.ts의 이름). "prize"는 gold·milk·bomb, "bye"는 캐릭터 이름 */
  shape?: string;
  /** kind "shape": 움직임 줄이기라 날리지 않는다 */
  still?: boolean;
  x: number;
  y: number;
  t: number;
  life: number;
  color: string;
  radius?: number;
  text?: string;
  /** line: 끝점 */
  x2?: number;
  y2?: number;
  /** spark·star·bubble: 속도 */
  vx?: number;
  vy?: number;
  /** gust: 부는 방향과 부채꼴 반각 (rad). radius = 닿는 거리 */
  ang?: number;
  half?: number;
  /** text: 글자 크기 배율 (기본 1) */
  size?: number;
  /** text: 합쳐진 같은 글의 원문과 수 (×N) */
  base?: string;
  times?: number;
  /** text: 큰 연쇄의 무지개 글자 */
  gala?: boolean;
  /** text: 먼저 뜬 글과 겹치지 않게 내린 만큼 (처음 그릴 때 정해 둔다. 월드 단위) */
  shift?: number;
  /** fallen: 쓰러진 보스의 마지막 모습 (부풀다가 터진다) */
  foe?: Enemy;
  /** rain: 구름이 따라다닐 방울 */
  over?: Enemy;
}

/** 화면 모드의 추가 정보 (색 공 조준) */
export interface Aim {
  x: number;
  y: number;
  /** 조준선을 그리는지 (스테이지 1은 늘, 2~3은 처음 25초, 그 뒤로는 없음. 큐는 늘) */
  line: boolean;
  /** 조준선이 보여 주는 쿠션 수 (큐는 3, 나머지는 1) */
  cushions: number;
  /** 지금 공과 같은 색으로 2마리 이상 닿은 무리 (반짝임) */
  ready: Set<number>;
}

export interface View {
  scale: number;
  ox: number;
  oy: number;
  camX: number;
  camY: number;
}

/**
 * 화면 배율: 기본은 1280×720 월드를 캔버스에 맞춘다. 세로 화면(휴대폰)에서는 그러면 너무 작아서,
 * 짧은 변에 월드 620px이 들어오도록 키운다 (보이는 범위는 좁아진다).
 */
/** 월드 1이 화면 몇 픽셀인가 */
function computeScale(cw: number, ch: number): number {
  const vw = RULES.view.w;
  const vh = RULES.view.h;
  // 가로 화면(PC): 세로 620, 가로 1102(16:9 기준)가 늘 다 보이게 한다. 4:3에서 옆이 30% 좁아져 불리했다.
  // 세로 화면은 전처럼 짧은 변에 620을 맞춘다.
  return cw >= ch ? Math.min(ch / 620, cw / 1102) : Math.max(Math.min(cw / vw, ch / vh), Math.min(cw, ch) / 620);
}

export function computeView(g: Game, cw: number, ch: number): View {
  const scale = computeScale(cw, ch);
  // 벽에서 멈추는 식은 시뮬의 판정과 같은 것 (위아래는 HUD 높이만큼 더: 구석에 몰린 보스가 아래 막대에 가려졌다, 12/5)
  const c = cameraCenter(g.player.x, g.player.y, g.arena.w, g.arena.h, cw / scale, ch / scale);
  return { scale, ox: cw / 2, oy: ch / 2, camX: c.x, camY: c.y };
}

function toScreen(v: View, x: number, y: number): [number, number] {
  return [v.ox + (x - v.camX) * v.scale, v.oy + (y - v.camY) * v.scale];
}

function glyph(ctx: CanvasRenderingContext2D, color: Color, x: number, y: number, s: number): void {
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  switch (color) {
    case "red":
      ctx.arc(x, y, s * 0.32, 0, Math.PI * 2);
      break;
    case "blue":
      ctx.rect(x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6);
      break;
    case "yellow":
      ctx.moveTo(x, y - s * 0.38);
      ctx.lineTo(x + s * 0.36, y + s * 0.28);
      ctx.lineTo(x - s * 0.36, y + s * 0.28);
      break;
    case "green":
      ctx.moveTo(x, y - s * 0.4);
      ctx.lineTo(x + s * 0.34, y);
      ctx.lineTo(x, y + s * 0.4);
      ctx.lineTo(x - s * 0.34, y);
      break;
    default:
      return;
  }
  ctx.closePath();
  ctx.fill();
  // 남색 외곽선: 노랑 몸 위에서도 표식이 읽히게
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.stroke();
}

/**
 * 방울 그림을 색·크기마다 한 번 그려 두고 복사해 쓴다 (적 수백 마리에 매 프레임 그라데이션을 만들지 않게).
 * face: 눈이 있는 적 방울 / 없으면 내 색 공 (흰 테, 표식이 가운데) / "plain"은 눈도 표식도 없는 몸 (보스·엘리트: 장식 그림과 표식을 위에 얹는다).
 */
const spriteCache = new Map<string, { canvas: HTMLCanvasElement; r: number }>();

/** 기본 색과 색약 보조 색 (tools/cvd-check.mjs: 가장 헷갈리는 쌍의 구별 정도 11 → 29) */
const PALETTE_DEFAULT = { ...PALETTE };
/**
 * 색약 보조 색. 세 가지 색각 모두에서 다섯 색의 거리(ΔE)가 30 이상이고, 어두운 바닥과의 밝기 차이도 2.2배 이상이다.
 * 전의 짙은 빨강(#e6004c)은 색끼리는 갈렸지만 적색약 눈에 숲·젤리 길 바닥과 1.2~1.9배뿐이라 가라앉았다 (tools/cvd-check.mjs --assist).
 */
const PALETTE_CVD: Partial<Record<Color, string>> = { red: "#ff6a59", green: "#66ffb2" };
/** 색약 보조 색을 켜거나 끈다 (그려 둔 방울 그림은 버린다) */
/** 효과 줄이기 (web/quality.ts): 넓은 반투명 칠·점선·입자를 뺀다. 예고·적·공처럼 판단에 필요한 것은 그대로 */
let lowFx = false;
export function setLowEffects(on: boolean): void {
  lowFx = on;
}

/** 판 시작에 주인공이 내려오는 높이 (화면 전용, 월드 단위). 그림자는 제자리에 남는다 */
let heroLift = 0;
export function setHeroDrop(up: number): void {
  heroLift = up;
}

export function setColorAssist(on: boolean): void {
  Object.assign(PALETTE, PALETTE_DEFAULT, on ? PALETTE_CVD : {});
  spriteCache.clear();
}
function bubbleSprite(color: Color, rPx: number, face: boolean | "plain"): { canvas: HTMLCanvasElement; r: number } | null {
  if (typeof document === "undefined") return null;
  const r = Math.max(3, Math.round(rPx));
  const key = `${color}|${r}|${face}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  if (spriteCache.size > 200) spriteCache.clear();
  const pad = Math.ceil(r * 0.12) + 2;
  const c = document.createElement("canvas");
  c.width = c.height = (r + pad) * 2;
  const x = c.getContext("2d");
  if (!x) return null;
  const m = r + pad;
  if (color !== "rainbow") {
    // 몸: 왼쪽 위가 밝고 가장자리가 짙은 사탕 방울
    const base = PALETTE[color];
    const grad = x.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.08, m, m, r * 1.05);
    grad.addColorStop(0, mix(base, "#ffffff", 0.6));
    grad.addColorStop(0.5, base);
    grad.addColorStop(1, mix(base, INK, 0.32));
    x.fillStyle = grad;
    x.beginPath();
    x.arc(m, m, r, 0, Math.PI * 2);
    x.fill();
  }
  x.lineCap = "round";
  // 아래 오른쪽 반사광
  x.strokeStyle = "rgba(255,255,255,0.3)";
  x.lineWidth = Math.max(1, r * 0.09);
  x.beginPath();
  x.arc(m, m, r * 0.78, 0.3, 1.2);
  x.stroke();
  // 외곽선 (내 공은 흰 테)
  x.strokeStyle = face ? INK : "#ffffff";
  x.lineWidth = Math.max(1.5, r * 0.17);
  x.beginPath();
  x.arc(m, m, r, 0, Math.PI * 2);
  x.stroke();
  // 윤기: 왼쪽 위 초승달 + 점
  x.strokeStyle = "rgba(255,255,255,0.92)";
  x.lineWidth = Math.max(1.4, r * 0.15);
  x.beginPath();
  x.arc(m, m, r * 0.74, Math.PI * 1.08, Math.PI * 1.36);
  x.stroke();
  x.fillStyle = "rgba(255,255,255,0.92)";
  x.beginPath();
  x.arc(m + Math.cos(Math.PI * 1.5) * r * 0.76, m + Math.sin(Math.PI * 1.5) * r * 0.76, Math.max(0.8, r * 0.07), 0, Math.PI * 2);
  x.fill();
  if (face === "plain") {
    // 얼굴은 장식 그림에 있다
  } else if (face && r >= 6) {
    // 눈 둘: 흰자 + 남색 눈동자. 방울이 화면에서 작아(지름 약 30px) 얼굴을 크게 그려야 표정이 보인다
    for (const sgn of [-1, 1]) {
      const ex = m + sgn * r * 0.35;
      const ey = m - r * 0.1;
      x.fillStyle = "#ffffff";
      x.strokeStyle = INK;
      x.lineWidth = Math.max(0.8, r * 0.05);
      x.beginPath();
      x.ellipse(ex, ey, r * 0.24, r * 0.31, 0, 0, Math.PI * 2);
      x.fill();
      x.stroke();
      x.fillStyle = INK;
      x.beginPath();
      x.arc(ex - sgn * r * 0.02, ey + r * 0.07, r * 0.15, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#ffffff";
      x.beginPath();
      x.arc(ex - sgn * r * 0.02 - r * 0.05, ey + r * 0.01, r * 0.055, 0, Math.PI * 2);
      x.fill();
    }
    glyph(x, color, m, m + r * 0.54, r * 0.86);
  } else glyph(x, color, m, m + (face ? r * 0.1 : 0), r);
  const made = { canvas: c, r };
  spriteCache.set(key, made);
  return made;
}

/** 방울 하나를 화면에 그린다 (sx, sy: 가로·세로 늘림. 말랑하게 출렁이는 데 쓴다) */
export function drawBubble(ctx: CanvasRenderingContext2D, color: Color, x: number, y: number, r: number, face: boolean | "plain" = true, sx = 1, sy = 1): boolean {
  const sp = bubbleSprite(color, r, face);
  if (!sp) return false;
  const half = (sp.canvas.width / 2) * (r / sp.r);
  ctx.drawImage(sp.canvas, x - half * sx, y - half * sy, half * 2 * sx, half * 2 * sy);
  return true;
}

/** 연쇄 예감: 연쇄 가능 적이 날아가는 방향 이 거리 안에 같은 색이 있으면 표적을 알린다 */
const CHAIN_LOOK = 120;
const hintBuf: number[] = [];

function drawChainHints(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  for (const e of g.enemies) {
    if (e.dead || e.state !== "launched" || e.chainT <= 0 || e.chainDepth < 1 || e.color === "gray") continue;
    const sp = Math.hypot(e.vx, e.vy);
    if (sp < 120) continue;
    const ux = e.vx / sp;
    const uy = e.vy / sp;
    g.grid.query(e.x, e.y, CHAIN_LOOK + e.radius + 48, hintBuf);
    let best: Enemy | null = null;
    let bestAlong = Infinity;
    for (const j of hintBuf) {
      const o = g.enemies[j];
      if (!o || o === e || o.dead || o.state === "launched" || o.rank !== "normal" || o.color === "gray") continue;
      if (o.color !== e.color && o.color !== "rainbow" && e.color !== "rainbow") continue;
      const dx = o.x - e.x;
      const dy = o.y - e.y;
      const along = dx * ux + dy * uy;
      if (along <= 0 || along > CHAIN_LOOK + o.radius) continue;
      if (Math.abs(dx * uy - dy * ux) > o.radius + e.radius + 10) continue;
      if (along < bestAlong) {
        best = o;
        bestAlong = along;
      }
    }
    if (!best) continue;
    const col = e.color === "rainbow" ? PALETTE[best.color] : PALETTE[e.color];
    const pulse = 0.5 + 0.5 * Math.sin(time * 14);
    const [tx, ty] = toScreen(v, best.x, best.y);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(2, 3 * v.scale);
    ctx.globalAlpha = 0.55 + 0.4 * pulse;
    ctx.setLineDash([6 * v.scale, 5 * v.scale]);
    // 표적 고리: 맞을 같은 색 + 옆에 붙은 같은 색 몇 마리
    ctx.beginPath();
    ctx.arc(tx, ty, (best.radius + 9 + 3 * pulse) * v.scale, 0, Math.PI * 2);
    ctx.stroke();
    let n = 0;
    for (const o of g.enemies) {
      if (n >= 5) break;
      if (o === best || o.dead || o.state === "launched" || o.rank !== "normal" || o.color !== best.color) continue;
      if (Math.hypot(o.x - best.x, o.y - best.y) > best.radius + o.radius + RULES.physics.contactSlack + 2) continue;
      const [ox, oy] = toScreen(v, o.x, o.y);
      ctx.beginPath();
      ctx.arc(ox, oy, (o.radius + 6) * v.scale, 0, Math.PI * 2);
      ctx.stroke();
      n++;
    }
    ctx.setLineDash([]);
    // 화살표: 날아가는 적 앞에서 표적 쪽으로
    const [sx, sy] = toScreen(v, e.x, e.y);
    const ax = sx + ux * (e.radius + 14) * v.scale;
    const ay = sy + uy * (e.radius + 14) * v.scale;
    const hs = 9 * v.scale;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(ax + ux * hs, ay + uy * hs);
    ctx.lineTo(ax - ux * hs * 0.4 - uy * hs * 0.8, ay - uy * hs * 0.4 + ux * hs * 0.8);
    ctx.lineTo(ax - ux * hs * 0.4 + uy * hs * 0.8, ay - uy * hs * 0.4 - ux * hs * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/**
 * 보스·엘리트 장식 그림(web/art/boss-*, elite-*)의 몸 반지름과 몸 가운데(폭에 대한 비율). tools/build-art.mjs의 foeSvg와 맞물린다.
 */
const FOE_ART = { r: 80 / 288, cx: 0.5, cy: 0.56 };
/** 색 표식(동그라미·네모·세모·마름모)을 놓는 높이와 크기 (몸 반지름에 대한 비율). 콧수염 있는 대왕은 더 아래 작게 */
const FOE_MARK: Record<string, [number, number]> = { rainbow_king: [0.62, 0.55] };

/** 방울 밑에 까는 그림자가 닿는 거리 (방울 반지름의 배) */
const LIFT_REACH = 1.9;
let liftCache: HTMLCanvasElement | null = null;
/** 어두운 그림자 + 외곽선 바로 바깥의 가는 밝은 테 (한 번 구워 늘려 쓴다) */
function liftArt(): HTMLCanvasElement {
  if (liftCache) return liftCache;
  const c = document.createElement("canvas");
  const m = 96;
  c.width = c.height = m * 2;
  const x = c.getContext("2d")!;
  const one = m / LIFT_REACH;
  const g = x.createRadialGradient(m, m, one * 0.9, m, m, m);
  g.addColorStop(0, "rgba(10,8,30,0.72)");
  g.addColorStop(0.45, "rgba(10,8,30,0.5)");
  g.addColorStop(1, "rgba(10,8,30,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, m * 2, m * 2);
  x.strokeStyle = "rgba(255,246,226,0.62)";
  x.lineWidth = one * 0.075;
  x.beginPath();
  x.arc(m, m, one * 1.12, 0, Math.PI * 2);
  x.stroke();
  return (liftCache = c);
}

const RAINBOW_TAIL = ["#c07bff", "#3d8bff", "#3ccf7a", "#ffd23f", "#ff5a5f"] as const;
/**
 * 날아가는 방울의 꼬리: 몸 쪽이 굵고 끝이 뾰족하다. ang은 꼬리가 뻗는 쪽, wide는 몸 쪽 굵기.
 * 길이가 다른 세모를 겹쳐 끝으로 스러지게 한다 (번짐을 칠한 그림을 돌려 붙이는 것보다 가볍다. 한꺼번에 예순 개가 난다)
 */
export function drawTail(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, wide: number, color: string): void {
  const [c, q] = [Math.cos(ang), Math.sin(ang)];
  const wedge = (k: number, w: number): void => {
    const h = (wide * w) / 2;
    ctx.beginPath();
    ctx.moveTo(x - q * h, y + c * h);
    ctx.lineTo(x + c * len * k, y + q * len * k);
    ctx.lineTo(x + q * h, y - c * h);
    ctx.fill();
  };
  const a = ctx.globalAlpha;
  if (color === "rainbow") {
    ctx.globalAlpha = a * 0.8;
    RAINBOW_TAIL.forEach((col, i) => {
      ctx.fillStyle = col;
      wedge(1 - i * 0.19, 1 - i * 0.02);
    });
  } else {
    ctx.fillStyle = color;
    ctx.globalAlpha = a * 0.42;
    wedge(1, 1);
    wedge(0.78, 1);
    wedge(0.54, 1);
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = a * 0.28;
    wedge(0.5, 0.45);
  }
  ctx.globalAlpha = a;
}

const bursts = new Map<string, HTMLCanvasElement>();
/** 팡! 터진 자리에 찍히는 만화 별무늬 (스토어 그림의 것과 같은 모양). 남색 테 → 색 → 밝은 색 → 크림색 속 */
function burstArt(color: string): HTMLCanvasElement {
  const hit = bursts.get(color);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const k = c.getContext("2d")!;
  k.translate(128, 128);
  k.lineJoin = "round";
  const star = (q: number, dent: number): void => {
    k.beginPath();
    for (let i = 0; i < 22; i++) {
      const d = q * (i % 2 ? dent : [1, 0.8, 0.93][(i / 2) % 3]!);
      const a = (i / 22) * Math.PI * 2;
      k.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    k.closePath();
  };
  // 둘레로 번지는 빛까지 한 장에: 터질 때마다 번짐을 새로 칠하지 않는다
  const glow = k.createRadialGradient(0, 0, 50, 0, 0, 128);
  glow.addColorStop(0, `${color}c0`);
  glow.addColorStop(1, `${color}00`);
  k.fillStyle = glow;
  k.fillRect(-128, -128, 256, 256);
  const big = 96;
  star(big, 0.6);
  k.strokeStyle = INK;
  k.lineWidth = 13;
  k.stroke();
  for (const [q, dent, col] of [[big, 0.6, color], [72, 0.62, mix(color, "#ffffff", 0.55)], [50, 0.64, "#fffbe6"]] as const) {
    star(q, dent);
    k.fillStyle = col;
    k.fill();
  }
  bursts.set(color, c);
  return c;
}
/** 별무늬들: 방울 위, 대장·주인공 아래. 얼른 부풀었다가 스러진다 */
function drawBursts(ctx: CanvasRenderingContext2D, v: View, fx: readonly Fx[]): void {
  if (lowFx) return;
  for (const f of fx) {
    if (f.kind !== "burst" || f.t < 0) continue;
    const k = Math.min(1, f.t / f.life);
    stampBurst(ctx, f.color, ...toScreen(v, f.x, f.y), (f.radius ?? 50) * v.scale, k, f.ang ?? 0, f.still);
  }
}
/** 별무늬 하나. k는 0(막 터짐)~1(다 스러짐) */
export function stampBurst(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, radius: number, k: number, ang: number, still = false): void {
  const q = radius * (128 / 96) * (still ? 1 : 0.62 + 0.46 * (1 - (1 - Math.min(1, k * 2.2)) ** 3));
  ctx.save();
  ctx.globalAlpha = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(burstArt(color), -q, -q, q * 2, q * 2);
  ctx.restore();
}

/** 제자리에는 그리지 않을 방울 (마지막에 닿은 방울은 튕겨 나온 자리에 따로 그린다) */
let hiddenEnemy: Enemy | null = null;
export const hideEnemy = (e: Enemy | null): void => void (hiddenEnemy = e);

function drawEnemy(ctx: CanvasRenderingContext2D, v: View, e: Enemy, time: number): void {
  if (e === hiddenEnemy) return;
  const [x, y] = toScreen(v, e.x, e.y);
  const r = e.radius * v.scale;
  if (e.state === "launched") {
    // 발사 잔상. 연쇄 가능(팝 충격파로 날아가 인정 시간이 남음): 자기 색의 길고 밝은 꼬리 + 빛, 남은 시간만큼 옅어진다.
    // 연쇄 불가(휘슬·무기로 날림): 회색/흰 꼬리. 그 밖(내 공 등)은 예전 모양 그대로.
    const live = e.chainT > 0 && e.chainDepth >= 1;
    const muted = !live && (e.cause === "whistle" || (e.cause !== null && e.cause !== "ball" && !e.cause.startsWith("chain")));
    const left = live ? Math.min(1, e.chainT / RULES.chain.window) : 0;
    // 꼬리는 몸에서 굵고 끝으로 스러진다 (굵기가 고른 막대가 화면을 덮어, 터지는 순간보다 막대가 먼저 보였다)
    const speed = Math.hypot(e.vx, e.vy);
    const back = Math.atan2(-e.vy, -e.vx);
    if (live) {
      ctx.globalAlpha = 0.3 + 0.65 * left;
      drawTail(ctx, x, y, back, speed * 0.135 * v.scale, r * 1.9, e.color === "rainbow" ? "rainbow" : PALETTE[e.color]);
      // 빛: 몸 둘레의 밝은 고리
      ctx.strokeStyle = e.color === "rainbow" ? "#ffffff" : PALETTE[e.color];
      ctx.lineWidth = Math.max(2, 3 * v.scale);
      ctx.globalAlpha = 0.2 + 0.7 * left;
      ctx.beginPath();
      ctx.arc(x, y, r * (1.35 + 0.15 * Math.sin(time * 18)), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = muted ? 0.42 : 0.5;
      drawTail(ctx, x, y, back, speed * 0.08 * v.scale, r * (muted ? 1.2 : 1.6), muted || e.color === "rainbow" ? "#e6ebf2" : PALETTE[e.color]);
    }
    ctx.globalAlpha = 1;
  }
  if (e.color === "rainbow") {
    const grad = ctx.createConicGradient(time * 2, x, y);
    for (const [i, c] of ["#ff5a5f", "#ffd23f", "#3ccf7a", "#3d8bff", "#ff5a5f"].entries()) grad.addColorStop(i / 4, c);
    ctx.fillStyle = grad;
  } else ctx.fillStyle = PALETTE[e.color];
  if (e.color === "rainbow") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 방울 몸: 말랑하게 출렁인다 (날아가는 중에는 그대로)
  const wob = e.state === "launched" ? 0 : 0.05 * Math.sin(time * 5 + e.id * 1.7);
  const art = ART.foes[e.kind];
  const dressed = ready(art);
  const drawn = drawBubble(ctx, e.color, x, y, r, dressed ? "plain" : true, 1 + wob, 1 - wob);
  if (!drawn) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dressed) {
    // 보스·엘리트: 금테 → 색 표식 → 장식 그림 순서 (왕관·솜사탕이 금테 위로 올라온다). 체력 막대와 보호막은 아래에서 그린다
    drawRankRing(ctx, v, e, x, y, r);
    const [my, ms] = FOE_MARK[e.kind] ?? [0.48, 0.72];
    glyph(ctx, e.color, x, y + r * my, r * ms);
    const w = r / FOE_ART.r;
    ctx.drawImage(art, x - w * FOE_ART.cx * (1 + wob), y - w * FOE_ART.cy * (1 - wob), w * (1 + wob), w * (1 - wob));
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, 2 * v.scale);
  if ((e.slowT ?? 0) > 0) {
    // 회오리 둔화: 하늘색 서리 테
    ctx.strokeStyle = "rgba(170,225,255,0.85)";
    ctx.lineWidth = Math.max(1.5, 3 * v.scale);
    ctx.setLineDash([4 * v.scale, 3 * v.scale]);
    ctx.beginPath();
    ctx.arc(x, y, r + 4 * v.scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (e.trait === "spiky") {
    // 가시: 무기로 밀리지 않는다는 표시
    // 상아색 가시에 남색 테 (어두운 바닥에서도 보이게)
    ctx.fillStyle = "#efe8ff";
    ctx.lineJoin = "round";
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a - 0.2) * r, y + Math.sin(a - 0.2) * r);
      ctx.lineTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35);
      ctx.lineTo(x + Math.cos(a + 0.2) * r, y + Math.sin(a + 0.2) * r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (e.trait === "runner") {
    // 겁쟁이 방울: 양옆에서 파닥이는 작은 날개 (도망간다는 표시)
    ctx.fillStyle = "#ffffff";
    const flap = Math.sin(time * 18 + e.id) * 0.35;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + s * r * 1.08, y - r * 0.35, r * 0.42, r * 0.22, s * (-0.5 + flap), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  drawTrait(ctx, v, e, x, y, r, time);
  // 월식: 달 그림자 테 (그동안 피해를 받지 않는다)
  if ((e.boss?.eclipse ?? 0) > 0) {
    ctx.fillStyle = "rgba(10,8,40,0.45)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffe9a6";
    ctx.lineWidth = Math.max(2, 5 * v.scale);
    ctx.setLineDash([10 * v.scale, 8 * v.scale]);
    ctx.beginPath();
    ctx.arc(x, y, r + 14 * v.scale, time * 1.5, time * 1.5 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (e.wetT > 0) {
    ctx.strokeStyle = "rgba(255,143,216,0.8)";
    ctx.setLineDash([3 * v.scale, 3 * v.scale]);
    ctx.beginPath();
    ctx.arc(x, y, r + 4 * v.scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (!drawn) glyph(ctx, e.color, x, y + r * 0.1, r);
  if ((e.frozenT ?? 0) > 0) {
    // 언 방울: 얼음 껍질 그림 (가운데가 비쳐 방울 색과 표식이 보인다). 녹기 직전 0.4초는 깜빡인다
    ctx.globalAlpha = (e.frozenT as number) < 0.4 && Math.floor(time * 12) % 2 ? 0.35 : 1;
    sprite(ctx, ART.ice, x, y, r * 3.3);
    ctx.globalAlpha = 1;
  }
  if (e.state === "stunned" && !((e.frozenT ?? 0) > 0)) {
    for (let k = 0; k < 3; k++) {
      const a = time * 5 + (k * Math.PI * 2) / 3;
      dizzyStar(ctx, x + Math.cos(a) * r * 0.9, y - r * 1.1 + Math.sin(a) * r * 0.25, 4.6 * v.scale);
    }
  }
  if (e.rank !== "normal") {
    // 엘리트·보스: 금테와 체력 막대
    if (!dressed) drawRankRing(ctx, v, e, x, y, r);
    // 장식(왕관·모자·솜사탕)이 머리 위로 올라온 만큼 약점 표식과 체력 막대를 올린다
    const lift = !dressed ? 0 : (e.rank === "boss" ? 20 : 7) * v.scale;
    const b = e.boss;
    if (b && b.shield > 0) {
      // 보호막: 무지개 띠 + 남은 쿠션 수만큼 점
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9 * v.scale;
      ctx.beginPath();
      ctx.arc(x, y, r + 12 * v.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineCap = "butt";
      ctx.lineWidth = 5.5 * v.scale;
      const cols = ["#ff5a5f", "#ffd23f", "#3ccf7a", "#3d8bff"];
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = cols[k]!;
        ctx.beginPath();
        const a0 = time * 2 + (k * Math.PI) / 2;
        ctx.arc(x, y, r + 12 * v.scale, a0, a0 + Math.PI / 2);
        ctx.stroke();
      }
      // 남은 겹: 마름모 보석 (방울과 헷갈리지 않게 각지게)
      ctx.strokeStyle = INK;
      ctx.lineJoin = "round";
      for (let k = 0; k < b.shield; k++) {
        const gx = x + (k - (b.shield - 1) / 2) * 17 * v.scale;
        const gy = y + r + 21 * v.scale;
        const q = 7 * v.scale;
        ctx.beginPath();
        for (const [dx, dy] of [[0, -q], [q * 0.85, 0], [0, q], [-q * 0.85, 0]] as const) ctx.lineTo(gx + dx, gy + dy);
        ctx.closePath();
        ctx.lineWidth = 4 * v.scale;
        ctx.stroke();
        ctx.fillStyle = "#bff3ff";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        for (const [dx, dy] of [[0, -q], [q * 0.3, 0], [-q * 0.85, 0]] as const) ctx.lineTo(gx + dx, gy + dy);
        ctx.fill();
      }
    }
    if (b && b.groggy > 0) {
      // 그로기: 머리 위로 도는 별 다섯 + 노란 테
      ctx.strokeStyle = `rgba(255,236,120,${0.6 + 0.4 * Math.sin(time * 14)})`;
      ctx.lineWidth = 4 * v.scale;
      ctx.beginPath();
      ctx.arc(x, y, r + 8 * v.scale, 0, Math.PI * 2);
      ctx.stroke();
      // 화면 위쪽에 붙어 있으면 (울타리에 박힌 경우) 별을 몸 아래에 그린다 (HUD와 겹치지 않게)
      const sy = y - r < 70 * v.scale ? y + r + 10 * v.scale : y - r - 6 * v.scale;
      for (let k = 0; k < 5; k++) {
        const a = time * 4 + (k * Math.PI * 2) / 5;
        dizzyStar(ctx, x + Math.cos(a) * r * 0.9, sy + Math.sin(a) * r * 0.25, 8 * v.scale);
      }
    } else if (b && b.weak) {
      // 약점 색: 머리 위 공 표식 (그 색 공을 맞히면 큰 피해). 깜빡이는 테로 눈에 띄게
      const wy = y - r - (e.rank === "elite" ? 31 : 22) * v.scale - lift;
      const wr = Math.max(7, (e.rank === "boss" ? 13 : 10) * v.scale);
      // 아래를 가리키는 꼬리 → 흰 후광 → 공 (손에 든 공과 같은 그림이라 '이 공을 던지라'로 읽힌다)
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x - wr * 0.62, wy + wr * 0.8);
      ctx.lineTo(x + wr * 0.62, wy + wr * 0.8);
      ctx.lineTo(x, wy + wr * 1.75);
      ctx.closePath();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 3.5 * v.scale);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      const beat = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 4 * v.scale);
      ctx.beginPath();
      ctx.arc(x, wy, wr * 1.14, 0, Math.PI * 2);
      ctx.stroke();
      if (!drawBubble(ctx, b.weak, x, wy, wr, false)) glyph(ctx, b.weak, x, wy, wr);
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - beat)})`;
      ctx.lineWidth = Math.max(1.5, 2 * v.scale);
      ctx.beginPath();
      ctx.arc(x, wy, wr * (1.25 + 0.4 * beat), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (e.rank === "elite") {
      // 체력 막대: 화면 아래 막대와 같은 남색 테의 알약
      const w = r * 2.1;
      const h = Math.max(6, 10 * v.scale);
      const hx = x - w / 2;
      const hy = y - r - 17 * v.scale - lift;
      const o = Math.max(1.5, 2.5 * v.scale);
      const pill = (px: number, py: number, pw: number, ph: number): void => {
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, ph / 2);
        ctx.fill();
      };
      ctx.fillStyle = INK;
      pill(hx - o, hy - o, w + o * 2, h + o * 2);
      ctx.fillStyle = "#4a3f7c";
      pill(hx, hy, w, h);
      const left = Math.max(0, Math.min(1, e.hp / e.maxHp));
      if (left > 0) {
        const fw = Math.max(h, w * left);
        ctx.fillStyle = left < 0.3 ? "#ff7a5c" : "#ffce4a";
        pill(hx, hy, fw, h);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        pill(hx + h * 0.35, hy + h * 0.16, Math.max(0, fw - h * 0.7), h * 0.28);
      }
    }
  }
}

/** 도감에서 보여 줄 색 (종류가 섞여 보이게 고른다) */
const DEX_COLOR: Record<string, Color> = { gray: "gray", stone: "blue", twin: "yellow", baby: "yellow", umbrella: "blue", drum: "red", squirt: "green", spiky: "red", runner: "yellow", chief_jelly: "blue", armored: "green", chameleon: "green", wool_giant: "red", rainbow_king: "yellow", moon_bubble: "blue" };
/** 도감용 방울 한 마리: 판 안과 같은 그리기 함수로 그린다 (그림이 덜 읽혔으면 읽힌 뒤 다시 그린다) */
export function enemyPortrait(kind: string, rank: Enemy["rank"], trait: Enemy["trait"], size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  // 보름달은 초승달 테와 별이 옆으로 넓어 조금 작게 (아래가 잘렸다)
  const radius = size * (kind === "moon_bubble" ? 0.265 : rank !== "normal" ? 0.32 : kind === "baby" ? 0.29 : trait === "spiky" ? 0.32 : trait === "drum" || trait === "gift" ? 0.23 : trait ? 0.29 : 0.38);
  // 엘리트도 보스로 그린다 (체력 막대 없이)
  const e = { id: 0, kind, rank: rank === "normal" ? rank : "boss", trait, color: DEX_COLOR[kind] ?? "red", x: 0, y: 0, vx: 1, vy: 0, radius, state: "walk", chainT: 0, chainDepth: 0, cause: null, wetT: 0, hp: 1, maxHp: 1, broken: true, dead: false } as unknown as Enemy;
  const off = trait === "sniper" ? -0.12 : 0;
  const v = { scale: 1, ox: size * (0.5 + off), camX: 0, camY: 0, oy: size * (kind === "moon_bubble" ? 0.54 : rank !== "normal" || trait === "split" || trait === "guard" ? 0.62 : trait === "drum" || trait === "gift" ? 0.53 : 0.52) };
  const draw = (): void => {
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    drawEnemy(ctx, v, trait === "guard" ? ({ ...e, trait: null }) : e, 0);
    // 우산은 덮는 범위 없이 우산만
    if (trait === "guard") sprite(ctx, ART.charms.umbrella ?? null, v.ox, v.oy, radius / CHARM_ART.r, CHARM_ART.cx, CHARM_ART.cy);
  };
  draw();
  for (const img of [ART.foes[kind], ART.charms[kind], ART.charms[trait ?? ""]]) if (img && !img.complete) void img.decode().then(draw, () => {});
  return c;
}

export type Thing = "stream" | "bumper" | "fog" | "block" | "wind" | "bomb" | "cherry" | "chest";
/** 도감용: 판에서 만나는 장치와 줍는 것. 새 그림 없이 판 안의 그림과 색으로 그린다 */
export function thingPortrait(id: Thing, size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const m = size / 2;
  const art = { bumper: ART.bumper, block: ART.block, bomb: ART.bomb, cherry: ART.cherry, chest: ART.chest }[id as string];
  const draw = (): void => {
    if (!x) return;
    x.clearRect(0, 0, size, size);
    x.lineCap = x.lineJoin = "round";
    if (art) return void sprite(x, art, m, m, size * (id === "block" ? 0.96 : 0.88));
    if (id === "stream") {
      // 젤리 길 두 줄 두 칸
      x.fillStyle = "#4b2391";
      x.strokeStyle = INK;
      x.lineWidth = size * 0.05;
      x.beginPath();
      x.roundRect(size * 0.05, size * 0.14, size * 0.9, size * 0.72, size * 0.14);
      x.fill();
      x.stroke();
      for (const [cx, cy] of [[0.28, 0.33], [0.72, 0.33], [0.28, 0.67], [0.72, 0.67]] as const) {
        x.fillStyle = "#7a46cf";
        x.beginPath();
        x.roundRect(size * (cx - 0.18), size * (cy - 0.14), size * 0.36, size * 0.28, size * 0.08);
        x.fill();
        x.strokeStyle = "rgba(236,214,255,0.75)";
        x.lineWidth = size * 0.028;
        x.beginPath();
        x.arc(size * (cx - 0.08), size * (cy - 0.04), size * 0.05, Math.PI, Math.PI * 1.5);
        x.stroke();
      }
    } else if (id === "fog") {
      // 불빛 하나와 둘러싼 솜안개
      x.fillStyle = `rgb(${MIST.base})`;
      x.beginPath();
      x.arc(m, m, size * 0.46, 0, Math.PI * 2);
      x.fill();
      const g = x.createRadialGradient(m, m, 0, m, m, size * 0.3);
      g.addColorStop(0, "#fff3c4");
      g.addColorStop(1, "rgba(255,243,196,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, size, size);
      for (let q = 0; q < 9; q++) {
        const a = (q / 9) * Math.PI * 2;
        x.fillStyle = q % 2 ? "#8b95d8" : "#a9b2ea";
        x.beginPath();
        x.arc(m + Math.cos(a) * size * 0.36, m + Math.sin(a) * size * 0.36, size * 0.13, 0, Math.PI * 2);
        x.fill();
      }
    } else {
      // 돌풍: 끝이 말린 바람 세 가닥
      for (const [col, lw] of [[INK, 0.13], ["#bfeaff", 0.065]] as const) {
        x.strokeStyle = col;
        x.lineWidth = size * lw;
        for (const [y, len, q] of [[0.34, 0.6, 0.1], [0.55, 0.72, 0.12], [0.76, 0.42, 0.08]] as const) {
          x.beginPath();
          x.moveTo(size * 0.1, size * y);
          x.lineTo(size * len, size * y);
          x.arc(size * len, size * (y - q), size * q, Math.PI / 2, -Math.PI * 0.85, true);
          x.stroke();
        }
      }
    }
  };
  draw();
  if (art && !art.complete) void art.decode().then(draw, () => {});
  return c;
}

/** 쓰러진 보스: 떨면서 부풀고 몸 안에서 빛이 새어 나온다. 끝나는 순간 main.ts가 터뜨린다 */
function drawFallen(ctx: CanvasRenderingContext2D, v: View, foe: Enemy, k: number, t: number, time: number): void {
  const amp = (2 + 9 * k) * (k < 0.92 ? 1 : 0);
  const e = { ...foe, x: foe.x + Math.sin(t * 74) * amp, y: foe.y + Math.cos(t * 61) * amp * 0.5, radius: foe.radius * (1 + 0.26 * k * k + 0.05 * Math.sin(t * 40) * k) };
  drawEnemy(ctx, v, e, time);
  const [x, y] = toScreen(v, e.x, e.y);
  const r = e.radius * v.scale;
  ctx.save();
  ctx.fillStyle = "#fff6c8";
  for (let q = 0; q < 7; q++) {
    // 틈새로 하나씩 새는 빛줄기
    const on = Math.min(1, Math.max(0, k * 8 - q));
    if (on <= 0) continue;
    const a = q * 2.4 + 0.4 + t * 0.5;
    const len = r * (0.9 + 1.3 * on);
    ctx.globalAlpha = 0.75 * on;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 0.09) * len, y + Math.sin(a - 0.09) * len);
    ctx.lineTo(x + Math.cos(a + 0.09) * len, y + Math.sin(a + 0.09) * len);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * (0.7 + 0.8 * k));
  glow.addColorStop(0, `rgba(255,252,232,${(0.95 * k * k).toFixed(3)})`);
  glow.addColorStop(0.6, `rgba(255,240,170,${(0.7 * k * k).toFixed(3)})`);
  glow.addColorStop(1, "rgba(255,226,120,0)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * (0.7 + 0.8 * k), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 위험 제단: 바닥의 붉은 원, 서 있는 만큼 차오르는 테, 남은 시간 */
function drawAltar(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const c = g.incident;
  if (!c || c.kind !== "altar" || c.state !== "open") return;
  const [x, y] = toScreen(v, c.x, c.y);
  const r = RULES.incidents.altar.radius * v.scale;
  ctx.save();
  sprite(ctx, ART.altar, x, y, r * 1.96);
  // 초의 불꽃 다섯
  for (let k = 0; k < 5; k++) {
    const a = ((k * 72 - 90) * Math.PI) / 180;
    const fx = x + Math.cos(a) * r * 0.727;
    const fy = y + Math.sin(a) * r * 0.727;
    const h = r * (0.2 + 0.035 * Math.sin(time * 11 + k * 2));
    for (const [s, col] of [[1, "#ff7a2c"], [0.55, "#fff0a0"]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx, fy - h * s * 1.25);
      ctx.quadraticCurveTo(fx + h * s * 0.75, fy, fx, fy + h * s * 0.3);
      ctx.quadraticCurveTo(fx - h * s * 0.75, fy, fx, fy - h * s * 1.25);
      ctx.fill();
    }
  }
  ctx.fillStyle = `rgba(255,90,140,${0.1 + 0.06 * Math.sin(time * 5)})`;
  ctx.strokeStyle = "#ff7ac3";
  ctx.lineWidth = Math.max(2, 3 * v.scale);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.setLineDash([8 * v.scale, 6 * v.scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (c.hold > 0) {
    ctx.strokeStyle = "#ffe14d";
    ctx.lineWidth = Math.max(3, 7 * v.scale);
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * c.hold) / RULES.incidents.altar.holdSeconds);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff8e7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(30 * v.scale)}px "Bagel Fat One", Jua, sans-serif`;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7 * v.scale;
  ctx.strokeText(`! ${Math.ceil(c.left)}`, x, y);
  ctx.fillText(`! ${Math.ceil(c.left)}`, x, y);
  ctx.restore();
}

/** 장식 그림(web/art/charm-*)의 몸 반지름과 몸 가운데 (폭·높이에 대한 비율). tools/build-art.mjs의 charmSvg와 맞물린다 */
const CHARM_ART = { r: 48 / 160, cx: 80 / 160, cy: 102 / 160 };
const GUN_ART = { r: 98 / 160, cx: -34 / 160, cy: 60 / 132 };
/** 새 방울의 장식: 돌(바위 투구), 쌍둥이(꿰맨 자국과 구슬 둘), 아기(주름 모자), 우산(우산과 덮는 범위), 물총(물총과 조준선) */
function drawTrait(ctx: CanvasRenderingContext2D, v: View, e: Enemy, x: number, y: number, r: number, time: number): void {
  const charm = (name: string, dy = 0): void => sprite(ctx, ART.charms[name] ?? null, x, y + dy, r / CHARM_ART.r, CHARM_ART.cx, CHARM_ART.cy);
  if (e.trait === "heavy") charm("stone");
  else if (e.trait === "split") charm("twin", Math.sin(time * 6 + e.id) * r * 0.05);
  else if (e.kind === "baby") charm("baby");
  else if (e.trait === "guard") {
    if (!e.broken) {
      // 덮는 범위
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.fillStyle = "rgba(210,235,255,0.09)";
      ctx.lineWidth = Math.max(1, 2 * v.scale);
      ctx.setLineDash([7 * v.scale, 6 * v.scale]);
      ctx.beginPath();
      ctx.arc(x, y, RULES.traits.guardRadius * v.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    charm(e.broken ? "umbrella-broken" : "umbrella");
  } else if (e.trait === "drum") {
    drawDrum(ctx, v, e, x, y, r, time);
  } else if (e.trait === "gift") {
    drawGift(ctx, v, e, x, y, r, time);
  } else if (e.trait === "sniper") {
    const aiming = (e.aimT ?? 0) > 0;
    const a = aiming ? e.aimAng! : Math.atan2(e.vy, e.vx);
    if (aiming) {
      // 조준선: 탄이 지나갈 길 (깜빡이며 진해진다)
      const len = RULES.traits.shotSpeed * RULES.traits.shotLife * v.scale;
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.4 * (1 - e.aimT! / RULES.traits.sniperAim)})`;
      ctx.lineWidth = Math.max(2, 3 * v.scale);
      ctx.setLineDash([10 * v.scale, 8 * v.scale]);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 1.9, y + Math.sin(a) * r * 1.9);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // 물총: 겨누는 쪽으로 돌린다 (왼쪽을 볼 때는 위아래를 뒤집어 물통이 위에 오게). 겨눌 때 앞으로 내민다
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(1, Math.cos(a) < 0 ? -1 : 1);
    sprite(ctx, ART.charms.squirt ?? null, aiming ? r * 0.18 : 0, r * 0.05, r / GUN_ART.r, GUN_ART.cx, GUN_ART.cy);
    ctx.restore();
  }
}

/** 선물 방울: 리본 상자에서 쏙 나온 모습. 금빛 후광이 숨 쉬고, 도망칠 때는 땀을 흘리며 뒤로 먼지를 남긴다 */
const GIFT_ART = { r: 48 / 160, cx: 80 / 160, cy: 108 / 208 };
function drawGift(ctx: CanvasRenderingContext2D, v: View, e: Enemy, x: number, y: number, r: number, time: number): void {
  const u = v.scale;
  const run = Math.hypot(e.vx, e.vy);
  const flee = !lowFx && e.state === "walk" && run > 1 && giftScared;
  // 뒤로 남는 먼지 방울 셋
  if (flee)
    for (let q = 0; q < 3; q++) {
      const k = (time * 2.6 + q / 3) % 1;
      const back = r * (1.3 + k * 1.7);
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.fillStyle = "#efe6ff";
      ctx.beginPath();
      ctx.arc(x - (e.vx / run) * back, y - (e.vy / run) * back + r * (0.9 - k * 0.5), r * (0.2 + 0.26 * k), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  // 상자가 폴짝거린다 (도망칠 때 빠르게)
  const hop = lowFx ? 0 : Math.abs(Math.sin(time * (flee ? 11 : 4)));
  sprite(ctx, ART.charms.gift ?? null, x, y - hop * r * 0.07, r / GIFT_ART.r, GIFT_ART.cx, GIFT_ART.cy);
  if (flee) {
    // 땀방울: 달아나는 반대쪽 머리 위로 튄다
    const s = e.vx > 0 ? -1 : 1;
    for (let q = 0; q < 2; q++) {
      const k = (time * 2.2 + q * 0.5) % 1;
      const sx = x + s * r * (1.15 + k * 0.7);
      const sy = y - r * (0.7 + q * 0.35 + k * 0.4);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ctx.fillStyle = "#bfeaff";
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, 1.6 * u);
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.42);
      ctx.quadraticCurveTo(sx + r * 0.52, sy + r * 0.3, sx, sy + r * 0.32);
      ctx.quadraticCurveTo(sx - r * 0.52, sy + r * 0.3, sx, sy - r * 0.42);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
/** 선물 방울 표시: 머리 위에서 콩콩 뛰는 금빛 화살표와, 1.4초마다 퍼지는 금빛 고리. 큰 무리 속에서도 자리를 알린다 */
function drawGiftMark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, u: number, time: number): void {
  if (!lowFx) {
    const k = (time / 1.4) % 1;
    if (k < 0.6) {
      const q = k / 0.6;
      ctx.globalAlpha = 0.8 * (1 - q);
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = (6 - 4 * q) * u;
      ctx.beginPath();
      ctx.arc(x, y, r * (1.6 + 3 * q), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  const tip = y - r * 2.35 - (lowFx ? 0 : Math.abs(Math.sin(time * 5)) * r * 0.55);
  const w = r * 0.95;
  ctx.beginPath();
  for (const [dx, dy] of [[0, 0], [w, -w * 0.95], [w * 0.4, -w * 0.95], [w * 0.4, -w * 1.75], [-w * 0.4, -w * 1.75], [-w * 0.4, -w * 0.95], [-w, -w * 0.95]] as const) ctx.lineTo(x + dx, tip + dy);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(3, 7 * u);
  ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.lineJoin = "miter";
}

/** 선물 방울이 주인공을 보고 달아나는 중인가 (그리기 전에 한 번 정한다. core/game.ts의 away와 같은 거리) */
let giftScared = false;
/** 선물 방울의 금빛 후광과 반짝이: 다른 방울 밑에 깔린다 */
function drawGiftGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  const R = r * (2.9 + (lowFx ? 0 : 0.18 * Math.sin(time * 4)));
  const g = ctx.createRadialGradient(x, y, r * 0.8, x, y, R);
  g.addColorStop(0, "rgba(255,221,110,0.55)");
  g.addColorStop(1, "rgba(255,221,110,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.fillStyle = "#fff3a6";
  for (let i = 0; i < 4; i++) {
    const a = (lowFx ? 0.4 : time * 0.9) + (i * Math.PI) / 2;
    const s = r * (0.34 + (lowFx ? 0 : 0.12 * Math.sin(time * 6 + i * 2)));
    starShape(ctx, x + Math.cos(a) * r * 2.15, y + Math.sin(a) * r * 2.15, s, 0);
    ctx.fill();
  }
}

/** 친구 빛깔 (하늘색): 발밑 자리, 테두리, 친구가 던진 공이 모두 이 색이다 */
const PAL_BLUE = "#7ee8ff";
/** 친구가 오가는 데 걸리는 시간 (초) */
const FRIEND_IN = 0.45;
/** 도우러 온 친구: 하늘색 테두리에 조금 작게. 발밑의 하늘색 자리는 남은 시간만큼 테가 줄어든다. 비눗방울을 타고 내려온다 */
function drawFriend(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const c = g.visit;
  if (!c || c.state !== "here") return;
  const [x, y] = toScreen(v, c.x, c.y);
  const u = v.scale;
  const r = g.player.radius * u * 0.86;
  const secs = RULES.visits.friend.secs;
  const age = secs - c.left;
  const drop = lowFx ? 1 : Math.min(1, age / FRIEND_IN);
  const lift = (1 - drop) ** 2 * 150 * u;
  const fy = y + r * 0.98;
  ctx.fillStyle = "rgba(126,232,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(x, fy, r * 1.6, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [col, w] of [[INK, 6], [PAL_BLUE, 3]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w * u;
    ctx.beginPath();
    ctx.ellipse(x, fy, r * 1.6, r * 0.62, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, c.left / secs));
    ctx.stroke();
  }
  groundShadow(ctx, x, fy, r * 0.95 * drop, r * 0.3 * drop);
  drawPal(ctx, c.who, x, y - lift, r, c.x < g.player.x ? 1 : -1, time + 1.3);
  if (drop < 1) drawSoapShield(ctx, x, y - lift, r * 2, time, 9);
}
/** 주인공이 아닌 친구를 그린다: 하늘색 테두리. 주인공의 바라보는 쪽·색 바꾼 옷은 옮지 않게 잠시 끈다 */
function drawPal(ctx: CanvasRenderingContext2D, who: string, x: number, y: number, r: number, face: number, time: number): void {
  const side = heroSide;
  const skin = heroSkin;
  heroSkin = false;
  drawHero(ctx, who, x, y, r, face, 0, time, PAL_BLUE);
  heroSide = side;
  heroSkin = skin;
}
/** 친구 얼굴 한 장 (등장 알림에 쓴다) */
export function friendPortrait(who: string, size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const draw = (): void => {
    const x = c.getContext("2d");
    if (!x) return;
    x.clearRect(0, 0, size, size);
    drawPal(x, who, size / 2, size * 0.56, size * 0.29, 1, 0);
  };
  draw();
  const img = ART.heroes[who];
  if (img && !img.complete) void img.decode().then(draw, () => {});
  return c;
}

/** 둥둥 방울의 박자 (초마다). 북채 그림과 북소리(main.ts)가 같이 쓴다 */
export const DRUM_BEAT_HZ = 1.6;

/**
 * 둥둥 방울: 고적대 모자를 쓰고 앞에 큰북을 멨다. 북채 둘이 번갈아 치고, 칠 때마다 북소리가 범위 끝까지 퍼진다.
 * 범위는 금빛 토막 고리다: 우산(흰 점선)·자석(색 점선)과 갈리고, 북을 칠 때 바깥으로 움찔한다.
 */
const DRUM_ART = { r: 48 / 160, cx: 80 / 160, cy: 114 / 208 };
function drawDrum(ctx: CanvasRenderingContext2D, v: View, e: Enemy, x: number, y: number, r: number, time: number): void {
  const beats = time * DRUM_BEAT_HZ + e.id * 0.37;
  const beat = beats % 1;
  const u = v.scale;
  if (!e.broken) {
    const reach = RULES.traits.drum.radius * u;
    const hit = lowFx ? 0 : Math.max(0, 1 - beat / 0.35);
    ctx.lineCap = "round";
    ctx.fillStyle = "rgba(255,205,80,0.06)";
    ctx.beginPath();
    ctx.arc(x, y, reach, 0, Math.PI * 2);
    ctx.fill();
    // 퍼지는 북소리: 도톰한 고리 둘 (둥, 둥)
    if (!lowFx) {
      ctx.strokeStyle = "#ffd76a";
      for (const lag of [0, 0.16]) {
        const k = beat - lag;
        if (k <= 0) continue;
        ctx.globalAlpha = 0.42 * (1 - k) ** 1.4;
        ctx.lineWidth = (6 - 3 * k) * u;
        ctx.beginPath();
        ctx.arc(x, y, r + (reach - r) * Math.min(1, k * 1.15), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const n = 14;
    const at = reach - 3 * u + hit * 5 * u;
    ctx.beginPath();
    for (let q = 0; q < n; q++) {
      const a = (q / n) * Math.PI * 2 + (lowFx ? 0 : time * 0.15);
      const half = q % 2 ? 0.05 : 0.12;
      ctx.moveTo(x + Math.cos(a - half) * at, y + Math.sin(a - half) * at);
      ctx.arc(x, y, at, a - half, a + half);
    }
    // 회오리·우산의 고리와 섞이는 판에서 가장 진해지지 않게 가늘고 옅게, 칠 때만 밝아진다
    ctx.strokeStyle = "rgba(23,15,58,0.4)";
    ctx.lineWidth = 5.5 * u;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,215,106,${(0.55 + 0.4 * hit).toFixed(2)})`;
    ctx.lineWidth = 2.8 * u;
    ctx.stroke();
  }
  // 모자와 북: 칠 때 살짝 눌린다
  const dip = beat < 0.15 && !lowFx ? r * 0.06 : 0;
  sprite(ctx, ART.charms.drum ?? null, x, y + dip, r / DRUM_ART.r, DRUM_ART.cx, DRUM_ART.cy);
  // 북채: 옆의 하얀 손이 번갈아 내리친다
  const leftHits = Math.floor(beats) % 2 === 0;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    const down = (s < 0) === leftHits ? (beat < 0.15 ? 1 : Math.max(0, 1 - (beat - 0.15) / 0.25)) : Math.max(0, (beat - 0.8) / 0.2);
    const hx = x + s * r * 1.12;
    const hy = y + r * (0.42 - 0.14 * (1 - down));
    const tx = x + s * r * (0.36 + 0.5 * (1 - down));
    const ty = y + r * (0.86 - 1.15 * (1 - down)) + dip;
    for (const [col, lw] of [[INK, 0.3], ["#fff3d6", 0.14]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = r * lw;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, r * 0.11);
    for (const [cx2, cy2, q, col] of [[tx, ty, 0.17, "#ffd43b"], [hx, hy, 0.2, "#ffffff"]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx2, cy2, r * q, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // 떠오르는 음표 (도감 초상은 broken이라 없다)
  if (e.broken || lowFx) return;
  const nx = x + (leftHits ? 1 : -1) * r * 1.55;
  const ny = y - r * (0.5 + beat * 0.9);
  ctx.globalAlpha = 1 - beat * beat;
  for (const [col, lw] of [[INK, 0.3], ["#ffd76a", 0.13]] as const) {
    ctx.strokeStyle = ctx.fillStyle = col;
    ctx.lineWidth = r * lw;
    ctx.beginPath();
    ctx.ellipse(nx, ny, r * (0.18 + lw * 0.35), r * (0.12 + lw * 0.35), -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(nx + r * 0.2, ny);
    ctx.lineTo(nx + r * 0.2, ny - r * 0.65);
    ctx.lineTo(nx + r * 0.48, ny - r * 0.42);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** 거품 방패: 무지개가 어른거리는 비눗방울. 한 번 구워 옮긴다. age는 다시 찬 뒤 초 (톡 부풀며 나온다) */
function drawSoapShield(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number, age: number): void {
  const px = Math.max(32, Math.min(512, Math.ceil((r * 2.3) / 16) * 16));
  const s = stampOf("soap", px, px, (c) => {
    c.translate(px / 2, px / 2);
    c.scale(px / 230, px / 230);
    const body = c.createRadialGradient(0, 0, 50, 0, 0, 98);
    body.addColorStop(0, "rgba(200,236,255,0)");
    body.addColorStop(0.65, "rgba(200,236,255,0.14)");
    body.addColorStop(1, "rgba(214,196,255,0.6)");
    c.fillStyle = body;
    c.beginPath();
    c.arc(0, 0, 98, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(23,15,58,0.8)";
    c.lineWidth = 21;
    c.beginPath();
    c.arc(0, 0, 100, 0, Math.PI * 2);
    c.stroke();
    const rim = c.createConicGradient(0.6, 0, 0);
    for (const [i, col] of ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff", "#c9b2ff", "#ff9ac0"].entries()) rim.addColorStop(i / 5, col);
    c.strokeStyle = rim;
    c.lineWidth = 13;
    c.stroke();
    c.lineCap = "round";
    c.strokeStyle = "rgba(255,255,255,0.95)";
    c.lineWidth = 9;
    c.beginPath();
    c.arc(0, 0, 82, Math.PI * 1.08, Math.PI * 1.36);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 82, Math.PI * 1.44, Math.PI * 1.46);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, 0, 84, Math.PI * 0.12, Math.PI * 0.32);
    c.stroke();
  });
  if (!s) return;
  const k = Math.min(1, Math.max(0, age) / 0.35);
  const pop = lowFx ? 1 : k < 1 ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : 1;
  const wob = lowFx ? 0 : 0.025 * Math.sin(time * 3.4);
  const w = r * 2.3 * pop;
  ctx.drawImage(s, x - (w * (1 + wob)) / 2, y - (w * (1 - wob)) / 2, w * (1 + wob), w * (1 - wob));
}

/** 선물에서 나온 것: 종류마다 색이 다른 햇살 원판 위에 그림이 톡 튀어나와 떠오른다 (골드=금빛 동전, 회복=연두 체리, 폭탄=보라 폭탄 셋) */
function drawPrize(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, f: Fx, u: number): void {
  const grow = lowFx ? 1 : Math.min(1, f.t / 0.22);
  const size = grow * (1 + 0.3 * Math.sin(grow * Math.PI)) * u;
  const cy = y - (lowFx ? 26 : 26 * Math.min(1, f.t / 0.3)) * u;
  const tint = f.shape === "gold" ? "#ffc93c" : f.shape === "milk" ? "#5fdc8c" : "#a183ff";
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - k) * 4);
  ctx.translate(x, cy);
  ctx.scale(size, size);
  ctx.beginPath();
  for (let q = 0; q < 24; q++) {
    const a = (q / 24) * Math.PI * 2 + (lowFx ? 0 : f.t * 0.8);
    const d = q % 2 ? 29 : 38;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();
  if (f.shape === "gold") for (const [dx, dy, w] of [[-9, 5, 26], [10, 6, 26], [0, -7, 30]] as const) sprite(ctx, ART.coin, dx, dy, w);
  else if (f.shape === "milk") sprite(ctx, ART.cherry, 0, 0, 42);
  else for (const [dx, dy] of [[-12, 7], [12, 7], [0, -9]] as const) sprite(ctx, ART.bomb, dx, dy, 27, 0.5, 0.56);
  ctx.restore();
}

/** 소나기 카드: 물드는 방울마다 머리 위에 작은 구름이 떠서 그 색 비를 내린다. k는 0~1 */
function drawRainCloud(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, u: number, color: string): void {
  const cy = y - (40 + 6 * Math.min(1, k * 4)) * u;
  const show = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4);
  ctx.globalAlpha = show;
  ctx.lineCap = "round";
  if (!lowFx) {
    for (let q = 0; q < 3; q++) {
      const fall = (k * 2.6 + q * 0.37) % 1;
      const dx = x + (q - 1) * 10 * u;
      const dy = cy + (8 + 24 * fall) * u;
      for (const [col, lw] of [[INK, 7], [color, 3.8]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * u;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx, dy + 5 * u);
        ctx.stroke();
      }
    }
  }
  const puffs = [[-13, 1, 8.5], [-3, -5, 11], [9, -2, 9.5], [16, 3, 6.5]] as const;
  for (const [grow, col] of [[2.6, INK], [0, "#ffffff"]] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (const [dx, dy, q] of puffs) {
      ctx.moveTo(x + (dx + q + grow) * u, cy + dy * u);
      ctx.arc(x + dx * u, cy + dy * u, (q + grow) * u, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  // 배 쪽은 내리는 색이 비친다
  ctx.globalAlpha = show * 0.55;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(x - 14 * u, cy + 5 * u);
  ctx.quadraticCurveTo(x, cy + 8 * u, x + 15 * u, cy + 5.5 * u);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** 한 번 그려 두고 되풀이해 붙이는 작은 그림 (별·위험 표식·빗금). 픽셀 크기마다 새로 그려 어느 해상도에서도 흐리지 않다 */
const stampCache = new Map<string, HTMLCanvasElement>();
function stampOf(name: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${name}|${w}x${h}`;
  let c = stampCache.get(key);
  if (c) return c;
  if (stampCache.size > 80) stampCache.clear();
  c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  if (!x) return null;
  draw(x);
  stampCache.set(key, c);
  return c;
}
/** 다섯 모 별 (어지러움·그로기·바닥 장식) */
function fiveStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number): void {
  ctx.beginPath();
  for (let q = 0; q < 10; q++) {
    const a = turn - Math.PI / 2 + (q / 10) * Math.PI * 2;
    const d = q % 2 ? r * 0.52 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}
/** 도는 별 하나: 금빛 별에 남색 테와 윤기 */
function dizzyStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const s = Math.max(8, Math.round(r * 2.8));
  sprite(ctx, stampOf("dizzy", s, s, (c) => {
    const m = s / 2;
    const k = s / 2.8;
    c.lineJoin = "round";
    fiveStar(c, m, m, k, 0);
    c.strokeStyle = INK;
    c.lineWidth = k * 0.5;
    c.stroke();
    const g = c.createLinearGradient(0, m - k, 0, m + k);
    g.addColorStop(0, "#fffbd0");
    g.addColorStop(0.55, "#ffdf4a");
    g.addColorStop(1, "#ffb02e");
    c.fillStyle = g;
    c.fill();
  }), x, y, s);
}
/** 타들어 가는 심지의 불똥: 네 갈래 별 두 겹이 깜빡인다 */
function fuseSpark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  const big = r * (1.5 + 0.35 * Math.sin(time * 22));
  ctx.fillStyle = "#ff8a2e";
  starShape(ctx, x, y, big, time * 5);
  ctx.fill();
  ctx.fillStyle = "#fff3a6";
  starShape(ctx, x, y, big * 0.62, time * 5 + 0.4);
  ctx.fill();
}

/** 엘리트·보스의 금테 */
function drawRankRing(ctx: CanvasRenderingContext2D, v: View, e: Enemy, x: number, y: number, r: number): void {
  // 남색 테 → 금 → 왼쪽 위 윤기
  const w = Math.max(2, (e.rank === "boss" ? 5 : 3.4) * v.scale);
  const R = r + 3 * v.scale;
  ctx.lineCap = "round";
  for (const [col, lw, from, to] of [[INK, w + 3 * v.scale, 0, Math.PI * 2], [e.rank === "boss" ? "#ffc53d" : "#f3cf7a", w, 0, Math.PI * 2], ["#fff6d2", w * 0.45, Math.PI * 1.02, Math.PI * 1.55]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(x, y, R, from, to);
    ctx.stroke();
  }
}

/** 위험 빗금 무늬 (한 칸). 이어 붙여도 끊기지 않는다 */
function dangerHatch(u: number): HTMLCanvasElement | null {
  const s = Math.max(12, Math.round(30 * u));
  return stampOf("hatch", s, s, (c) => {
    c.strokeStyle = "rgba(255,186,146,0.36)";
    c.lineWidth = s * 0.3;
    for (const d of [-s, 0, s]) {
      c.beginPath();
      c.moveTo(d - s * 0.2, s * 1.2);
      c.lineTo(d + s * 1.2, -s * 0.2);
      c.stroke();
    }
  });
}
/** 위험 표식: 둥근 세모 안의 느낌표 */
function dangerSign(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const s = Math.max(16, Math.round(r * 2.5));
  sprite(ctx, stampOf("danger", s, s, (c) => {
    const k = s / 2.5;
    c.translate(s / 2, s / 2 + k * 0.1);
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, -k * 0.78);
    c.lineTo(k * 0.82, k * 0.6);
    c.lineTo(-k * 0.82, k * 0.6);
    c.closePath();
    c.strokeStyle = INK;
    c.lineWidth = k * 0.66;
    c.stroke();
    c.strokeStyle = c.fillStyle = "#ffd43b";
    c.lineWidth = k * 0.34;
    c.stroke();
    c.fill();
    c.strokeStyle = c.fillStyle = INK;
    c.lineWidth = k * 0.25;
    c.beginPath();
    c.moveTo(0, -k * 0.42);
    c.lineTo(0, k * 0.1);
    c.stroke();
    c.beginPath();
    c.arc(0, k * 0.46, k * 0.15, 0, Math.PI * 2);
    c.fill();
  }), x, y, s);
}

/** 예고 하나의 판정 영역 (q: 차오른 비율). 자리와 각도는 부른 쪽이 맞춰 둔다 */
function hazardPath(ctx: CanvasRenderingContext2D, h: Game["hazards"][number], u: number, q: number): void {
  ctx.beginPath();
  if (h.kind === "circle") ctx.arc(0, 0, h.r * u * q, 0, Math.PI * 2);
  else if (h.kind === "line") ctx.rect(0, -h.r * u, h.len * u * q, h.r * 2 * u);
  else {
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, h.len * u * q, -h.spread, h.spread);
    ctx.closePath();
  }
}
/** 느낌표가 놓이는 자리(중심에서 앞으로)와 크기 */
function hazardSign(h: Game["hazards"][number], k: number, pulse: number): [number, number] {
  const at = h.kind === "circle" ? 0 : h.kind === "line" ? h.len * 0.5 : h.len * 0.66;
  const room = h.kind === "circle" ? h.r : h.kind === "line" ? h.r * 1.5 : h.len * 0.66 * Math.sin(h.spread) * 1.4;
  return [at, Math.min(17, room * 0.5) * (0.85 + 0.3 * k + 0.08 * pulse * k)];
}

/**
 * 예고의 테두리와 느낌표를 방울·무기·효과·안개 위에 한 번 더 긋는다. 바닥 칠만으로는 방울 떼와 색 줄기, 회오리 날에 덮여
 * 어디까지가 위험한지 안 보였다. 칠은 바닥에만 두어 방울을 가리지 않는다.
 */
function drawHazardEdges(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const u = v.scale;
  const [px, py] = toScreen(v, g.player.x, g.player.y);
  if (g.hazards.length === 0) return;
  // 밝은 속줄이 경계를 말한다: 적색약 눈에는 붉은 줄이 바닥과 비슷한 회색으로 가라앉는다 (tools/read-check.mjs)
  // 선이 주인공과 대장·엘리트의 얼굴을 가로지르지 않게 그 자리는 비운다
  const faces = new Path2D();
  faces.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const { x, y, r } of [{ x: g.player.x, y: g.player.y, r: g.player.radius * 1.5 }, ...g.enemies.filter((e) => e.rank !== "normal" && !e.dead).map((e) => ({ x: e.x, y: e.y, r: e.radius * 1.12 }))]) {
    const [fx, fy] = toScreen(v, x, y);
    faces.moveTo(fx + r * u, fy);
    faces.arc(fx, fy, r * u, 0, Math.PI * 2);
  }
  // 안개 속의 예고는 어렴풋하게만 (안개 맵의 재미는 남기되 갑자기 맞지는 않게)
  const seen = (x: number, y: number): number => (g.stage?.fog && Math.hypot(x - px, y - py) > RULES.terrain.fogRadius * u ? 0.4 : 1);
  for (const h of g.hazards) {
    const k = Math.max(0, Math.min(1, 1 - h.t / h.total));
    const pulse = 0.5 + 0.5 * Math.sin(time * 18);
    const [x, y] = toScreen(v, h.x, h.y);
    ctx.save();
    ctx.clip(faces, "evenodd");
    ctx.translate(x, y);
    if (h.kind !== "circle") ctx.rotate(h.ang);
    ctx.globalAlpha = seen(x, y);
    hazardPath(ctx, h, u, 1);
    ctx.lineJoin = "round";
    for (const [col, w] of [["rgba(23,15,58,0.55)", 6.5], [`rgba(255,${Math.round(74 + 40 * pulse)},92,0.95)`, 4], [`rgba(255,240,222,${(0.78 + 0.22 * k).toFixed(2)})`, 2.3]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, w * u);
      ctx.stroke();
    }
    ctx.restore();
    const [at, size] = hazardSign(h, k, pulse);
    const a = h.kind === "circle" ? 0 : h.ang;
    const sx = x + Math.cos(a) * at * u;
    const sy = y + Math.sin(a) * at * u;
    // 주인공 위에는 덮지 않는다
    if (size > 6 && Math.hypot(sx - px, sy - py) > 48 * u) {
      ctx.globalAlpha = seen(sx, sy);
      dangerSign(ctx, sx, sy, size * u);
      ctx.globalAlpha = 1;
    }
  }
}

/** 보스·엘리트 공격 예고: 바닥 빨간 영역이 차오른다 (가득 차면 판정). 색만이 아니라 빗금과 느낌표로도 알린다. 탄은 솜사탕 뭉치 */
function drawHazards(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const u = v.scale;
  for (const h of g.hazards) {
    const k = Math.max(0, Math.min(1, 1 - h.t / h.total));
    const [x, y] = toScreen(v, h.x, h.y);
    const pulse = 0.5 + 0.5 * Math.sin(time * 18);
    ctx.save();
    ctx.translate(x, y);
    if (h.kind !== "circle") ctx.rotate(h.ang);
    const area = (q: number): void => hazardPath(ctx, h, u, q);
    area(1);
    ctx.fillStyle = `rgba(255,50,70,${0.16 + 0.1 * k})`;
    ctx.fill();
    const tile = lowFx ? null : dangerHatch(u);
    const hatch = tile && ctx.createPattern(tile, "repeat");
    if (hatch) {
      ctx.fillStyle = hatch;
      ctx.fill();
    }
    // 차오르는 안쪽: 다 차면 터진다. 앞선에 밝은 줄
    area(k);
    ctx.fillStyle = `rgba(255,64,80,${0.34 + 0.2 * k})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,214,190,${0.35 + 0.35 * k})`;
    ctx.lineWidth = Math.max(1.5, 2 * u);
    ctx.stroke();
    // 테두리는 실선: 무기 영역(토템·충격파)은 점선이라 위험 경고와 헷갈리지 않게. 남색 → 빨강 → 가는 밝은 줄
    area(1);
    ctx.lineJoin = "round";
    for (const [col, w] of [["rgba(23,15,58,0.8)", 8], [`rgba(255,${Math.round(70 + 40 * pulse)},88,1)`, 4.5], [`rgba(255,226,214,${0.3 + 0.5 * pulse})`, 1.4]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, w * u);
      ctx.stroke();
    }
    // 느낌표: 영역 가운데, 터질 때가 가까울수록 커지며 떤다
    const [at, size] = hazardSign(h, k, pulse);
    if (size > 6) {
      ctx.translate(at * u, 0);
      if (h.kind !== "circle") ctx.rotate(-h.ang);
      dangerSign(ctx, 0, 0, size * u);
    }
    ctx.restore();
  }
  for (const s of g.shots) {
    const [x, y] = toScreen(v, s.x, s.y);
    const r = s.r * v.scale;
    // 물총알(물방울)과 보스의 솜사탕 뭉치. 그림 밖의 색 테와 붉은 테가 판정 크기다
    const water = s.r === RULES.traits.shotRadius;
    ctx.strokeStyle = PALETTE[s.color];
    ctx.lineWidth = Math.max(2, 3 * v.scale);
    if (water) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(s.vy, s.vx));
      sprite(ctx, ART.drop, 0, 0, r * 3.6, 0.667, 0.5);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 3);
      sprite(ctx, ART.cotton, 0, 0, r * 2.35);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,80,80,0.9)";
    ctx.lineWidth = Math.max(1, 1.5 * v.scale);
    ctx.beginPath();
    ctx.arc(x, y, r + 3 * v.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
}

const NIGHT_TINT = ["rgba(150,70,230,0.24)", "rgba(255,96,150,0.22)", "rgba(16,30,110,0.42)"];

/**
 * 끝없는 밤의 깊은 밤 셋을 바닥 그림 위에 칠한다. 바닥을 배율에 맞춰 늘려 둘 때 한 번만 그리므로 매 프레임 값이 들지 않는다.
 *  1 보라색 한밤: 달무리와 초승달 · 2 분홍 새벽: 밑에서 밝아 오는 하늘과 구름 · 3 별바다: 은하수와 별자리
 * 방울·예고보다 눈에 띄지 않게 옅게 그린다.
 */
function paintNight(c: CanvasRenderingContext2D, night: number, w: number, h: number, u: number): void {
  // 황금비로 흩뿌린 자리 (늘 같은 그림)
  const at = (i: number, seed: number): [number, number] => [(((i + seed) * 0.6180339) % 1) * w, (((i + seed) * 0.7548776) % 1) * h];
  const glow = (x: number, y: number, r: number, col: string, a: number): void => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, `${col.slice(0, 7)}00`);
    c.globalAlpha = a;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  };
  const stars = (n: number, seed: number, col: string, alpha: number): void => {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i, seed);
      c.globalAlpha = alpha * (0.55 + 0.45 * ((i * 0.37) % 1));
      if (i % 4 === 0) starShape(c, x, y, (7 + (i % 3) * 3) * u, 0);
      else {
        c.beginPath();
        c.arc(x, y, (1.4 + (i % 3) * 0.7) * u, 0, Math.PI * 2);
      }
      c.fill();
    }
    c.globalAlpha = 1;
  };
  c.save();
  if (night === 1) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "rgba(96,40,190,0.42)");
    g.addColorStop(0.5, "rgba(150,70,230,0.18)");
    g.addColorStop(1, "rgba(70,30,160,0.46)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      const [x, y] = at(i, 3);
      const r = (46 + (i % 3) * 16) * u;
      glow(x, y, r * 3.4, "#c79bff", 0.24);
      // 초승달: 큰 원에서 비킨 원을 뺀 모양
      c.fillStyle = "#e6ccff";
      c.globalAlpha = 0.2;
      c.beginPath();
      c.arc(x, y, r, 0.6, Math.PI * 2 - 1.5);
      c.arc(x + r * 0.42, y - r * 0.2, r * 0.86, Math.PI * 2 - 1.75, 0.95, true);
      c.fill();
      c.globalAlpha = 1;
    }
    stars(70, 11, "#f0dcff", 0.4);
  } else if (night === 2) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(110,36,140,0.32)");
    g.addColorStop(0.55, "rgba(214,70,150,0.2)");
    g.addColorStop(1, "rgba(255,110,160,0.24)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    glow(w * 0.5, h, w * 0.42, "#ff9fb8", 0.16);
    // 새벽 구름: 납작한 뭉게구름
    for (let i = 0; i < 15; i++) {
      const [x, y] = at(i, 5);
      const r = (24 + (i % 4) * 9) * u;
      c.fillStyle = i % 2 ? "#ffd3dc" : "#ffb3cf";
      c.globalAlpha = 0.13;
      c.beginPath();
      for (const [dx, dy, k] of [[-1.7, 0.25, 0.62], [-0.8, -0.15, 0.95], [0.3, -0.4, 1.15], [1.3, 0, 0.8], [2, 0.3, 0.5]] as const) {
        c.moveTo(x + dx * r + r * k, y + dy * r);
        c.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2);
      }
      c.roundRect(x - r * 2.3, y + r * 0.15, r * 4.8, r * 0.7, r * 0.35);
      c.fill();
    }
    stars(26, 17, "#fff0d8", 0.35);
  } else {
    c.fillStyle = "rgba(12,24,96,0.5)";
    c.fillRect(0, 0, w, h);
    // 은하수: 비스듬한 띠를 따라 빛 무리
    for (let i = 0; i < 26; i++) {
      const q = i / 25;
      glow(w * q, h * (0.86 - 0.72 * q) + Math.sin(i * 2.3) * 60 * u, (150 + (i % 4) * 46) * u, ["#6f8dff", "#b07bff", "#58c9f0"][i % 3]!, 0.11);
    }
    stars(210, 23, "#fff6d8", 0.62);
    // 별자리: 별 몇을 잇는 가는 선
    c.strokeStyle = "rgba(190,215,255,0.26)";
    c.lineWidth = 1.6 * u;
    for (let i = 0; i < 8; i++) {
      const [x, y] = at(i, 31);
      const pts = [[-90, 20], [-38, -34], [14, -10], [52, -58], [104, -26], [66, 34]].map(([dx, dy]) => [x + dx! * u * (i % 2 ? -1 : 1), y + dy! * u * (0.8 + (i % 3) * 0.25)] as const);
      c.beginPath();
      for (const [px, py] of pts) c.lineTo(px, py);
      c.stroke();
      c.fillStyle = "rgba(255,248,215,0.62)";
      pts.forEach(([px, py], k) => {
        starShape(c, px, py, (k % 2 ? 6 : 9) * u, 0);
        c.fill();
      });
    }
  }
  c.restore();
}

/** 대장 스테이지의 바닥 한가운데에 까는 큰 무늬. 멀리서도 '여기는 대장 자리'로 읽히게, 방울보다는 옅게 */
function paintBossFloor(c: CanvasRenderingContext2D, n: number, w: number, h: number, u: number): void {
  const cx = w / 2;
  const cy = h / 2;
  const disc = (r: number, stops: [number, string][]): void => {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const [k, col] of stops) g.addColorStop(k, col);
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
  };
  const ring = (r: number, lw: number, col: string): void => {
    c.strokeStyle = col;
    c.lineWidth = lw * u;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
  };
  if (n === 5) {
    // 솜사탕 성: 뭉게뭉게 테두리를 두른 분홍 융단과 네 귀퉁이의 솜사탕
    c.fillStyle = "rgba(150,52,150,0.3)";
    c.fillRect(0, 0, w, h);
    // 사탕 줄무늬 벽지처럼 비스듬한 띠와, 둘레를 두른 솜사탕 술
    c.strokeStyle = "rgba(255,176,220,0.07)";
    c.lineWidth = 64 * u;
    c.beginPath();
    for (let x = -h; x < w + h; x += 190 * u) {
      c.moveTo(x, h + 40 * u);
      c.lineTo(x + h * 0.7, -40 * u);
    }
    c.stroke();
    c.fillStyle = "rgba(255,186,226,0.26)";
    c.beginPath();
    for (let x = 0; x <= w; x += 104 * u) for (const y of [0, h]) (c.moveTo(x + 62 * u, y), c.arc(x, y, 62 * u, 0, Math.PI * 2));
    for (let y = 104 * u; y < h; y += 104 * u) for (const x of [0, w]) (c.moveTo(x + 62 * u, y), c.arc(x, y, 62 * u, 0, Math.PI * 2));
    c.fill();
    const R = 360 * u;
    c.fillStyle = "rgba(226,170,255,0.12)";
    c.beginPath();
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      c.moveTo(x + 66 * u, y);
      c.arc(x, y, 66 * u, 0, Math.PI * 2);
    }
    c.fill();
    disc(R, [[0, "rgba(116,26,104,0.72)"], [0.8, "rgba(98,22,98,0.72)"], [1, "rgba(120,36,116,0.64)"]]);
    ring(R * 0.9, 5, "rgba(255,196,232,0.32)");
    ring(R * 0.82, 2.5, "rgba(255,196,232,0.22)");
    // 돌돌 말린 사탕 무늬
    c.strokeStyle = "rgba(226,190,255,0.1)";
    c.lineWidth = 24 * u;
    c.lineCap = "round";
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      for (let q = 0; q <= 16; q++) {
        const a = (k / 6) * Math.PI * 2 + (q / 16) * 1.5;
        const d = R * (0.16 + (q / 16) * 0.58);
        c.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      c.stroke();
    }
    for (const [sx, sy] of [[0.1, 0.16], [0.9, 0.16], [0.1, 0.84], [0.9, 0.84]] as const) {
      c.fillStyle = "rgba(255,190,230,0.2)";
      c.beginPath();
      for (const [dx, dy, r] of [[-1, 0.2, 0.7], [-0.2, -0.4, 0.95], [0.75, -0.1, 0.8], [0.1, 0.45, 0.8]] as const) {
        c.moveTo(w * sx + dx * 74 * u + r * 74 * u, h * sy + dy * 74 * u);
        c.arc(w * sx + dx * 74 * u, h * sy + dy * 74 * u, r * 74 * u, 0, Math.PI * 2);
      }
      c.fill();
    }
  } else if (n === 10) {
    // 달빛 무도회: 바닥에 비친 큰 보름달, 달의 바다, 비스듬히 내려오는 달빛 줄기
    // 7스테이지의 보라 육각과 같아 보였다: 달빛이 식은 은청색 무도장. 가운데서 퍼지는 쪽마루와 둘레의 은빛 테
    c.fillStyle = "rgba(6,44,92,0.8)";
    c.fillRect(0, 0, w, h);
    for (let k = 1; k < 9; k++) {
      const n2 = 24;
      const a0 = (k % 2) * (Math.PI / n2);
      c.fillStyle = "rgba(176,216,255,0.06)";
      c.beginPath();
      for (let i = 0; i < n2; i += 2) {
        const a = a0 + (i / n2) * Math.PI * 2;
        const b = a + (Math.PI * 2) / n2;
        c.moveTo(cx + Math.cos(a) * (330 + k * 120) * u, cy + Math.sin(a) * (330 + k * 120) * u);
        c.arc(cx, cy, (330 + k * 120) * u, a, b);
        c.arc(cx, cy, (330 + (k - 1) * 120) * u, b, a, true);
        c.closePath();
      }
      c.fill();
    }
    c.strokeStyle = "rgba(206,230,255,0.24)";
    for (const [pad, lw] of [[40, 8], [62, 3]] as const) {
      c.lineWidth = lw * u;
      c.strokeRect(pad * u, pad * u, w - pad * 2 * u, h - pad * 2 * u);
    }
    const R = 330 * u;
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.55);
    for (const [x, bw] of [[-560, 120], [-300, 70], [250, 90], [520, 150]] as const) {
      const g = c.createLinearGradient(x * u, 0, (x + bw) * u, 0);
      g.addColorStop(0, "rgba(190,210,255,0)");
      g.addColorStop(0.5, "rgba(190,210,255,0.13)");
      g.addColorStop(1, "rgba(190,210,255,0)");
      c.fillStyle = g;
      c.fillRect(x * u, -w, bw * u, w * 2);
    }
    c.restore();
    disc(R * 1.5, [[0, "rgba(120,140,240,0.1)"], [0.66, "rgba(120,140,240,0.1)"], [1, "rgba(150,170,255,0)"]]);
    disc(R, [[0, "rgba(72,80,168,0.42)"], [1, "rgba(56,64,150,0.46)"]]);
    ring(R, 6, "rgba(226,234,255,0.34)");
    c.fillStyle = "rgba(34,34,110,0.5)";
    for (const [dx, dy, r] of [[-130, -90, 66], [70, -150, 38], [150, 20, 82], [-60, 110, 92], [110, 180, 40], [-210, 40, 34]] as const) {
      c.beginPath();
      c.arc(cx + dx * u, cy + dy * u, r * u, 0, Math.PI * 2);
      c.fill();
    }
    // 달 둘레를 도는 별과 달 모양
    c.fillStyle = "rgba(255,240,190,0.4)";
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      starShape(c, cx + Math.cos(a) * R * 1.17, cy + Math.sin(a) * R * 1.17, (k % 3 ? 6 : 13) * u, a);
      c.fill();
    }
  } else {
    // 무지개 궁전: 가운데서 퍼지는 무지개 고리와 금빛 햇살, 왕관
    // 13스테이지의 먹구름 밤과 같은 남색 마름모로 보였다: 자줏빛 궁전 바닥에 금줄을 두른 바둑판
    c.fillStyle = "rgba(104,26,128,0.52)";
    c.fillRect(0, 0, w, h);
    const tile = 150 * u;
    c.fillStyle = "rgba(255,206,236,0.06)";
    for (let i = Math.floor(-cx / tile); i * tile < cx; i++) for (let k = Math.floor(-cy / tile); k * tile < cy; k++) if ((i + k) & 1) c.fillRect(cx + i * tile, cy + k * tile, tile, tile);
    c.strokeStyle = "rgba(255,214,120,0.24)";
    for (const [pad, lw] of [[44, 9], [66, 3]] as const) {
      c.lineWidth = lw * u;
      c.beginPath();
      c.roundRect(pad * u, pad * u, w - pad * 2 * u, h - pad * 2 * u, 60 * u);
      c.stroke();
    }
    c.fillStyle = "rgba(255,214,120,0.07)";
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a - 0.09) * w, cy + Math.sin(a - 0.09) * w);
      c.lineTo(cx + Math.cos(a + 0.09) * w, cy + Math.sin(a + 0.09) * w);
      c.fill();
    }
    ["255,96,120", "255,170,80", "255,226,100", "96,226,150", "90,170,255", "176,120,255"].forEach((col, i) => ring((390 - i * 27) * u, 27, `rgba(${col},0.16)`));
    disc(240 * u, [[0, "rgba(64,38,120,0.6)"], [1, "rgba(52,34,112,0.55)"]]);
    ring(404 * u, 3, "rgba(255,240,200,0.2)");
    ring(238 * u, 3, "rgba(255,240,200,0.18)");
    // 왕관은 바닥 무늬로만: 진하면 대장과 방울보다 먼저 보인다
    c.fillStyle = "rgba(255,216,110,0.13)";
    c.strokeStyle = "rgba(255,244,200,0.2)";
    c.lineWidth = 5 * u;
    c.lineJoin = "round";
    c.beginPath();
    for (const [dx, dy] of [[-104, 74], [-126, -52], [-54, 4], [0, -92], [54, 4], [126, -52], [104, 74]] as const) c.lineTo(cx + dx * u, cy + dy * u);
    c.closePath();
    c.fill();
    c.stroke();
  }
}

/** 스테이지마다 바닥에 흩뿌리는 무늬: 그 스테이지의 이름에 맞춘 것 (젤리 길=젤리 조각, 꽃밭=꽃잎, 골짜기=구름, 블록=각진 사탕, 돌풍=바람결) */
const FLOOR_MOTIF: Record<number, readonly ("jelly" | "petal" | "cloud" | "gem" | "wind")[]> = {
  2: ["jelly"], 6: ["petal"], 14: ["petal"],
};
/** 구간이 저물어 가는 색: 구간 안에서 뒤로 갈수록 조금씩 짙게 덮는다 (남색→보라 기운, 보라→자주 기운, 청록→남색 기운) */
const BAND_TINT = ["120,60,190", "190,40,130", "40,60,190"];
/** 3스테이지 꽃 범퍼 언덕: 밤 풀밭 빛에 둥근 잔디 언덕과 잔꽃 무리. 1·2·3이 모두 같은 남색 타일로 보였다 */
function paintMeadow(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(6,84,66,0.3)";
  c.fillRect(0, 0, w, h);
  const spot = (i: number, a: number, b: number): [number, number] => [((i * 0.6180339 + a) % 1) * w, ((i * 0.7548776 + b) % 1) * h];
  // 겹친 언덕: 위쪽에만 옅은 빛 띠
  for (let i = 0; i < 9; i++) {
    const [x, y] = spot(i, 0.13, 0.22);
    const q = (150 + ((i * 0.37) % 1) * 110) * u;
    c.fillStyle = "rgba(96,220,160,0.05)";
    c.beginPath();
    c.ellipse(x, y, q, q * 0.72, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(170,255,205,0.07)";
    c.lineWidth = 6 * u;
    c.beginPath();
    c.ellipse(x, y, q * 0.95, q * 0.67, 0, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
  }
  // 풀잎 셋씩
  c.strokeStyle = "rgba(140,240,180,0.15)";
  c.lineWidth = 5 * u;
  c.beginPath();
  for (let i = 0; i < 44; i++) {
    const [x, y] = spot(i, 0.41, 0.07);
    for (const [dx, dy] of [[-13, -13], [0, -21], [13, -13]] as const) {
      c.moveTo(x + dx * 0.25 * u, y);
      c.quadraticCurveTo(x + dx * 0.3 * u, y + dy * 0.6 * u, x + dx * u, y + dy * u);
    }
  }
  c.stroke();
  // 잔꽃 (꽃 범퍼로 보이지 않게 작고 옅다)
  for (let i = 0; i < 40; i++) {
    const [x, y] = spot(i, 0.02, 0.61);
    const q = (7 + ((i * 0.37) % 1) * 5) * u;
    c.fillStyle = ["rgba(255,190,226,0.22)", "rgba(255,240,190,0.2)", "rgba(214,226,255,0.2)"][i % 3]!;
    c.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      c.moveTo(x + Math.cos(a) * q * 1.1 + q * 0.75, y + Math.sin(a) * q * 1.1);
      c.arc(x + Math.cos(a) * q * 1.1, y + Math.sin(a) * q * 1.1, q * 0.75, 0, Math.PI * 2);
    }
    c.fill();
  }
}

/** 7스테이지 블록 고개: 바닥 육각 타일을 그대로 장난감 쌓기 블록으로 보이게 세 면으로 칠한다. 6·7·8이 모두 같은 보라 타일로 보였다 */
function paintBlocks(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(36,50,190,0.17)";
  c.fillRect(0, 0, w, h);
  // 타일 치수는 tools/build-art.mjs의 floor2 (hex)와 같다
  const R = (120 / Math.sqrt(3)) * u;
  const at = (k: number): [number, number] => [Math.cos(((k * 60 - 90) * Math.PI) / 180) * R * 0.96, Math.sin(((k * 60 - 90) * Math.PI) / 180) * R * 0.96];
  const faces = [
    [[5, 0, 1], "rgba(190,200,255,0.075)"],
    [[1, 2, 3], "rgba(12,8,60,0.17)"],
    [[3, 4, 5], "rgba(120,140,255,0.03)"],
  ] as const;
  for (let row = -6; row <= 6; row++) {
    for (let col = -9; col <= 9; col++) {
      // 군데군데 비워 쌓다 만 더미처럼
      if ((col * 7 + row * 13 + ((col * row) % 5) + 500) % 9 < 3) continue;
      const x = w / 2 + (col * 120 + (row % 2 ? 60 : 0)) * u;
      const y = h / 2 + row * R * 1.5;
      for (const [ks, color] of faces) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x, y);
        for (const k of ks) c.lineTo(x + at(k)[0], y + at(k)[1]);
        c.closePath();
        c.fill();
      }
    }
  }
}

/** 1스테이지 방울 광장: 가운데 문양을 둘러 둥글게 깐 광장 돌과 등불 빛 */
function paintPlaza(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  const cx = w / 2;
  const cy = h / 2;
  // 원래 타일을 가라앉히고 그 위에 돌을 한 장씩 (돌 사이는 바탕이 줄눈으로 비친다)
  c.fillStyle = "rgba(20,26,78,0.62)";
  c.fillRect(0, 0, w, h);
  for (let k = 0; k < 10; k++) {
    const q = (210 + k * 98) * u;
    const n = 14 + k * 6;
    // 밝기 셋으로 나눠 한 번에 칠한다
    for (let tone = 0; tone < 3; tone++) {
      c.fillStyle = ["rgba(120,146,240,0.1)", "rgba(132,160,250,0.14)", "rgba(150,140,246,0.13)"][tone]!;
      c.beginPath();
      for (let i = 0; i < n; i++) {
        if ((i * 5 + k * 7 + ((i * i) % 7)) % 3 !== tone) continue;
        const a = ((i + (k % 2) / 2) / n) * Math.PI * 2;
        const half = Math.PI / n - (3 * u) / q;
        c.moveTo(cx + Math.cos(a - half) * (q + 46 * u), cy + Math.sin(a - half) * (q + 46 * u));
        c.arc(cx, cy, q + 46 * u, a - half, a + half);
        c.arc(cx, cy, q - 46 * u, a + half, a - half, true);
        c.closePath();
      }
      c.fill();
    }
  }
  // 네 귀퉁이 등불이 바닥에 떨군 노란 빛
  for (const [fx, fy] of [[0.16, 0.2], [0.84, 0.2], [0.16, 0.8], [0.84, 0.8]] as const) {
    const g = c.createRadialGradient(w * fx, h * fy, 0, w * fx, h * fy, 300 * u);
    g.addColorStop(0, "rgba(255,214,130,0.13)");
    g.addColorStop(1, "rgba(255,214,130,0)");
    c.fillStyle = g;
    c.fillRect(w * fx - 300 * u, h * fy - 300 * u, 600 * u, 600 * u);
  }
}

/** 8스테이지 돌풍 놀이터: 모래빛 바닥에 분필로 그린 사방치기·바람개비·달팽이 놀이 */
function paintPlayground(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(112,74,72,0.25)";
  c.fillRect(0, 0, w, h);
  const chalk = ["rgba(255,236,206,0.13)", "rgba(255,190,214,0.13)", "rgba(190,226,255,0.12)"] as const;
  const put = (fx: number, fy: number, turn: number, col: number, draw: () => void): void => {
    c.save();
    c.translate(w * fx, h * fy);
    c.rotate(turn);
    c.scale(u, u);
    c.strokeStyle = c.fillStyle = chalk[col]!;
    c.lineWidth = 6;
    c.beginPath();
    draw();
    c.stroke();
    c.restore();
  };
  // 사방치기: 하나·둘·하나·둘 칸과 둥근 하늘
  const hop = (): void => {
    for (const [x, y] of [[-32, 96], [-64, 32], [0, 32], [-32, -32], [-64, -96], [0, -96]] as const) c.rect(x, y, 64, 64);
    c.moveTo(64, -96);
    c.arc(0, -96, 64, 0, Math.PI, true);
  };
  // 달팽이: 돌돌 말린 길
  const snail = (): void => {
    for (let i = 0; i <= 70; i++) {
      const a = i * 0.27;
      const q = 12 + i * 1.75;
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
  };
  // 바람개비: 날개 넷을 엇갈려 칠한다
  const mill = (): void => {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const at = (q: number, b: number): [number, number] => [Math.cos(a + b) * q, Math.sin(a + b) * q];
      c.moveTo(0, 0);
      c.lineTo(...at(100, 0));
      c.quadraticCurveTo(...at(104, 0.5), ...at(66, 0.86));
      c.closePath();
    }
    c.globalAlpha = 0.5;
    c.fill();
    c.globalAlpha = 1;
  };
  put(0.15, 0.3, -0.35, 0, hop);
  put(0.83, 0.72, 0.4, 2, hop);
  put(0.34, 0.76, 0, 1, snail);
  put(0.68, 0.2, 2, 0, snail);
  put(0.38, 0.22, 0.3, 2, mill);
  put(0.63, 0.8, 0.8, 1, mill);
  put(0.9, 0.24, 0.1, 1, mill);
  put(0.1, 0.8, 1.1, 0, mill);
}

/** 12스테이지 범퍼 숲: 위에서 내려다본 나무들과 그루터기, 떨어진 잎. 바닥에 그린 바람결은 진짜 돌풍과 똑같이 생겨 뺐다 */
function paintForest(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(10,70,46,0.2)";
  c.fillRect(0, 0, w, h);
  const spot = (i: number, a: number, b: number): [number, number] => [((i * 0.6180339 + a) % 1) * w, ((i * 0.7548776 + b) % 1) * h];
  // 나무 머리: 몽글몽글한 잎 뭉치 두 겹
  for (let i = 0; i < 15; i++) {
    const [x, y] = spot(i, 0.21, 0.13);
    const q = (74 + ((i * 0.37) % 1) * 52) * u;
    for (const [k, col] of [[1, "rgba(6,28,44,0.26)"], [0.94, "rgba(70,190,130,0.085)"], [0.56, "rgba(130,230,170,0.07)"]] as const) {
      const dy = k === 1 ? 9 * u : 0;
      c.fillStyle = col;
      c.beginPath();
      for (let t = 0; t <= 72; t++) {
        const a = (t / 72) * Math.PI * 2;
        const d = q * k * (0.88 + 0.12 * Math.abs(Math.sin(a * 4 + i)));
        c.lineTo(x + Math.cos(a) * d, y + dy + Math.sin(a) * d);
      }
      c.fill();
    }
  }
  // 그루터기: 나이테
  for (let i = 0; i < 9; i++) {
    const [x, y] = spot(i, 0.47, 0.72);
    const q = (17 + ((i * 0.53) % 1) * 8) * u;
    c.fillStyle = "rgba(196,150,104,0.2)";
    c.beginPath();
    c.arc(x, y, q, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(240,206,160,0.2)";
    c.lineWidth = 2.6 * u;
    c.beginPath();
    for (const k of [0.62, 0.28]) {
      c.moveTo(x + q * k, y);
      c.arc(x, y, q * k, 0, Math.PI * 2);
    }
    c.stroke();
  }
  // 떨어진 잎: 가운데 잎맥이 있는 잎사귀
  for (let i = 0; i < 46; i++) {
    const [x, y] = spot(i, 0.05, 0.38);
    const s = (0.8 + ((i * 0.37) % 1) * 0.7) * u;
    c.save();
    c.translate(x, y);
    c.rotate(i * 2.4);
    c.scale(s, s);
    c.fillStyle = ["rgba(130,226,160,0.17)", "rgba(240,206,120,0.15)", "rgba(110,206,196,0.16)"][i % 3]!;
    c.beginPath();
    c.moveTo(-17, 0);
    c.quadraticCurveTo(-2, -14, 17, 0);
    c.quadraticCurveTo(-2, 14, -17, 0);
    c.fill();
    c.strokeStyle = "rgba(10,40,50,0.3)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-22, 0);
    c.lineTo(10, 0);
    c.stroke();
    c.restore();
  }
}

/** 13스테이지 블록 폭풍: 비스듬히 몰려가는 먹구름 띠와 번개, 빗줄기 */
function paintStorm(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  // 빛바랜 먹구름 회색: 남색이면 1·4스테이지의 밤과 같아 보였다
  c.fillStyle = "rgba(58,60,74,0.6)";
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(-0.42);
  c.scale(u, u);
  // 구름 띠: 아래쪽이 몽글몽글하다. 띠마다 결이 다르게
  for (let k = -4; k <= 4; k++) {
    const y = k * 210;
    c.fillStyle = k % 2 ? "rgba(196,204,220,0.085)" : "rgba(10,12,28,0.3)";
    c.beginPath();
    c.rect(-1300, y - 60, 2600, 60);
    for (let i = 0; i < 20; i++) {
      const q = 52 + ((i * 0.618 + k * 0.37 + 5) % 1) * 38;
      const x = -1290 + i * 136 + (k % 2) * 40;
      c.moveTo(x + q, y);
      c.arc(x, y, q, 0, Math.PI);
    }
    c.fill();
  }
  // 빗줄기
  c.strokeStyle = "rgba(196,214,255,0.08)";
  c.lineWidth = 4;
  c.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 0.6180339) % 1) * 2400 - 1200;
    const y = ((i * 0.7548776) % 1) * 1800 - 900;
    c.moveTo(x, y);
    c.lineTo(x + 8, y + 40);
  }
  c.stroke();
  c.restore();
  // 번개: 도톰한 만화 번개 (예고로 보이지 않게 옅은 크림색)
  c.fillStyle = "rgba(255,232,130,0.17)";
  for (const [fx, fy, q, t] of [[0.2, 0.28, 1.15, 0.15], [0.77, 0.24, 0.95, -0.2], [0.37, 0.78, 0.9, -0.1], [0.86, 0.76, 1.2, 0.2], [0.55, 0.14, 0.7, 0.1]] as const) {
    c.save();
    c.translate(w * fx, h * fy);
    c.rotate(t);
    c.scale(q * u, q * u);
    c.beginPath();
    for (const [x, y] of [[14, -92], [-46, 12], [-8, 12], [-24, 92], [46, -20], [8, -20], [38, -92]] as const) c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.restore();
  }
}

/** 6스테이지 핀볼 꽃밭: 장밋빛 판 위에 구부러진 레일과 전구, 과녁. 9스테이지와 같은 자주 육각 타일로만 보였다 */
function paintPinball(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(150,26,84,0.2)";
  c.fillRect(0, 0, w, h);
  const rail = (path: () => void): void => {
    for (const [lw, col] of [[34, "rgba(30,8,46,0.26)"], [22, "rgba(255,150,196,0.1)"], [5, "rgba(255,214,232,0.17)"]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw * u;
      c.beginPath();
      path();
      c.stroke();
    }
  };
  // 네 귀퉁이를 도는 레일과 가운데를 감싼 둘
  const q = 330 * u;
  for (const [x, y, a] of [[0, 0, 0], [w, 0, Math.PI / 2], [w, h, Math.PI], [0, h, Math.PI * 1.5]] as const) {
    rail(() => c.arc(x, y, q, a + 0.12, a + Math.PI / 2 - 0.12));
    // 레일을 따라 전구
    for (let k = 0; k < 7; k++) {
      const b = a + 0.2 + (k / 6) * (Math.PI / 2 - 0.4);
      c.fillStyle = k % 2 ? "rgba(255,226,140,0.3)" : "rgba(255,170,206,0.24)";
      c.beginPath();
      c.arc(x + Math.cos(b) * (q + 44 * u), y + Math.sin(b) * (q + 44 * u), 9 * u, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (const s of [-1, 1]) rail(() => c.arc(w / 2, h / 2, 420 * u, s > 0 ? -0.62 : Math.PI - 0.62, s > 0 ? 0.62 : Math.PI + 0.62));
  // 과녁: 동심원 (꽃 범퍼로 보이지 않게 옅은 선만)
  for (const [fx, fy, z] of [[0.3, 0.5, 74], [0.7, 0.5, 74], [0.5, 0.2, 60], [0.5, 0.8, 60]] as const) {
    c.strokeStyle = "rgba(255,206,226,0.12)";
    c.lineWidth = 9 * u;
    c.beginPath();
    for (const k of [1, 0.55]) {
      c.moveTo(w * fx + z * k * u, h * fy);
      c.arc(w * fx, h * fy, z * k * u, 0, Math.PI * 2);
    }
    c.stroke();
  }
}

/** 9스테이지 끈적 젤리 마당: 포도빛 바닥에 흘러 고인 젤리 웅덩이. 젤리 길(판을 느리게 한다)과 헷갈리지 않게 둥글고 납작하고 옅다 */
function paintJellyYard(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(34,8,92,0.42)";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 13; i++) {
    const x = ((i * 0.6180339 + 0.31) % 1) * w;
    const y = ((i * 0.7548776 + 0.17) % 1) * h;
    const q = (64 + ((i * 0.37) % 1) * 74) * u;
    const blob = (k: number, dy: number): void => {
      c.beginPath();
      for (let t = 0; t <= 60; t++) {
        const a = (t / 60) * Math.PI * 2;
        const d = q * k * (1 + 0.13 * Math.sin(a * 3 + i) + 0.07 * Math.sin(a * 5 + i * 2));
        c.lineTo(x + Math.cos(a) * d * 1.18, y + dy + Math.sin(a) * d * 0.86);
      }
    };
    c.fillStyle = "rgba(14,2,48,0.3)";
    blob(1.05, 8 * u);
    c.fill();
    c.fillStyle = i % 3 ? "rgba(168,96,255,0.13)" : "rgba(236,110,220,0.11)";
    blob(1, 0);
    c.fill();
    // 위쪽 윤기 한 줄과 떨어진 방울
    c.strokeStyle = "rgba(236,214,255,0.17)";
    c.lineWidth = 7 * u;
    c.beginPath();
    c.ellipse(x, y, q * 0.84, q * 0.58, 0, Math.PI * 1.12, Math.PI * 1.5);
    c.stroke();
    c.fillStyle = "rgba(168,96,255,0.13)";
    for (const [a, d, z] of [[0.7, 1.5, 0.13], [2.6, 1.42, 0.09], [4.4, 1.36, 0.11]] as const) {
      c.beginPath();
      c.arc(x + Math.cos(a + i) * q * d, y + Math.sin(a + i) * q * d * 0.8, q * z, 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** 11스테이지 안개 젤리 정원: 반듯한 꽃밭 두둑과 줄지어 돋은 싹 */
function paintGarden(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(6,76,74,0.24)";
  c.fillRect(0, 0, w, h);
  const step = 300 * u;
  for (let y = step * 0.5, row = 0; y < h; y += step, row++)
    for (let x = step * (row % 2 ? 0.95 : 0.5); x < w; x += step * 1.3) {
      c.fillStyle = "rgba(4,26,46,0.3)";
      c.beginPath();
      c.roundRect(x - 118 * u, y - 72 * u, 236 * u, 144 * u, 30 * u);
      c.fill();
      c.strokeStyle = "rgba(150,240,212,0.13)";
      c.lineWidth = 6 * u;
      c.stroke();
      // 두둑 위의 싹: 잎 두 장씩
      c.fillStyle = "rgba(140,236,190,0.17)";
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const sx = x + ((i % 4) - 1.5) * 52 * u;
        const sy = y + (i < 4 ? -26 : 34) * u;
        for (const s of [-1, 1]) {
          c.moveTo(sx, sy + 8 * u);
          c.quadraticCurveTo(sx + s * 3 * u, sy - 12 * u, sx + s * 19 * u, sy - 12 * u);
          c.quadraticCurveTo(sx + s * 17 * u, sy + 6 * u, sx, sy + 8 * u);
        }
      }
      c.fill();
    }
}

/** 14스테이지 꽃안개 미로: 꽃을 줄지어 심은 미로. 울타리 띠를 두르면 막힌 벽으로 보여 꽃줄만 둔다 */
function paintMaze(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(112,24,96,0.24)";
  c.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  c.lineCap = "round";
  // 네모난 고리를 겹치고 한 군데씩 트인 곳을 둔다
  const path = (): void => {
    c.beginPath();
    for (let k = 1; k * 116 * u < Math.max(w, h) / 2 + 200 * u; k++) {
      const a = k * 132 * u;
      const b = k * 104 * u;
      const gap = 58 * u;
      const at = ((k * 0.37) % 1) * 1.2 - 0.6;
      for (const s of [-1, 1]) {
        c.moveTo(cx - a, cy + s * b);
        c.lineTo(cx + a * at * s - gap, cy + s * b);
        c.moveTo(cx + a * at * s + gap, cy + s * b);
        c.lineTo(cx + a, cy + s * b);
        c.moveTo(cx + s * a, cy - b);
        c.lineTo(cx + s * a, cy + (k % 2 ? b : b * at - gap));
        if (k % 2 === 0) {
          c.moveTo(cx + s * a, cy + b * at + gap);
          c.lineTo(cx + s * a, cy + b);
        }
      }
    }
  };
  for (const [lw, col] of [[54, "rgba(255,190,226,0.035)"], [26, "rgba(140,220,186,0.05)"]] as const) {
    c.strokeStyle = col;
    c.lineWidth = lw * u;
    path();
    c.stroke();
  }
  // 줄지어 핀 잔꽃: 가운데가 노란 분홍 점
  c.strokeStyle = "rgba(255,186,222,0.2)";
  c.lineWidth = 17 * u;
  c.setLineDash([0.01, 44 * u]);
  path();
  c.stroke();
  c.strokeStyle = "rgba(255,226,140,0.22)";
  c.lineWidth = 6 * u;
  path();
  c.stroke();
  c.setLineDash([]);
}

/** 4스테이지 솜구름 골짜기: 발밑에 솜구름이 층층이 깔린 하늘 */
function paintCotton(c: CanvasRenderingContext2D, w: number, h: number, u: number): void {
  c.fillStyle = "rgba(30,72,128,0.3)";
  c.fillRect(0, 0, w, h);
  for (let row = 0; row * 230 * u < h + 200 * u; row++) {
    const y = row * 230 * u + 60 * u;
    const shift = ((row * 0.37) % 1) * 170 * u;
    for (const [dy, col] of [[12, "rgba(14,22,66,0.13)"], [0, "rgba(196,222,255,0.085)"]] as const) {
      c.fillStyle = col;
      c.beginPath();
      // 위는 몽글몽글, 아래는 평평한 구름 띠. 군데군데 끊어 골짜기를 낸다
      for (let i = -1; i * 86 * u < w + 100 * u; i++) {
        if ((i * 5 + row * 3) % 11 < 3) continue;
        const x = i * 86 * u + shift;
        const q = (46 + ((i * 0.618 + row * 0.29 + 3) % 1) * 34) * u;
        c.moveTo(x + q, y + dy * u);
        c.arc(x, y + dy * u, q, 0, Math.PI, true);
        c.rect(x - q, y + dy * u - 1, q * 2, 26 * u);
      }
      c.fill();
    }
  }
}

function paintStage(c: CanvasRenderingContext2D, n: number, w: number, h: number, u: number): void {
  if (n < 1 || n > 15) return;
  c.save();
  if (n % 5 === 0) {
    // 방울·붉은 예고가 묻히지 않는 세기로 (점검: 바닥 밝기를 앞 스테이지의 1.5배 안쪽으로)
    c.globalAlpha = 0.62;
    paintBossFloor(c, n, w, h, u);
  } else {
    const step = (n - 1) % 5;
    if (step > 0) {
      c.fillStyle = `rgba(${BAND_TINT[Math.floor((n - 1) / 5)]},${(0.035 * step).toFixed(3)})`;
      c.fillRect(0, 0, w, h);
    }
    c.lineCap = c.lineJoin = "round";
    if (n === 3) paintMeadow(c, w, h, u);
    if (n === 4) paintCotton(c, w, h, u);
    if (n === 6) paintPinball(c, w, h, u);
    if (n === 7) paintBlocks(c, w, h, u);
    if (n === 9) paintJellyYard(c, w, h, u);
    if (n === 11) paintGarden(c, w, h, u);
    if (n === 14) paintMaze(c, w, h, u);
    if (n === 1) paintPlaza(c, w, h, u);
    if (n === 8) paintPlayground(c, w, h, u);
    if (n === 12) paintForest(c, w, h, u);
    if (n === 13) paintStorm(c, w, h, u);
    (FLOOR_MOTIF[n] ?? []).forEach((kind, m) => {
      const count = kind === "cloud" ? 13 : kind === "wind" ? 18 : 34;
      for (let i = 0; i < count; i++) {
        const x = ((i * 0.6180339 + m * 0.37 + n * 0.11) % 1) * w;
        const y = ((i * 0.7548776 + m * 0.53 + n * 0.07) % 1) * h;
        const s = (0.75 + ((i * 0.37) % 1) * 0.7) * u;
        c.save();
        c.translate(x, y);
        if (kind === "cloud") {
          c.fillStyle = "rgba(205,215,255,0.085)";
          c.beginPath();
          for (const [dx, dy, r] of [[-62, 10, 26], [-26, -10, 38], [22, -16, 44], [66, 8, 28]] as const) {
            c.moveTo((dx + r) * s, dy * s);
            c.arc(dx * s, dy * s, r * s, 0, Math.PI * 2);
          }
          c.rect(-66 * s, 8 * s, 132 * s, 27 * s);
          c.fill("nonzero");
        } else if (kind === "petal") {
          c.rotate(i * 2.4);
          c.fillStyle = i % 3 ? "rgba(255,168,214,0.17)" : "rgba(255,226,150,0.15)";
          c.beginPath();
          c.moveTo(0, -17 * s);
          c.quadraticCurveTo(15 * s, -6 * s, 0, 17 * s);
          c.quadraticCurveTo(-15 * s, -6 * s, 0, -17 * s);
          c.fill();
        } else if (kind === "jelly") {
          // 네모난 젤리 조각: 통통한 모서리와 위쪽 윤기
          c.rotate((i * 0.7) % 1.2 - 0.6);
          c.fillStyle = i % 3 ? "rgba(196,140,255,0.16)" : "rgba(255,160,224,0.13)";
          c.beginPath();
          c.moveTo(-14 * s, -9 * s);
          c.quadraticCurveTo(-13 * s, -15 * s, -7 * s, -14 * s);
          c.quadraticCurveTo(0, -12 * s, 7 * s, -14 * s);
          c.quadraticCurveTo(13 * s, -15 * s, 14 * s, -9 * s);
          c.quadraticCurveTo(12 * s, 0, 16 * s, 9 * s);
          c.quadraticCurveTo(17 * s, 15 * s, 9 * s, 15 * s);
          c.quadraticCurveTo(0, 13 * s, -9 * s, 15 * s);
          c.quadraticCurveTo(-17 * s, 15 * s, -16 * s, 9 * s);
          c.quadraticCurveTo(-12 * s, 0, -14 * s, -9 * s);
          c.fill();
          c.strokeStyle = "rgba(236,214,255,0.2)";
          c.lineWidth = 3 * s;
          c.beginPath();
          c.moveTo(-7 * s, -8 * s);
          c.lineTo(2 * s, -8 * s);
          c.stroke();
        } else if (kind === "gem") {
          // 각진 알사탕 조각: 면마다 밝기만 다르게 (가는 선만 있던 결정은 도면처럼 보였다)
          c.rotate(i * 1.3);
          const q = 1.1 * s;
          for (const [col, pts] of [
            ["rgba(170,160,255,0.13)", [[-9, -17], [9, -17], [17, -4], [10, 16], [-10, 16], [-17, -4]]],
            ["rgba(226,220,255,0.13)", [[-9, -17], [9, -17], [5, -5], [-5, -5]]],
            ["rgba(206,198,255,0.09)", [[-9, -17], [-5, -5], [-7, 7], [-10, 16], [-17, -4]]],
            ["rgba(24,14,80,0.14)", [[10, 16], [-10, 16], [-7, 7], [7, 7]]],
          ] as const) {
            c.fillStyle = col;
            c.beginPath();
            for (const [dx, dy] of pts) c.lineTo(dx * q, dy * q);
            c.closePath();
            c.fill();
          }
        } else {
          c.strokeStyle = "rgba(214,232,255,0.13)";
          c.lineWidth = 5 * s;
          c.beginPath();
          c.moveTo(-90 * s, 8 * s);
          c.quadraticCurveTo(-20 * s, -14 * s, 46 * s, 0);
          c.arc(48 * s, -19 * s, 19 * s, Math.PI / 2, -Math.PI * 0.8, true);
          c.moveTo(-60 * s, 26 * s);
          c.quadraticCurveTo(0, 12 * s, 64 * s, 24 * s);
          c.stroke();
        }
        c.restore();
      }
    });
  }
  c.restore();
}

/** 깊은 밤의 살아 있는 부분: 몇 별만 반짝인다. 바닥 그림이 아직 없을 때는 색만 덮는다 */
function drawNight(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number, scale: number, time: number, baked: boolean): void {
  const night = g.stage?.night ?? 0;
  if (!night) return;
  if (!baked) {
    ctx.fillStyle = NIGHT_TINT[Math.min(3, night) - 1]!;
    ctx.fillRect(x, y, w, h);
    return;
  }
  if (lowFx) return;
  ctx.fillStyle = ["#f0dcff", "#ffe6c8", "#fff6d8"][Math.min(3, night) - 1]!;
  for (let i = 0; i < 30; i++) {
    const sx = x + ((i * 0.6180339 + 0.21) % 1) * w;
    const sy = y + ((i * 0.7548776 + 0.43) % 1) * h;
    if (sx < 0 || sy < 0 || sx > ctx.canvas.width || sy > ctx.canvas.height) continue;
    const tw = Math.sin(time * 1.7 + i * 2.1);
    if (tw <= 0) continue;
    ctx.globalAlpha = tw * 0.5;
    starShape(ctx, sx, sy, (4 + 7 * tw) * scale, 0);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 끝없는 밤 20~29의 반딧불이 (web/fireflies.ts). 바닥 바로 위에 옅게 그려 방울·예고를 가리지 않는다 */
function drawFireflies(ctx: CanvasRenderingContext2D, g: Game, ax: number, ay: number, scale: number): void {
  const count = lowFx ? 0 : fireflyCount(g.stage?.endless, stageNo(g));
  if (!count) return;
  for (let i = 0; i < count; i++) {
    const f = firefly(i, g.time, g.arena.w, g.arena.h);
    const x = ax + f.x * scale;
    const y = ay + f.y * scale;
    if (x < 0 || y < 0 || x > ctx.canvas.width || y > ctx.canvas.height) continue;
    ctx.fillStyle = "#b6ff5c";
    ctx.globalAlpha = f.a * 0.28;
    ctx.beginPath();
    ctx.arc(x, y, 17 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = f.a;
    ctx.fillStyle = "#edffa8";
    ctx.beginPath();
    ctx.arc(x, y, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 스테이지 묶음마다 바닥 그림을 바꾼다 (1~5 남색 밤, 6~10 보라 놀이방, 11~15 청록 사탕 마루, 16~ 끝없는 밤) */
const stageNo = (g: Game): number => Number(/\d+/.exec(g.stage?.id ?? "")?.[0] ?? 1);
/**
 * 끝없는 밤(16스테이지부터)의 바닥에 얹는 캠페인 스테이지의 무늬. 16~29는 열네 판, 그 뒤로도 열 판씩 똑같은 바닥이 이어졌다.
 * 옆 판과 색이 겹치지 않게 열 판을 한 바퀴로 돌고, 대장 판은 그날 오는 대장(endless.ts의 BOSS_CYCLE)의 방을 깐다.
 */
const DEEP_LOOK = [0, 13, 3, 9, 14, 0, 8, 12, 6, 11];
const floorLook = (n: number): number => (n <= 15 ? n : n % 5 === 0 ? [15, 5, 10][(n / 5) % 3]! : DEEP_LOOK[n % 10]!);
const floorTheme = (n: number): number => Math.min(ART.floors.length - 1, Math.max(0, Math.floor((n - 1) / 5)));

/** 다 그린(또는 그리는 중인) 바닥 한 장. bands만큼 그렸다 */
interface Floor {
  canvas: HTMLCanvasElement;
  x: CanvasRenderingContext2D;
  img: HTMLImageElement;
  /** 크기를 뺀 이름 (판 크기·스테이지·밤) */
  id: string;
  rs: number;
  stage: number;
  night: number;
  bands: number;
}
/** 바닥을 이만큼의 가로 띠로 나눠 칠한다: 통째로 칠하면 한 번에 40~90ms가 들어 스테이지 시작이 툭 끊겼다 */
const FLOOR_BANDS = 16;
let floorNow: Floor | null = null;
let floorNext: Floor | null = null;

const floorId = (aw: number, ah: number, stage: number, night: number): string => `${aw}x${ah}n${night}s${stage}`;

function newFloor(aw: number, ah: number, scale: number, stage: number, night: number): Floor | null {
  const img = ART.floors[floorTheme(stage)];
  if (typeof document === "undefined" || !img || !ready(img)) return null;
  const rs = backdropScale(aw, ah, scale);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(aw * rs);
  canvas.height = Math.ceil(ah * rs);
  // 여러 번 읽어도 그래픽 카드에 남아 있게 (willReadFrequently를 안 적으면 브라우저가 느린 쪽으로 옮긴다)
  const x = canvas.getContext("2d", { alpha: false, willReadFrequently: false });
  if (!x) return null;
  x.imageSmoothingQuality = "high";
  return { canvas, x, img, id: floorId(aw, ah, stage, night), rs, stage, night, bands: 0 };
}

/** 무대 조명의 빛깔: 구간마다 [밝은 자리, 곁빛] */
const STAGE_LIGHT = [["#6f8dff", "#b27bff"], ["#c07bff", "#ff7ab8"], ["#35d6c0", "#5f9bff"], ["#8f7bff", "#ff8fd0"]] as const;
/**
 * 바닥의 마지막 손질: 가운데에서 번지는 무대 조명, 군데군데의 곁빛, 울타리 쪽 그늘. 화면의 대부분이 바닥인데 어디나 같은 어두운 남색이라 납작하고 탁했다.
 * 바닥 그림에 한 번 구워 두므로 판 중에는 드는 것이 없다. 방울·예고보다 밝아지지 않게 곱하고 겹치는 식으로만 한다.
 */
function paintLight(c: CanvasRenderingContext2D, stage: number, night: number, w: number, h: number): void {
  const [key, side] = STAGE_LIGHT[floorTheme(stage)] ?? STAGE_LIGHT[0];
  // 대장 방의 큰 무늬와 청록 구간은 본디 밝다: 방울과의 밝기 차가 2배 아래로 내려가지 않게 덜 비춘다 (tools/floor-contrast.mjs)
  const look = floorLook(stage);
  const much = look === 10 ? 0.25 : look % 5 === 0 || look === 13 || look === 7 ? 0.45 : look > 10 ? 0.7 : 1;
  const pool = (px: number, py: number, r: number, col: string, a: number): void => {
    const q = c.createRadialGradient(px * w, py * h, 0, px * w, py * h, r * w);
    q.addColorStop(0, `${col}${Math.round(a * much * 255).toString(16).padStart(2, "0")}`);
    q.addColorStop(1, `${col}00`);
    c.fillStyle = q;
    c.fillRect(0, 0, w, h);
  };
  c.save();
  // 타일의 높낮이를 살린다
  c.globalCompositeOperation = "overlay";
  pool(0.5, 0.5, 0.52, key, 0.5);
  pool(0.16, 0.24, 0.26, side, 0.44);
  pool(0.85, 0.74, 0.28, side, 0.44);
  pool(0.82, 0.18, 0.2, key, 0.4);
  pool(0.17, 0.82, 0.2, key, 0.4);
  c.globalCompositeOperation = "screen";
  pool(0.5, 0.5, 0.42, key, night > 0 ? 0.07 : 0.1);
  // 울타리 쪽은 가라앉힌다
  c.globalCompositeOperation = "multiply";
  const edge = c.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, w * 0.6);
  edge.addColorStop(0, "#ffffff");
  edge.addColorStop(1, "#8a86c8");
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** 바닥을 from번 띠부터 to번 띠 앞까지 칠한다 (띠 끝은 픽셀에 딱 맞아 이음매가 없다) */
function paintFloor(f: Floor, to: number): void {
  const { x, canvas: c } = f;
  const y0 = Math.floor((c.height * f.bands) / FLOOR_BANDS);
  const y1 = Math.floor((c.height * to) / FLOOR_BANDS);
  x.save();
  x.beginPath();
  x.rect(0, y0, c.width, y1 - y0);
  x.clip();
  x.drawImage(f.img, 0, 0, c.width, c.height);
  paintStage(x, floorLook(f.stage), c.width, c.height, f.rs);
  if (f.night > 0) paintNight(x, Math.min(3, f.night), c.width, c.height, f.rs);
  paintLight(x, f.stage, f.night, c.width, c.height);
  x.restore();
  f.bands = to;
}

/**
 * 다음에 쓸 바닥을 메뉴가 떠 있는 동안 한 프레임에 한 띠씩 미리 칠한다 (정비 화면 → 다음 스테이지, 제목·캐릭터 선택 → 1스테이지).
 * 다 칠하기 전에 판이 시작되면 남은 띠만 마저 칠한다.
 */
export function prepareFloor(stage: number, night: number, cw: number, ch: number): void {
  const { w: aw, h: ah } = RULES.arena;
  const scale = computeScale(cw, ch);
  const id = floorId(aw, ah, stage, night);
  const rs = backdropScale(aw, ah, scale);
  if (floorNow?.id === id && floorNow.rs >= rs) return;
  if (floorNext?.id !== id || floorNext.rs !== rs) {
    floorNext = newFloor(aw, ah, scale, stage, night);
    return;
  }
  if (floorNext.bands >= FLOOR_BANDS) return;
  paintFloor(floorNext, floorNext.bands + 1);
  // 그리기 명령은 쓰일 때까지 미뤄진다: 한 점을 읽어 이 띠를 지금 칠하게 한다 (안 읽으면 판 첫 프레임에 몰려 나눈 보람이 없었다)
  floorNext.x.getImageData(0, 0, 1, 1);
}

/**
 * 바닥 그림(web/art/floorN.avif)을 화면 배율에 맞춰 한 번 늘려 둔다 (매 프레임 큰 그림을 늘리지 않게).
 * 600만 픽셀을 넘지 않는 배율까지만 만들고 그 위로는 늘려 붙인다.
 * 판 도중에 해상도가 낮아지면 큰 것을 그대로 쓴다: 느려서 낮춘 순간에 새로 칠하면 더 끊긴다.
 */
let resizedAt = -1e9;
/** 창 크기가 바뀌는 중이다: 끌어 키우는 동안 걸음마다 바닥을 새로 칠하지 않게 (40번 바꾸면 13번 칠했다) */
export const noteResize = (): void => void (resizedAt = performance.now());
const RESIZE_SETTLE = 250;
function grassImage(aw: number, ah: number, scale: number, night: number, stage: number): Floor | null {
  const id = floorId(aw, ah, stage, night);
  const rs = backdropScale(aw, ah, scale);
  if (floorNow?.id === id && (floorNow.rs >= rs || performance.now() - resizedAt < RESIZE_SETTLE)) return floorNow;
  const f = floorNext?.id === id && floorNext.rs >= rs ? floorNext : newFloor(aw, ah, scale, stage, night);
  if (!f) return null;
  if (f.bands < FLOOR_BANDS) paintFloor(f, FLOOR_BANDS);
  if (f === floorNext) floorNext = null;
  floorNow = f;
  return f;
}

/** 바닥에 드리운 그림자 (물건이 바닥에 놓여 보이게). 부드럽게 번진 그림 한 장을 늘려 쓴다 */
function groundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  if (ready(ART.shadow)) ctx.drawImage(ART.shadow, x - rx * 1.3, y - ry * 1.3, rx * 2.6, ry * 2.6);
}

/** 그림 한 장을 (x, y)에 가운데 맞춰 그린다. ax, ay는 그림 안에서 기준점의 위치(0~1) */
function sprite(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement | null, x: number, y: number, w: number, ax = 0.5, ay = 0.5): void {
  if (!img || (img instanceof HTMLImageElement && !ready(img))) return;
  const h = img instanceof HTMLImageElement ? (w * img.naturalHeight) / img.naturalWidth : (w * img.height) / img.width;
  ctx.drawImage(img, x - w * ax, y - h * ay, w, h);
}

/** 그림이 없는 주인공: 다른 주인공 그림에 색만 돌린 것을 한 번 구워 둔다 */
const placeholderCache = new Map<string, HTMLCanvasElement>();
function placeholderHero(id: string): HTMLImageElement | HTMLCanvasElement | null {
  const ph = PLACEHOLDER[id];
  const base = ART.heroes[ph?.base ?? "fizzy"] ?? null;
  if (!ready(base)) return null;
  if (!ph) return base;
  let c = placeholderCache.get(id);
  if (!c) {
    c = document.createElement("canvas");
    c.width = base.naturalWidth;
    c.height = base.naturalHeight;
    const cx = c.getContext("2d");
    if (!cx) return base;
    cx.filter = ph.filter;
    cx.drawImage(base, 0, 0);
    placeholderCache.set(id, c);
  }
  return c;
}

/**
 * 새순 화분의 꽃밭: 자라는 동안은 작은 새순, 피면 덩굴 테두리(물결 선)와 꽃. 범위와 상태를 모양으로 알아본다 (색에만 기대지 않는다).
 * 시들기 직전에는 옅어지며 깜빡인다.
 */
function drawFlowers(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const u = v.scale;
  // 꽃밭 안에서 체력이 차는 동안: 머리 위로 떠오르는 초록 십자
  const p = g.player;
  if (!p.dead && p.hp < p.maxHp && g.flowers.some((f) => f.grow <= 0 && (f.weapon.level.params.heal ?? 0) > 0 && Math.hypot(p.x - f.x, p.y - f.y) <= f.radius)) {
    const [px, py] = toScreen(v, p.x, p.y);
    ctx.fillStyle = "#9dff7a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5 * u;
    for (let k = 0; k < 3; k++) {
      const rise = (time * 0.9 + k / 3) % 1;
      const x = px + (k - 1) * 17 * u;
      const y = py - (16 + rise * 34) * u;
      const a = 6 * u;
      const b = 2.2 * u;
      ctx.globalAlpha = 1 - rise * 0.8;
      ctx.beginPath();
      for (const [dx, dy] of [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]] as const) ctx.lineTo(x + dx, y + dy);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const f of g.flowers) {
    const [x, y] = toScreen(v, f.x, f.y);
    const bloom = f.grow <= 0;
    const open = bloom ? 1 : 1 - f.grow / f.growTotal;
    ctx.globalAlpha = bloom && f.t < 1 && Math.floor(time * 8) % 2 ? 0.45 : 1;
    const R = f.radius * u * (0.25 + 0.75 * open);
    // 덩굴 테두리
    ctx.beginPath();
    for (let q = 0; q <= 72; q++) {
      const a = (q / 72) * Math.PI * 2;
      const d = R * (1 + 0.035 * Math.sin(a * 12 + time * 2));
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.fillStyle = "rgba(110,220,130,0.13)";
    if (bloom && !lowFx) ctx.fill();
    ctx.strokeStyle = "rgba(190,255,170,0.85)";
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    // 테두리의 잎
    const leaves = lowFx ? 5 : 10;
    ctx.fillStyle = "#8be05a";
    for (let k = 0; k < leaves; k++) {
      const a = (k / leaves) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * R, y + Math.sin(a) * R, 7 * u, 3.5 * u, a + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 가운데 꽃 (피기 전에는 새순 두 잎)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * u;
    if (bloom) {
      ctx.fillStyle = "#ffc9e4";
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + time * 0.3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 11 * u, y + Math.sin(a) * 11 * u, 9 * u, 6 * u, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#ffcf3d";
      ctx.beginPath();
      ctx.arc(x, y, 7 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#8be05a";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + s * 7 * u * (0.5 + open), y - 8 * u * open, 9 * u * (0.5 + open / 2), 5 * u, s * -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** 네 갈래 별 */
function starShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number): void {
  ctx.beginPath();
  for (let q = 0; q < 8; q++) {
    const a = turn + (q / 8) * Math.PI * 2;
    const d = q % 2 ? r * 0.38 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}

/** 번개 줄: 같은 줄의 방울을 이은 차례대로 지그재그 선으로. 끊기기 직전에는 깜빡인다 */
function drawWires(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const lines = new Map<number, Enemy[]>();
  for (const e of g.enemies) {
    if (!e.link || e.dead) continue;
    const l = lines.get(e.link.id);
    if (l) l.push(e);
    else lines.set(e.link.id, [e]);
  }
  if (lines.size === 0) return;
  const u = v.scale;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const list of lines.values()) {
    list.sort((a, b) => a.link!.ord - b.link!.ord);
    ctx.globalAlpha = list[0]!.link!.t < 1 && Math.floor(time * 10) % 2 ? 0.35 : 0.9;
    ctx.beginPath();
    list.forEach((e, i) => {
      const [x, y] = toScreen(v, e.x, e.y);
      if (i === 0) return ctx.moveTo(x, y);
      const [px, py] = toScreen(v, list[i - 1]!.x, list[i - 1]!.y);
      const dx = x - px;
      const dy = y - py;
      const d = Math.hypot(dx, dy) || 1;
      const n = Math.max(2, Math.min(8, Math.round(d / (28 * u))));
      for (let k = 1; k < n; k++) {
        const off = (k % 2 ? 1 : -1) * 6 * u * (lowFx ? 1 : 0.7 + 0.3 * Math.sin(time * 18 + k));
        ctx.lineTo(px + (dx * k) / n - (dy / d) * off, py + (dy * k) / n + (dx / d) * off);
      }
      ctx.lineTo(x, y);
    });
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5 * u;
    ctx.stroke();
    // 노란 줄에 보라 빛 테 (파직의 전선 색)
    ctx.strokeStyle = "#9a6bff";
    ctx.lineWidth = 5.5 * u;
    ctx.stroke();
    ctx.strokeStyle = "#ffe14d";
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    // 이은 자리: 마름모 꼭지
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5 * u;
    for (const e of list) {
      const [x, y] = toScreen(v, e.x, e.y);
      const top = y - e.radius * u - 4 * u;
      ctx.beginPath();
      ctx.moveTo(x, top - 6 * u);
      ctx.lineTo(x + 4 * u, top);
      ctx.lineTo(x, top + 6 * u);
      ctx.lineTo(x - 4 * u, top);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/** 방울 갑옷의 겹 수와 바뀐 때 (다시 찬 겹이 안에서 부풀어 나오는 데 쓴다. 화면 전용) */
const armorSeen = { n: 0, at: -9 };
/**
 * 실타래: 손에서 묶은 방울들을 차례로 잇는 꼬인 털실. 조준선(흰 점선)과 헷갈리지 않게 굵고 늘어진 두 색 실로 긋고,
 * 방울 머리 꼭대기에 나비매듭을 묶는다. 얼굴과 표식은 가리지 않는다.
 */
function drawThread(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  const u = v.scale;
  for (const w of g.weapons) {
    if (!w.strand?.length) continue;
    const pts: [number, number, number][] = [[...toScreen(v, g.player.x, g.player.y + g.player.radius * 0.35), 0]];
    for (const id of w.strand) {
      const e = g.enemies.find((o) => o.id === id);
      if (e) pts.push([...toScreen(v, e.x, e.y - e.radius * 0.95), e.radius * u]);
    }
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1]!;
      const [bx, by] = pts[k]!;
      // 가운데가 살짝 처진다
      ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + Math.min(12 * u, Math.hypot(bx - ax, by - ay) * 0.16), bx, by);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.5 * u;
    ctx.stroke();
    ctx.strokeStyle = "#e978dc";
    ctx.lineWidth = 4.4 * u;
    ctx.stroke();
    // 꼬임
    ctx.setLineDash([3.5 * u, 5.5 * u]);
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#ffd6f6";
    ctx.lineWidth = 2.6 * u;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ff9ee9";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8 * u;
    for (const [x, y] of pts.slice(1)) {
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + d * 4 * u, y - 7 * u, x + d * 9 * u, y - 4.5 * u);
        ctx.quadraticCurveTo(x + d * 10 * u, y + 1 * u, x + d * 8 * u, y + 4 * u);
        ctx.quadraticCurveTo(x + d * 4 * u, y + 4 * u, x, y);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, 2.6 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 실 끝에 '몇 알/몇 알이면 내려놓는지' 숫자
    const knots = w.level.params.knots ?? 0;
    const [tx, ty] = pts[pts.length - 1]!;
    if (knots > 0 && pts.length > 1) {
      ctx.font = `${Math.round(20 * u)}px "Jua", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = `${w.strand.length}/${knots}`;
      const ly = ty - 20 * u;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5 * u;
      ctx.strokeText(label, tx, ly);
      ctx.fillStyle = "#ffd6f6";
      ctx.fillText(label, tx, ly);
    }
  }
}

/**
 * 모래 자리: 결이 진 모래밭과 가장자리에 흩어진 알갱이(반지름은 판정과 같다), 위쪽 가장자리의 작은 모래시계가 남은 시간. 바닥 층.
 * 자석 원은 점선, 잔물결은 구불구불한 물빛 선이라 알갱이로 된 가장자리는 그것들과 갈린다.
 */
function drawSands(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const u = v.scale;
  for (const w of g.weapons) {
    if (!w.sands?.length) continue;
    const R = (w.level.params.radius ?? 0) * g.player.stats.area * u;
    const total = w.level.params.duration ?? 1;
    for (const s of w.sands) {
      const [x, y] = toScreen(v, s.x, s.y);
      if (x < -R || y < -R || x > ctx.canvas.width + R || y > ctx.canvas.height + R) continue;
      const left = Math.max(0, Math.min(1, s.t / total));
      const age = total - s.t;
      // 깔릴 때 0.25초에 걸쳐 퍼지고, 끝나기 0.5초 전부터 옅어진다
      const open = lowFx ? 1 : Math.min(1, 0.4 + age * 2.4);
      const fade = Math.min(1, s.t / 0.5) * (w.sands.length > 1 ? 0.8 : 1);
      const r = R * open;
      ctx.globalAlpha = fade;
      const bed = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      bed.addColorStop(0, "rgba(255,214,120,0.28)");
      bed.addColorStop(0.8, "rgba(226,170,84,0.18)");
      bed.addColorStop(1, "rgba(226,170,84,0.1)");
      ctx.fillStyle = bed;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // 바람결: 원 안에서만 휘는 줄
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,232,170,0.34)";
      ctx.lineWidth = 2.4 * u;
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) {
        const dy = k * r * 0.34;
        const half = Math.sqrt(Math.max(0, r * r - dy * dy)) * 0.78;
        const off = (k % 2) * r * 0.08;
        ctx.moveTo(x - half + off, y + dy);
        ctx.quadraticCurveTo(x - half * 0.5 + off, y + dy - 9 * u, x + off, y + dy);
        ctx.quadraticCurveTo(x + half * 0.5 + off, y + dy + 9 * u, x + half * 0.9 + off, y + dy);
      }
      ctx.stroke();
      // 가장자리 알갱이: 두 겹으로 흩뿌려 원을 또렷하게
      const n = Math.round(R / u / 2.7);
      for (const [dark, size] of [[true, 3.6], [false, 2.3]] as const) {
        ctx.fillStyle = dark ? "rgba(74,40,20,0.5)" : "#ffe3a0";
        ctx.beginPath();
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + (lowFx ? 0 : time * 0.06);
          const q = r - (1.5 + ((k * 7) % 5) * 2.2) * u;
          const px = x + Math.cos(a) * q;
          const py = y + Math.sin(a) * q;
          const z = size * (0.75 + ((k * 3) % 4) * 0.16) * u;
          ctx.moveTo(px + z, py);
          ctx.arc(px, py, z, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      // 가운데는 방울이 모이는 곳이라 가려진다: 위쪽 가장자리에 세운다
      hourglass(ctx, x, y - r + 4 * u, 14 * u, left);
      ctx.globalAlpha = 1;
    }
  }
}
/** 남은 만큼 위 칸이 찬 작은 모래시계 (h = 반 높이) */
function hourglass(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, left: number): void {
  const wd = h * 0.68;
  const bulb = (dir: number): void => {
    ctx.beginPath();
    ctx.moveTo(x - wd, y + dir * h);
    ctx.lineTo(x + wd, y + dir * h);
    ctx.lineTo(x, y);
    ctx.closePath();
  };
  ctx.lineJoin = ctx.lineCap = "round";
  for (const dir of [-1, 1]) {
    bulb(dir);
    ctx.strokeStyle = INK;
    ctx.lineWidth = h * 0.42;
    ctx.stroke();
    ctx.fillStyle = "#e6f7ff";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#f0a020";
    // 위 칸은 남은 만큼 아래쪽부터, 아래 칸은 떨어진 만큼 바닥부터 찬다
    if (dir < 0) ctx.fillRect(x - wd, y - h * left, wd * 2, h * left);
    else ctx.fillRect(x - wd, y + h * left, wd * 2, h * (1 - left));
    ctx.restore();
  }
  for (const [c, lw] of [[INK, h * 0.62], ["#e8a860", h * 0.26]] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (const dir of [-1, 1]) {
      ctx.moveTo(x - wd * 1.1, y + dir * h * 1.08);
      ctx.lineTo(x + wd * 1.1, y + dir * h * 1.08);
    }
    ctx.stroke();
  }
}

/** 박수로 한 걸음 옮긴 방울의 꼬리. 시뮬은 몇 마리인지만 알려 주므로, 앞 프레임의 자리와 견줘 갑자기 옮겨진 것을 찾는다 */
const hopFrom = new Map<number, [number, number]>();
let hops: { x: number; y: number; id: number; t: number; color: string }[] = [];
let hopTime = 0;
function drawHops(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  if (!g.weapons.some((w) => w.level.params.clap)) {
    if (hopFrom.size > 0) hopFrom.clear();
    hops = [];
    return;
  }
  // 새 스테이지면 시간이 되돌아간다
  if (g.time < hopTime) hopFrom.clear(), (hops = []);
  const moved = g.time > hopTime;
  const gap = g.time - hopTime;
  hopTime = g.time;
  const now = new Map<number, Enemy>();
  for (const e of g.enemies) {
    if (e.dead || e.rank !== "normal") continue;
    now.set(e.id, e);
    const was = hopFrom.get(e.id);
    // 날아가지 않는 방울이 한 프레임에 걸음으로는 갈 수 없는 만큼 옮겨졌으면 박수에 끌린 것
    if (was && e.state !== "launched" && gap < 0.1 && Math.hypot(e.x - was[0], e.y - was[1]) > 14 + 300 * gap) hops.push({ x: was[0], y: was[1], id: e.id, t: g.time, color: PALETTE[e.color] });
    if (moved || !was) hopFrom.set(e.id, [e.x, e.y]);
  }
  for (const id of hopFrom.keys()) if (!now.has(id)) hopFrom.delete(id);
  hops = hops.filter((h) => g.time - h.t < 0.4 && now.has(h.id));
  if (lowFx) return;
  for (const h of hops) {
    const e = now.get(h.id)!;
    const k = (g.time - h.t) / 0.4;
    const [x1, y1] = toScreen(v, h.x + (e.x - h.x) * k, h.y + (e.y - h.y) * k);
    const [x2, y2] = toScreen(v, e.x, e.y);
    const a = Math.atan2(y2 - y1, x2 - x1);
    const r = e.radius * 0.75 * v.scale;
    ctx.globalAlpha = (1 - k) * 0.6;
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.sin(a) * r, y2 + Math.cos(a) * r);
    ctx.lineTo(x2 + Math.sin(a) * r, y2 - Math.cos(a) * r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 솜 장갑 (왼손, 손끝이 위. 반 높이 약 24) */
const MITT = typeof Path2D === "function" ? new Path2D("M-13 -18C-10 -30 10 -30 15 -18C23 -4 22 14 14 22C2 28 -10 22 -13 12Z M15 -4C22 -11 31 -4 27 4Q23 11 15 11") : null;
/** 박수가 닿는 데까지 퍼지는 톱니 고리 (방울 아래) */
function drawClapRing(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, k: number, u: number): void {
  const spread = 1 - (1 - k) ** 2;
  const r = R * (0.25 + 0.75 * spread);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const q = r - (i % 2 ? 9 * u : 0);
    ctx.lineTo(x + Math.cos((i / 48) * Math.PI * 2) * q, y + Math.sin((i / 48) * Math.PI * 2) * q);
  }
  ctx.closePath();
  for (const [c, lw, a] of [[INK, 7, 0.3], ["#ffd86b", 3.6, 0.75]] as const) {
    ctx.globalAlpha = a * (1 - k);
    ctx.strokeStyle = c;
    ctx.lineWidth = lw * u;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
/** 박수: 머리 위에서 두 장갑이 짝 마주친다 */
function drawClap(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, u: number): void {
  ctx.lineJoin = ctx.lineCap = "round";
  if (!MITT) return;
  // 벌렸다가(0) 마주치고(0.3) 살짝 튕긴다
  const gap = lowFx ? 0 : k < 0.3 ? 1 - k / 0.3 : Math.sin(((k - 0.3) / 0.7) * Math.PI) * 0.22;
  const hy = y - 66 * u;
  ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(x + s * (9 + 24 * gap) * u, hy);
    ctx.rotate(s * (0.12 + 0.35 * gap));
    ctx.scale(s * 0.7 * u, 0.7 * u);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.stroke(MITT);
    // 소매 (없으면 이빨처럼 보인다)
    ctx.beginPath();
    ctx.roundRect(-14, 17, 30, 15, 4);
    ctx.stroke();
    ctx.fillStyle = "#ff7a6b";
    ctx.fill();
    ctx.fillStyle = "#ffe14d";
    ctx.fillRect(-14, 23, 30, 4);
    ctx.fillStyle = "#fffaf0";
    ctx.fill(MITT);
    ctx.strokeStyle = "#b9aede";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, -20);
    ctx.lineTo(-3, -9);
    ctx.moveTo(6, -20);
    ctx.lineTo(6, -9);
    ctx.stroke();
    ctx.restore();
  }
  if (k > 0.25 && !lowFx) {
    ctx.beginPath();
    for (const a of [-2.3, -1.57, -0.85]) {
      ctx.moveTo(x + Math.cos(a) * 25 * u, hy + Math.sin(a) * 25 * u);
      ctx.lineTo(x + Math.cos(a) * (32 + 8 * k) * u, hy + Math.sin(a) * (32 + 8 * k) * u);
    }
    for (const [c, lw] of [[INK, 7], ["#ffe14d", 3.6]] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw * u;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * 잔물결: 거품 테를 두른 물웅덩이(반지름은 판정과 같다)와 안에서 퍼지는 물결 (web/gust.ts). 바닥 층이라 방울·예고 아래에 깔린다.
 * 자석 원은 점선, 위험 예고는 붉은 빗금이라 거품 테는 그것들과 갈린다. 겹치면 하나로 이어지고, 남은 시간이 줄면 옅어진다.
 */
function drawRipples(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  for (const w of g.weapons) {
    if (!w.ripples?.length) continue;
    const R = (w.level.params.radius ?? 0) * g.player.stats.area * v.scale;
    const life = w.level.params.life ?? 2;
    const pools = w.ripples.map((r) => {
      const [x, y] = toScreen(v, r.x, r.y);
      return { x, y, age: life - r.t, left: r.t };
    });
    drawPools(ctx, pools.filter((p) => p.x > -R && p.y > -R && p.x < ctx.canvas.width + R && p.y < ctx.canvas.height + R), R, v.scale, time, lowFx, ...toScreen(v, 0, 0));
  }
}

/** 방울 갑옷: 남은 겹만큼 방울막이 몸을 감싸고, 발밑 하트가 채운 겹과 빈 겹을 보여 준다 (색 없이도 센다) */
function drawArmor(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const w = g.weapons.find((x) => x.level.params.armor);
  if (!w || g.player.dead) return;
  const n = w.charge ?? 0;
  const cap = w.level.params.cap ?? 1;
  if (n !== armorSeen.n) {
    if (n > armorSeen.n) armorSeen.at = time;
    armorSeen.n = n;
  }
  const u = v.scale;
  const [x, y] = toScreen(v, g.player.x, g.player.y);
  const base = g.player.radius + 10;
  const born = Math.min(1, Math.max(0, (time - armorSeen.at) / 0.35));
  for (let k = n - 1; k >= 0; k--) {
    // 새로 생긴 바깥 겹은 살짝 넘쳤다가 제자리로
    const grow = k === n - 1 && !lowFx ? 0.55 + 0.45 * born + 0.25 * Math.sin(born * Math.PI) : 1;
    const r = (base + k * 6 + (lowFx ? 0 : Math.sin(time * 3 + k) * 0.6)) * grow * u;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (k === n - 1) {
      ctx.fillStyle = "rgba(150,232,255,0.14)";
      ctx.fill();
    }
    // 바깥 겹만 또렷하게, 안쪽 겹은 옅게 (다섯 겹이면 과녁처럼 어지러웠다)
    const outer = k === n - 1;
    ctx.strokeStyle = outer ? "rgba(23,15,58,0.8)" : "rgba(23,15,58,0.4)";
    ctx.lineWidth = (outer ? 5 : 3.4) * u;
    ctx.stroke();
    ctx.strokeStyle = outer ? "#bff4ff" : "rgba(191,244,255,0.6)";
    ctx.lineWidth = (outer ? 2.6 : 1.4) * u;
    ctx.stroke();
  }
  if (n > 0) {
    // 막의 윤기
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineCap = "round";
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(x, y, (base + (n - 1) * 6 - 4) * u, Math.PI * 1.12, Math.PI * 1.32);
    ctx.stroke();
  }
  // 두근까지 남은 시간: 막 바깥의 분홍 호가 차오른다 (다 차면 '두근' 하고 비워진다).
  // 안 맞고 버틸수록 호가 바깥으로 벌어지고, 다 크면 짙은 분홍이 된다
  const every = w.level.params.beatEvery ?? 0;
  const k01 = every > 0 ? Math.min(1, (w.beatT ?? 0) / every) : 0;
  const calm = Math.min(1, (w.calm ?? 0) / (w.level.params.beatGrow ?? 1));
  if (k01 > 0) {
    const br = (base + Math.max(0, n - 1) * 6 + 7 + calm * 7) * u;
    // 거의 찼으면 두근거리듯 굵어진다
    const throb = k01 >= 0.75 && !lowFx ? 1 + 0.35 * Math.max(0, Math.sin(time * 12)) : 1;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, br, -Math.PI / 2, -Math.PI / 2 + k01 * Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6 * throb * u;
    ctx.stroke();
    ctx.strokeStyle = calm >= 1 ? "#ff5fa8" : "#ff9ecb";
    ctx.lineWidth = (3.2 + calm * 1.2) * throb * u;
    ctx.stroke();
  }
  const s = 5.4 * u;
  const hy = y + (base + (cap - 1) * 6 + 12) * u;
  for (let k = 0; k < cap; k++) {
    const hx = x + (k - (cap - 1) / 2) * s * 2.3;
    ctx.beginPath();
    ctx.moveTo(hx, hy + s * 0.95);
    ctx.bezierCurveTo(hx - s * 1.7, hy - s * 0.2, hx - s * 0.9, hy - s * 1.35, hx, hy - s * 0.45);
    ctx.bezierCurveTo(hx + s * 0.9, hy - s * 1.35, hx + s * 1.7, hy - s * 0.2, hx, hy + s * 0.95);
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4 * u;
    ctx.stroke();
    ctx.fillStyle = k < n ? "#ff5a90" : "#4b4386";
    ctx.fill();
  }
}

/** 저금통: 발밑의 반원 눈금이 금빛으로 차오르고 끝에 동전이 얹힌다. 다 차면 눈금 둘레가 숨 쉬듯 빛난다 */
function drawBankGauge(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const w = g.weapons.find((x) => x.level.params.bankpop);
  if (!w || g.player.dead) return;
  const full = Math.min(1, (w.charge ?? 0) / (w.level.params.need ?? 1));
  const u = v.scale;
  const [x, y] = toScreen(v, g.player.x, g.player.y);
  const r = (g.player.radius + 13) * u;
  const from = Math.PI * 0.86;
  const span = Math.PI * 0.72;
  const bow = (to: number, width: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * u;
    ctx.beginPath();
    ctx.arc(x, y, r, from - span * to, from);
    ctx.stroke();
  };
  ctx.lineCap = "round";
  if (full >= 1) {
    ctx.globalAlpha = lowFx ? 0.4 : 0.35 + 0.2 * Math.sin(time * 7);
    bow(1, 15, "#ffe14d");
    ctx.globalAlpha = 1;
  }
  bow(1, 9, INK);
  bow(1, 5, "#4b4386");
  if (full > 0) bow(full, 5, full >= 1 ? "#ffe14d" : "#ffb92e");
  // 네 칸 눈금: 얼마나 남았는지 색 없이도 보인다
  ctx.strokeStyle = INK;
  ctx.lineCap = "butt";
  ctx.lineWidth = 1.6 * u;
  for (let k = 1; k < 4; k++) {
    const a = from - (span * k) / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 2.6 * u), y + Math.sin(a) * (r - 2.6 * u));
    ctx.lineTo(x + Math.cos(a) * (r + 2.6 * u), y + Math.sin(a) * (r + 2.6 * u));
    ctx.stroke();
  }
  const tip = from - span * full;
  sprite(ctx, ART.coin, x + Math.cos(tip) * r, y + Math.sin(tip) * r, (full >= 1 ? 17 : 13) * u);
}

/** 요요: 손에서 알까지 곧게 당긴 줄, 알은 도는 원판 (바람개비 무늬) */
function drawYoyos(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number): void {
  const u = v.scale;
  const [px, py] = toScreen(v, g.player.x, g.player.y);
  for (const w of g.weapons) {
    if (!w.yoyos?.length) continue;
    const R = (w.level.params.size ?? 26) * g.player.stats.area * u;
    for (const y of w.yoyos) {
      const [x, yy] = toScreen(v, y.x, y.y);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, yy);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5 * u;
      ctx.stroke();
      ctx.strokeStyle = "#fff3d6";
      ctx.lineWidth = 2.5 * u;
      ctx.stroke();
      // 청록 테, 주황 바람개비 무늬, 금 단추 (빙글이 든 요요와 같은 모양)
      const disc = (d: number, fill: string, line: number) => {
        ctx.beginPath();
        ctx.arc(x, yy, d, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        if (line > 0) {
          ctx.lineWidth = line * u;
          ctx.stroke();
        }
      };
      ctx.strokeStyle = INK;
      disc(R, "#2fd3c6", 3);
      disc(R * 0.76, "#fff3d6", 0);
      ctx.fillStyle = "#ff8a3c";
      for (let k = 0; k < 4; k++) {
        const a = time * 14 + (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.quadraticCurveTo(x + Math.cos(a) * R * 0.45, yy + Math.sin(a) * R * 0.45, x + Math.cos(a + 0.6) * R * 0.76, yy + Math.sin(a + 0.6) * R * 0.76);
        ctx.arc(x, yy, R * 0.76, a + 0.6, a + 0.6 + Math.PI / 4);
        ctx.quadraticCurveTo(x + Math.cos(a + 0.8) * R * 0.45, yy + Math.sin(a + 0.8) * R * 0.45, x, yy);
        ctx.fill();
      }
      disc(R * 0.24, "#ffd43b", 2);
    }
  }
}

/** 주인공 그림(web/art/hero-*.webp)의 폭, 몸 가운데, 몸 반지름 (tools/build-art.mjs의 heroSvg와 맞물린다) */
const HERO_ART = { w: 176, cx: 88, cy: 103, r: 56 };
/** 마지막으로 본 쪽 (위아래로만 볼 때 좌우가 깜빡이며 바뀌지 않게 기억한다) */
let heroSide = 1;
/**
 * 주인공: 몸·모자·소품은 그림 한 장(왼쪽을 보면 좌우로 뒤집는다), 눈·입·볼은 바라보는 쪽으로 쏠리게 여기서 그린다.
 * 몸 반지름이 충돌 반지름(r)과 같다. 통통 튀는 흔들림은 발을 붙인 채 위아래로 늘었다 줄었다 한다.
 */
/** 지금 주인공의 솜씨 별 수 (장식만: 셋부터 발밑 반짝임, 다섯이면 금테) */
let heroStars = 0;
export function setHeroStars(n: number): void {
  heroStars = n;
}

/** 발밑 장식: 별 셋부터 도는 작은 별, 다 모으면 금색 고리까지 */
function drawStarShine(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  if (heroStars < SHINE_STARS) return;
  if (heroStars >= FULL_STARS) {
    ctx.strokeStyle = "rgba(255,225,77,0.8)";
    ctx.lineWidth = Math.max(1.5, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.95, r * 1.25, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (lowFx) return;
  ctx.fillStyle = "#ffe14d";
  for (let k = 0; k < 3; k++) {
    const a = time * 1.6 + (k * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * r * 1.25;
    const sy = y + r * 0.95 + Math.sin(a) * r * 0.42;
    const d = r * (0.16 + 0.05 * Math.sin(time * 6 + k));
    ctx.beginPath();
    for (let q = 0; q < 8; q++) {
      const b = (q / 8) * Math.PI * 2;
      const rr = q % 2 ? d * 0.35 : d;
      ctx.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr);
    }
    ctx.fill();
  }
}

/** 친구 미션 꾸미기: 발자국 색, 빛무리 색 (없으면 null) */
let heroSteps: string | null = null;
let heroGlow: string | null = null;
const steps: { x: number; y: number; t: number; side: number; a: number }[] = [];
export function setHeroPerks(p: { steps: string | null; glow: string | null }): void {
  heroSteps = p.steps;
  heroGlow = p.glow;
  steps.length = 0;
}
const stepPaths = new Map<string, Path2D>();
/** 캐릭터 무늬 하나 (web/steps.ts). s = 반지름(픽셀) */
function stepPrint(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, s: number, rot: number, color: string): void {
  const { d, line } = stepShape(id);
  let path = stepPaths.get(id);
  if (!path) stepPaths.set(id, (path = new Path2D(d)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 10, (s / 10) * 0.78); // 바닥에 눕힌다
  ctx.rotate(rot);
  if (line) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke(path);
  } else {
    ctx.fillStyle = color;
    ctx.fill(path, "evenodd");
  }
  ctx.restore();
}

/**
 * 발자국(걸은 자리에 남는 캐릭터 무늬)과 발밑 빛무리. 월드 좌표로 남겨 화면이 움직여도 바닥에 붙는다.
 * 장식이라 방울·조준선보다 옅게, 효과를 줄였으면 그리지 않는다.
 */
function drawPerks(ctx: CanvasRenderingContext2D, g: Game, v: View, r: number, time: number): void {
  if (lowFx || g.player.dead) return;
  const p = g.player;
  const id = p.charId;
  const [x, y] = toScreen(v, p.x, p.y);
  const foot = y + r * 0.75;
  if (heroGlow) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2);
    glow.addColorStop(0, `${heroGlow}70`);
    glow.addColorStop(0.55, `${heroGlow}30`);
    glow.addColorStop(1, `${heroGlow}00`);
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(1, 0.6);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 같은 무늬 다섯이 발밑을 천천히 돈다
    ctx.globalAlpha = 0.5;
    for (let k = 0; k < 5; k++) {
      const a = time * 0.5 + (k / 5) * Math.PI * 2;
      stepPrint(ctx, id, x + Math.cos(a) * r * 1.6, foot + Math.sin(a) * r * 0.96, r * 0.2, 0, heroGlow);
    }
    ctx.globalAlpha = 1;
  }
  if (!heroSteps) return;
  if (steps.length > 0 && time < steps[steps.length - 1]!.t) steps.length = 0;
  const last = steps[steps.length - 1];
  const gone = last ? Math.hypot(p.x - last.x, p.y - last.y) : 0;
  // 첫 자리는 재기만 한다. 순간 이동(자리 바꾸기)은 발자국을 잇지 않는다
  if (!last) steps.push({ x: p.x, y: p.y, t: time - 9, side: 1, a: 0 });
  else if (gone > 26) steps.push({ x: p.x, y: p.y, t: gone > 120 ? time - 9 : time, side: -last.side, a: Math.atan2(p.y - last.y, p.x - last.x) });
  while (steps.length > 12) steps.shift();
  for (const s of steps) {
    const age = (time - s.t) / 1.7;
    if (age >= 1) continue;
    // 걷는 쪽의 왼발·오른발
    const [sx, sy] = toScreen(v, s.x - Math.sin(s.a) * s.side * 6, s.y + Math.cos(s.a) * s.side * 6);
    ctx.globalAlpha = 0.42 * (1 - age);
    stepPrint(ctx, id, sx, sy + r * 0.85, r * 0.36, stepShape(id).turn ? s.a + Math.PI / 2 : s.side * 0.22, heroSteps);
  }
  ctx.globalAlpha = 1;
}

/** 새 옷을 입었는가 (솜씨 별 셋의 장식 보상) */
let heroSkin = false;
export function setHeroSkin(on: boolean): void {
  heroSkin = on;
}
const skinCache = new Map<string, HTMLCanvasElement>();
/** 주인공 그림의 색을 돌린 것 (한 번 구워 둔다) */
function skinned(id: string, art: HTMLImageElement | HTMLCanvasElement): HTMLImageElement | HTMLCanvasElement {
  let c = skinCache.get(id);
  if (c) return c;
  if (art instanceof HTMLImageElement && !ready(art)) return art;
  c = document.createElement("canvas");
  c.width = art instanceof HTMLImageElement ? art.naturalWidth : art.width;
  c.height = art instanceof HTMLImageElement ? art.naturalHeight : art.height;
  const cx = c.getContext("2d");
  if (!cx) return art;
  cx.filter = skinFilter(id);
  cx.drawImage(art, 0, 0);
  skinCache.set(id, c);
  return c;
}

/** 주인공의 눈·볼·입 (발밑이 (0, 0)) */
/** sad: 처진 눈썹과 입, 눈물 한 방울 (쓰러진 결과 창) */
function heroFace(ctx: CanvasRenderingContext2D, r: number, faceX: number, faceY: number, sad = false): void {
  // 얼굴 (그림과 같이 뒤집히므로 가로 방향은 늘 앞쪽이 +)
  const fx = Math.abs(faceX) * r * 0.16;
  const fy = -r + r * (0.08 + faceY * 0.07);
  const gap = r * (0.33 - 0.05 * Math.abs(faceX));
  ctx.fillStyle = "rgba(255,122,158,0.5)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(fx + s * gap * 1.75, fy + r * 0.27, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(fx + s * gap, fy, r * 0.155, r * 0.225, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(fx + s * gap + r * (0.045 * Math.abs(faceX) - 0.02), fy + r * (faceY * 0.07 - 0.07), r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.lineCap = "round";
  ctx.beginPath();
  if (sad) {
    ctx.arc(fx, fy + r * 0.42, r * 0.12, Math.PI * 1.15, Math.PI * 1.85);
    for (const s of [-1, 1]) {
      ctx.moveTo(fx + s * gap * 0.62, fy - r * 0.37);
      ctx.lineTo(fx + s * gap * 1.5, fy - r * 0.25);
    }
    ctx.stroke();
    const [tx, ty] = [fx - gap * 1.3, fy + r * 0.34];
    ctx.beginPath();
    ctx.moveTo(tx, ty - r * 0.19);
    ctx.quadraticCurveTo(tx + r * 0.16, ty + r * 0.1, tx, ty + r * 0.11);
    ctx.quadraticCurveTo(tx - r * 0.16, ty + r * 0.1, tx, ty - r * 0.19);
    ctx.fillStyle = "#7ee8ff";
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.fill();
  } else ctx.arc(fx, fy + r * 0.24, r * 0.1, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

/** 주인공 둘레의 밝은 테 (원화 픽셀). 방울·막대사탕·회오리와 크기와 색이 비슷해 떼 속에서 묻히던 것 */
const RIM = 17;
const rims = new Map<string, WeakMap<object, HTMLCanvasElement>>();
/** 주인공 그림의 윤곽을 남색, 그 안쪽을 크림색(친구는 하늘색)으로 넓힌 판. 그림마다 한 번만 굽는다 */
function heroRim(art: HTMLImageElement | HTMLCanvasElement, color: string): HTMLCanvasElement | null {
  let baked = rims.get(color);
  if (!baked) rims.set(color, (baked = new WeakMap()));
  const hit = baked.get(art);
  if (hit) return hit;
  if (art instanceof HTMLImageElement && !ready(art)) return null;
  const w = art.width;
  const out = document.createElement("canvas");
  const one = document.createElement("canvas");
  out.width = out.height = one.width = one.height = w + RIM * 2;
  const o = out.getContext("2d");
  const c = one.getContext("2d");
  if (!o || !c) return null;
  for (const [col, d] of [["rgba(23,15,58,0.9)", RIM - 1], [color, RIM - 5]] as const) {
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, one.width, one.height);
    for (let k = 0; k < 24; k++) c.drawImage(art, RIM + Math.cos((k / 24) * Math.PI * 2) * d, RIM + Math.sin((k / 24) * Math.PI * 2) * d, w, w);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = col;
    c.fillRect(0, 0, one.width, one.height);
    o.drawImage(one, 0, 0);
  }
  baked.set(art, out);
  return out;
}

/** 맞은 순간 주인공이 하얗게 번쩍이는 세기(0~1). 효과를 줄였으면 부르는 쪽이 0으로 둔다 */
let heroHit = 0;
export function setHeroHit(k: number): void {
  heroHit = k;
}
const whites = new WeakMap<object, HTMLCanvasElement>();
/** 그림의 모양만 희게 채운 판 (그림마다 한 번) */
function whiteOf(art: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  let c = whites.get(art);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = art.width;
    const k = c.getContext("2d")!;
    k.drawImage(art, 0, 0, c.width, c.height);
    k.globalCompositeOperation = "source-in";
    k.fillStyle = "#ffffff";
    k.fillRect(0, 0, c.width, c.height);
    whites.set(art, c);
  }
  return c;
}

function drawHero(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, r: number, faceX: number, faceY: number, time: number, rimColor = "#fffbe6"): void {
  const plain = ART.heroes[id] ?? placeholderHero(id);
  if (!plain) return;
  const art = heroSkin ? skinned(id, plain) : plain;
  if (Math.abs(faceX) > 0.2) heroSide = faceX > 0 ? 1 : -1;
  const bob = Math.sin(time * 7) * 0.035;
  ctx.save();
  ctx.translate(x, y + r);
  ctx.scale((1 - bob) * heroSide, 1 + bob);
  // 색을 돌린 그림은 캔버스라 기본 화질로 줄이면 깨져 보인다 (restore에서 되돌아간다)
  if (art instanceof HTMLCanvasElement) ctx.imageSmoothingQuality = "high";
  const rim = heroRim(art, rimColor);
  if (rim) {
    const u = r / HERO_ART.r;
    ctx.drawImage(rim, -(HERO_ART.cx + RIM) * u, -r - (HERO_ART.cy + RIM) * u, rim.width * u, rim.height * u);
  }
  sprite(ctx, art, 0, -r, (r * HERO_ART.w) / HERO_ART.r, HERO_ART.cx / HERO_ART.w, HERO_ART.cy / HERO_ART.w);
  heroFace(ctx, r, faceX, faceY);
  if (heroHit > 0 && rimColor === "#fffbe6") {
    ctx.globalAlpha = heroHit;
    sprite(ctx, whiteOf(art), 0, -r, (r * HERO_ART.w) / HERO_ART.r, HERO_ART.cx / HERO_ART.w, HERO_ART.cy / HERO_ART.w);
  }
  ctx.restore();
}

/**
 * 쓰러진 순간 (age: 지난 초). 주인공만 남기고 둘레가 어두워지며, 주인공은 톡 튀어 올랐다 옆으로 눕는다. 0.6초 안에 끝난다.
 * calm이면 움직임 없이 끝 모습. label은 이미 옮긴 글
 */
export function drawDowned(ctx: CanvasRenderingContext2D, g: Game, v: View, age: number, calm: boolean, label: string, dim = 1, between?: () => void): void {
  const [x, y] = toScreen(v, g.player.x, g.player.y);
  const u = v.scale;
  const k = calm ? 1 : Math.min(1, age / 0.45);
  const ease = 1 - (1 - k) ** 3;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const R = (900 - 730 * ease) * u;
  const dark = ctx.createRadialGradient(x, y, R * 0.55, x, y, R);
  dark.addColorStop(0, "rgba(16,10,46,0)");
  dark.addColorStop(1, `rgba(16,10,46,${(0.8 * ease * dim).toFixed(3)})`);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, w, h);
  between?.();
  const r = g.player.radius * u * (1 + 0.45 * ease);
  const hop = calm ? 0 : Math.sin(Math.min(1, age / 0.42) * Math.PI) * 74 * u;
  groundShadow(ctx, x, y + r * 0.98, r * 1.1, r * 0.32);
  ctx.save();
  ctx.translate(x, y - hop);
  ctx.rotate(1.35 * ease);
  drawHero(ctx, g.player.charId, 0, 0, r, 1, 0, 0);
  ctx.restore();
  // 머리 위를 도는 별 셋
  if (k > 0.6)
    for (let q = 0; q < 3; q++) {
      const a = (q / 3) * Math.PI * 2 + (calm ? 0.5 : age * 5);
      ctx.fillStyle = "#ffe14d";
      starShape(ctx, x + Math.cos(a) * r * 1.3, y - hop - r * 1.5 + Math.sin(a) * r * 0.32, 9 * u, a);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2 * u;
      ctx.stroke();
    }
  const t = calm ? 1 : Math.max(0, Math.min(1, (age - 0.2) / 0.22));
  if (t > 0 && label) {
    ctx.save();
    ctx.globalAlpha = t;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(58 * u * (1 + 0.6 * (1 - t) ** 2))}px "Bagel Fat One", Jua, sans-serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 11 * u;
    ctx.strokeStyle = INK;
    // 화면 위 끝에서 쓰러지면 글은 아래에
    const ty = y - r * 1.5 < 170 * u ? y + r + 92 * u : y - r - 104 * u;
    const half = ctx.measureText(label).width / 2 + 20 * u;
    const tx = Math.max(half, Math.min(w - half, x));
    ctx.strokeText(label, tx, ty);
    ctx.fillStyle = "#ff8fa3";
    ctx.fillText(label, tx, ty);
    ctx.restore();
  }
}

/**
 * 마지막에 닿은 방울: 쓰러지는 동안 '이것에 맞았다'가 보이게 테를 두른다. 주변의 어둠 위로 방울도 다시 그린다.
 * 누운 주인공이 그 방울을 덮으므로, 닿은 쪽으로 톡 튕겨 나와 옆에 선다 (그림만. 자리는 그대로).
 */
export function drawCulprit(ctx: CanvasRenderingContext2D, g: Game, v: View, e: Enemy, age: number, calm: boolean, time: number): void {
  const p = g.player;
  const d = Math.hypot(e.x - p.x, e.y - p.y);
  const need = p.radius * 1.95 + e.radius + 14;
  const go = calm ? 1 : 1 - (1 - Math.min(1, age / 0.24)) ** 3;
  const [dx, dy] = d > 1 ? [(e.x - p.x) / d, (e.y - p.y) / d] : [1, 0];
  const far = Math.max(d, d + (need - d) * go);
  const at = { ...e, x: p.x + dx * far, y: p.y + dy * far };
  // 화면 밖에서 공격한 대장: 그쪽 가장자리에 작게 세운다 (아래 표시와 위쪽 시계는 비킨다)
  {
    const hw = ctx.canvas.width / v.scale / 2;
    const hh = ctx.canvas.height / v.scale / 2;
    const out = Math.abs(at.x - v.camX) > hw - e.radius * 0.3 || Math.abs(at.y - v.camY) > hh - e.radius * 0.3;
    if (out) {
      at.radius = Math.min(e.radius, 30);
      const m = at.radius + 34;
      at.x = Math.max(v.camX - hw + m, Math.min(v.camX + hw - m, at.x));
      at.y = Math.max(v.camY - hh + m + 46, Math.min(v.camY + hh - m - 96, at.y));
    }
  }
  const [x, y] = toScreen(v, at.x, at.y);
  const u = v.scale;
  const k = calm ? 1 : Math.min(1, age / 0.16);
  const fade = Math.max(0, Math.min(1, (0.95 - age) / 0.2));
  drawEnemy(ctx, v, at, time);
  if (fade <= 0 && !calm) return;
  ctx.save();
  ctx.globalAlpha = calm ? 1 : fade;
  const r = (at.radius + 9) * u * (1 + 0.9 * (1 - k) ** 2);
  for (const [lw, col] of [[10, INK], [5.5, "#ff5a6e"], [2, "#ffd9de"]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw * u;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 바깥에서 안을 가리키는 세모 셋 (색에만 기대지 않는다)
  for (let q = 0; q < 3; q++) {
    const a = -Math.PI / 2 + (q / 3) * Math.PI * 2;
    const tip = (d: number, b: number): [number, number] => [x + Math.cos(a) * d - Math.sin(a) * b, y + Math.sin(a) * d + Math.cos(a) * b];
    ctx.beginPath();
    ctx.moveTo(...tip(r + 6 * u, 0));
    ctx.lineTo(...tip(r + 20 * u, 9 * u));
    ctx.lineTo(...tip(r + 20 * u, -9 * u));
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5 * u;
    ctx.stroke();
    ctx.fillStyle = "#ff5a6e";
    ctx.fill();
  }
  ctx.restore();
}

/** 주인공 발밑의 옅은 빛: 어두운 바닥과 색 줄기 속에서도 눈이 먼저 가게 */
function heroPool(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  if (lowFx) return;
  const R = r * 3.1;
  const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, R);
  g.addColorStop(0, "rgba(255,244,204,0.37)");
  g.addColorStop(0.45, "rgba(255,244,204,0.16)");
  g.addColorStop(1, "rgba(255,248,214,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
}

/** 아직 못 만난 친구의 그림자 (윤곽만 남긴 짙은 보라) */
const shadeCache = new Map<string, HTMLCanvasElement>();
function shaded(id: string, art: HTMLImageElement | HTMLCanvasElement): HTMLImageElement | HTMLCanvasElement {
  let c = shadeCache.get(id);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = art instanceof HTMLImageElement ? art.naturalWidth : art.width;
  c.height = art instanceof HTMLImageElement ? art.naturalHeight : art.height;
  const cx = c.getContext("2d");
  if (!cx) return art;
  // 어두운 언덕에 묻히지 않게 옅은 테를 먼저 두른다
  const e = c.width * 0.014;
  for (let k = 0; k < 12; k++) cx.drawImage(art, Math.cos((k / 6) * Math.PI) * e, Math.sin((k / 6) * Math.PI) * e);
  cx.globalCompositeOperation = "source-in";
  cx.fillStyle = "#8f7de0";
  cx.fillRect(0, 0, c.width, c.height);
  cx.globalCompositeOperation = "source-over";
  const body = document.createElement("canvas");
  body.width = c.width;
  body.height = c.height;
  const bx = body.getContext("2d");
  if (bx) {
    bx.drawImage(art, 0, 0);
    bx.globalCompositeOperation = "source-in";
    bx.fillStyle = "#2a1f63";
    bx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(body, 0, 0);
  }
  shadeCache.set(id, c);
  return c;
}

/** 제목 화면 한쪽에 서는 친구 수와 자리 간격 (캔버스 px). 팡 쇼가 공 던지는 친구를 찾을 때도 쓴다 */
export function menuSpots(room: number, u: number): { side: number; gap: number } {
  const side = Math.min(4, Math.floor((room - 16 * u) / (96 * u)));
  return { side, gap: side > 0 ? (room - 16 * u) / side : 0 };
}
/**
 * 제목 화면에서 뛰노는 친구들: 메뉴 판 양옆의 언덕에 서서 저마다 다른 때에 깡충 뛴다. 안쪽(판 쪽)을 본다.
 * room은 판 옆의 빈 폭(캔버스 px). 자리가 모자라면 덜 세우고, 폰 세로처럼 아예 없으면 그리지 않는다.
 */
export function drawMenuHeroes(ctx: CanvasRenderingContext2D, cast: readonly { id: string; skin: boolean; shy?: boolean }[], room: number, crowded: boolean, time: number, calm: boolean, cheer: readonly [number, number] = [0, 0]): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const u = Math.min(w, h) / 720;
  const r = 35 * u;
  const { side, gap } = menuSpots(room, u);
  if (side <= 0) return;
  // 언덕에 다른 장식이 서 있으면 판에 가까운 안쪽 자리에 하나씩만
  cast.slice(0, (crowded ? 1 : side) * 2).forEach(({ id, skin, shy }, i) => {
    const plain = ART.heroes[id] ?? placeholderHero(id);
    if (!plain || (plain instanceof HTMLImageElement && !ready(plain))) return;
    // 왼쪽·오른쪽 번갈아, 바깥쪽 언덕부터
    const left = i % 2 === 0;
    const slot = crowded ? side - 1 : Math.floor(i / 2);
    // 그림자 친구는 뛰지 않고 가만히 지켜본다
    const beat = calm || shy ? 0.9 : (time / (1.7 + ((i * 0.37) % 0.9)) + i * 0.29) % 1;
    // 앞 3할은 뛰고, 내려앉으며 납작해졌다가 돌아온다
    // 팡 쇼가 터지면 그쪽 친구들이 한꺼번에 뛰어오른다
    const joy = shy ? 0 : cheer[left ? 0 : 1];
    const jump = Math.max(beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) : 0, joy * (0.85 + 0.25 * ((i * 0.37) % 1)));
    const land = beat >= 0.3 && beat < 0.45 ? Math.sin(((beat - 0.3) / 0.15) * Math.PI) * 0.13 : 0;
    const x0 = 16 * u + gap * (slot + 0.5);
    const x = left ? x0 : w - x0;
    const foot = h - (slot % 2 ? 15 : 34) * u;
    groundShadow(ctx, x, foot, r * (1.05 - 0.35 * jump), r * (0.3 - 0.1 * jump));
    ctx.save();
    ctx.translate(x, foot - jump * 40 * u);
    ctx.scale((1 + land - jump * 0.05) * (left ? 1 : -1), 1 - land + jump * 0.06);
    const art = shy ? shaded(id, plain) : skin ? skinned(id, plain) : plain;
    if (art instanceof HTMLCanvasElement) ctx.imageSmoothingQuality = "high";
    sprite(ctx, art, 0, -r, (r * HERO_ART.w) / HERO_ART.r, HERO_ART.cx / HERO_ART.w, HERO_ART.cy / HERO_ART.w);
    if (shy) {
      // 어둠 속의 눈 두 개: 저마다 다른 때에 깜빡인다
      const blink = !calm && (time / 3.1 + i * 0.41) % 1 > 0.95 ? 0.12 : 1;
      ctx.fillStyle = "#fff1d6";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(r * 0.11 + s * r * 0.29, -r * 0.92, r * 0.1, r * 0.16 * blink, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else heroFace(ctx, r, 0.7, 0);
    ctx.restore();
  });
}

/** 땅에 선 캐릭터 하나 (축하 장면). jump 0~1이면 높이 rise만큼 뛰고, look의 부호가 보는 쪽 */
export function drawStander(ctx: CanvasRenderingContext2D, id: string, skin: boolean, x: number, foot: number, r: number, jump: number, look: number, rise: number, sad = false): void {
  const plain = ART.heroes[id] ?? placeholderHero(id);
  if (!plain || (plain instanceof HTMLImageElement && !ready(plain))) return;
  groundShadow(ctx, x, foot, r * (1.05 - 0.35 * jump), r * (0.3 - 0.1 * jump));
  ctx.save();
  ctx.translate(x, foot - jump * rise);
  ctx.scale((1 - jump * 0.05) * (look < 0 ? -1 : 1), 1 + jump * 0.06);
  const art = skin ? skinned(id, plain) : plain;
  if (art instanceof HTMLCanvasElement) ctx.imageSmoothingQuality = "high";
  sprite(ctx, art, 0, -r, (r * HERO_ART.w) / HERO_ART.r, HERO_ART.cx / HERO_ART.w, HERO_ART.cy / HERO_ART.w);
  heroFace(ctx, r, 0.7, 0, sad);
  ctx.restore();
}

/**
 * 메뉴 배경: 방울 나라의 밤 그림(web/art/menu.avif)을 화면에 꽉 차게 깔고, 반짝이는 별만 매 프레임 그린다.
 */
export function drawMenuBackdrop(ctx: CanvasRenderingContext2D, time: number, night = false): void {
  // 꾸미기 장식은 부른 쪽이 이 뒤에 덧그린다 (web/decor.ts)
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const img = ART.menu;
  if (ready(img)) {
    // 비율을 지키며 화면을 덮는다 (넘치는 쪽은 가운데 기준으로 잘라 낸다)
    const k = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const sw = cw / k;
    const sh = ch / k;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, cw, ch);
  } else {
    ctx.fillStyle = "#0b0d2a";
    ctx.fillRect(0, 0, cw, ch);
  }
  const u = Math.min(cw, ch) / 720;
  if (night) {
    // 끝없는 밤: 한층 깊어진 하늘에 금빛 별, 이따금 지나가는 별똥별
    const deep = ctx.createLinearGradient(0, 0, 0, ch);
    deep.addColorStop(0, "rgba(5,4,26,0.72)");
    deep.addColorStop(1, "rgba(14,8,44,0.5)");
    ctx.fillStyle = deep;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#ffe6a0";
    for (let i = 0; i < 34; i++) {
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 0.9 + i * 1.7));
      ctx.beginPath();
      ctx.arc(((i * 0.6180339) % 1) * cw, ((i * 0.3819) % 0.62) * ch, (1 + (i % 4) * 0.5) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    const s = (time % 7) / 1.1;
    if (s < 1) {
      const x = cw * (0.15 + 0.5 * s);
      const y = ch * (0.06 + 0.22 * s);
      const trail = ctx.createLinearGradient(x, y, x - 150 * u, y - 37 * u);
      trail.addColorStop(0, "rgba(255,240,190,0.95)");
      trail.addColorStop(1, "rgba(255,240,190,0)");
      ctx.globalAlpha = Math.sin(s * Math.PI);
      ctx.strokeStyle = trail;
      ctx.lineWidth = 3 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 150 * u, y - 37 * u);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // 반짝이는 별 (네 갈래)
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 16; i++) {
    const sx = (i * 331.7 + 60) % cw;
    const sy = (i * 149.3 + 30) % (ch * 0.7);
    const tw = 0.5 + 0.5 * Math.sin(time * (1.2 + (i % 4) * 0.5) + i * 1.7);
    const r = (3 + (i % 3) * 2) * u * (0.6 + 0.4 * tw);
    ctx.globalAlpha = 0.25 + 0.6 * tw;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const d = k % 2 ? r * 0.3 : r;
      ctx.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * 자석 막대사탕이 끌어당기는 범위. 같은 색 원이 겹치면 한 덩어리로 칠하고 바깥 테두리만 긋는다
 * (따로 칠하면 겹칠수록 짙어지고 점선이 얽혀 그 안의 방울이 묻혔다).
 */
function drawTotemRange(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  for (const color of new Set(g.totems.map((t) => t.color))) {
    const all = g.totems.filter((t) => t.color === color).map((t) => ({ p: toScreen(v, t.x, t.y), r: t.radius * v.scale }));
    if (!lowFx) {
      ctx.fillStyle = PALETTE[color] + "14";
      ctx.beginPath();
      for (const { p, r } of all) {
        ctx.moveTo(p[0] + r, p[1]);
        ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE[color] + "78";
    ctx.lineWidth = 1.8 * v.scale;
    ctx.beginPath();
    for (const me of all) {
      const n = Math.max(24, Math.round((me.r * Math.PI * 2) / (15 * v.scale)));
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2;
        const b = a + ((Math.PI * 2) / n) * 0.55;
        const mx = me.p[0] + Math.cos(a) * me.r;
        const my = me.p[1] + Math.sin(a) * me.r;
        if (all.some((o) => o !== me && Math.hypot(mx - o.p[0], my - o.p[1]) < o.r - 1)) continue;
        ctx.moveTo(mx, my);
        ctx.arc(me.p[0], me.p[1], me.r, a, b);
      }
    }
    ctx.stroke();
  }
}

/** 넓은 고리(무기가 닿는 범위, 큰 축하)는 방울 위가 아니라 바닥에 그린다 */
const wideRing = (f: Fx): boolean => f.kind === "ring" && (f.radius ?? 60) > 110;
/** 방울 아래의 효과: 넓은 고리, 박수 고리, 터진 자리의 색 번짐 */
function drawUnderFx(ctx: CanvasRenderingContext2D, v: View, fx: Fx[]): void {
  const u = v.scale;
  for (const f of fx) {
    if (f.t < 0 || (f.kind !== "ring" && f.kind !== "splat" && f.kind !== "clap")) continue;
    const [x, y] = toScreen(v, f.x, f.y);
    const k = f.t / f.life;
    if (f.kind === "clap") drawClapRing(ctx, x, y, (f.radius ?? 100) * u, k, u);
    else if (f.kind === "splat") {
      if (lowFx) continue;
      // 물감이 튄 자국: 확 번졌다가 금방 사라진다 (옅은 노랑은 보라 바닥에서 흙빛이 되어 오래 두지 않는다)
      const r = (f.radius ?? 40) * u * Math.min(1, 0.55 + k * 5);
      ctx.globalAlpha = 0.6 * (1 - k) ** 2.6;
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = f.color;
      ctx.beginPath();
      for (let q = 0; q <= 28; q++) {
        const a = (q / 28) * Math.PI * 2;
        const d = r * (0.8 + 0.13 * Math.sin(a * 5 + f.x) + 0.1 * Math.sin(a * 9 + f.y));
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      for (let q = 0; q < 5; q++) {
        const a = q * 1.26 + f.x;
        const px = x + Math.cos(a) * r * 1.18;
        const py = y + Math.sin(a) * r * 1.18;
        ctx.moveTo(px + r * 0.12, py);
        ctx.arc(px, py, r * (0.07 + (q % 3) * 0.03), 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    } else if (wideRing(f)) {
      // 범위는 가장자리가 퍼지는 순간에만 읽히면 된다: 선은 가늘게, 안쪽으로 스러지는 옅은 띠
      const rr = (f.radius ?? 60) * u * (0.3 + 0.7 * k);
      ctx.globalAlpha = (1 - k) * 0.6;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.6 * u * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.stroke();
      if (!lowFx) {
        ctx.globalAlpha = (1 - k) * 0.12;
        ctx.lineWidth = 22 * u * (1 - k * 0.5);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, rr - 11 * u), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** 큰 연쇄와 대장 처치 때 화면 가장자리에 잠깐 번지는 빛. power는 남은 세기(0~1). 부른 쪽이 효과·움직임 줄이기면 부르지 않는다 */
export function drawEdgeLight(ctx: CanvasRenderingContext2D, colors: readonly string[], power: number): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const d = Math.min(w, h) * 0.1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, power);
  // 빛은 더해지게
  ctx.globalCompositeOperation = "screen";
  for (const [x0, y0, x1, y1, rx, ry, rw, rh, c] of [
    [0, 0, 0, d, 0, 0, w, d, 0],
    [0, h, 0, h - d, 0, h - d, w, d, 1],
    [0, 0, d, 0, 0, 0, d, h, 2],
    [w, 0, w - d, 0, w - d, 0, d, h, 3],
  ] as const) {
    const col = colors[c % colors.length]!;
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, col);
    gr.addColorStop(1, `${col}00`);
    ctx.fillStyle = gr;
    ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.restore();
}

/** 빛살(큰 연쇄·3쿠션·보스 처치): 바닥에 깔아 방울·예고·주인공·조준선이 그 위에 또렷하게 남는다 */
/** 움직임 줄이기면 빛살이 돌지 않는다 */
const STILL = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
function drawRays(ctx: CanvasRenderingContext2D, v: View, fx: Fx[]): void {
  if (lowFx) return;
  for (const f of fx) {
    if (f.kind !== "rays" || f.t < 0) continue;
    const [x, y] = toScreen(v, f.x, f.y);
    const k = f.t / f.life;
    // 빛살: 길고 짧은 살이 번갈아 돌며 뻗었다가 스러진다
    const reach = (f.radius ?? 160) * v.scale * Math.min(1, 0.35 + k * 3.2);
    const g2 = ctx.createRadialGradient(x, y, reach * 0.06, x, y, reach);
    g2.addColorStop(0, mix(f.color, "#ffffff", 0.6));
    g2.addColorStop(0.35, `${f.color}b0`);
    g2.addColorStop(1, `${f.color}00`);
    // 넓은 것은 판을 가리지 않게 옅게
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.8) * ((f.radius ?? 160) > 250 ? 0.55 : 0.8);
    ctx.fillStyle = g2;
    const turn = STILL?.matches ? 0 : f.t * 0.9;
    ctx.beginPath();
    for (let q = 0; q < 14; q++) {
      const a = turn + (q / 14) * Math.PI * 2;
      const d = reach * (q % 2 ? 0.68 : 1);
      const h = q % 2 ? 0.07 : 0.11;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a - h) * d, y + Math.sin(a - h) * d);
      ctx.lineTo(x + Math.cos(a + h) * d, y + Math.sin(a + h) * d);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** 튀어나오는 글이 비켜 갈 가로 띠 (캔버스 픽셀의 위·아래): 위쪽 HUD, 배너, 연쇄 총합 */
let textZones: readonly (readonly [number, number])[] = [];
export function setTextZones(z: readonly (readonly [number, number])[]): void {
  textZones = z;
}
/** 글이 내려갈 수 있는 끝 (캔버스 픽셀): 아래의 경험치 줄과 무기 줄 위. 큰 연쇄 글이 무기 줄에 겹쳐 둘 다 안 읽혔다 */
let textFloor = 1e9;
export function setTextFloor(y: number): void {
  textFloor = y;
}
/** 이번 프레임에 놓은 글 자리 [왼쪽, 위, 오른쪽, 아래] */
const placedText: [number, number, number, number][] = [];
/** 점검용: 이번 프레임의 글 상자들과, 글에 가운데가 가려진 방울 수 */
export function textLoad(g: Game, v: View): { boxes: readonly (readonly number[])[]; hidden: number } {
  const hidden = g.enemies.filter((e) => {
    const [x, y] = toScreen(v, e.x, e.y);
    return !e.dead && placedText.some(([l, a, r, b]) => x > l && x < r && y > a && y < b);
  }).length;
  return { boxes: placedText, hidden };
}

export function drawWorld(ctx: CanvasRenderingContext2D, g: Game, v: View, fx: Fx[], time: number, aim: Aim | null = null): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const [ax, ay] = toScreen(v, 0, 0);
  const [bx, by] = toScreen(v, g.arena.w, g.arena.h);
  // 바깥 어둠은 울타리 밖 띠만 칠한다 (예전에는 화면 전체를 먼저 칠했다: 폰에서는 캔버스 픽셀이 병목이라 전체 칠하기 한 번이 크다)
  ctx.fillStyle = OUTSIDE;
  if (ay > 0) ctx.fillRect(0, 0, cw, Math.ceil(ay));
  if (by < ch) ctx.fillRect(0, Math.floor(by), cw, ch - Math.floor(by));
  if (ax > 0) ctx.fillRect(0, 0, Math.ceil(ax), ch);
  if (bx < cw) ctx.fillRect(Math.floor(bx), 0, cw - Math.floor(bx), ch);
  const theme = floorTheme(stageNo(g));
  const grass = grassImage(g.arena.w, g.arena.h, v.scale, g.stage?.night ?? 0, stageNo(g));
  if (grass) {
    // 미리 그려 둔 바닥에서 보이는 부분만 복사
    const k = grass.rs / v.scale;
    const dx = Math.max(0, Math.round(ax));
    const dy = Math.max(0, Math.round(ay));
    const dw = Math.min(cw, Math.round(bx)) - dx;
    const dh = Math.min(ch, Math.round(by)) - dy;
    if (dw > 0 && dh > 0) ctx.drawImage(grass.canvas, ...floorBlit(ax, ay, dx, dy, dw, dh, k, grass.canvas.width, grass.canvas.height), dx, dy, dw, dh);
  } else {
    ctx.fillStyle = GRASS_A;
    ctx.fillRect(ax, ay, bx - ax, by - ay);
  }
  drawNight(ctx, g, ax, ay, bx - ax, by - ay, v.scale, time, !!grass);
  drawFireflies(ctx, g, ax, ay, v.scale);
  // 울타리
  const [FENCE, FENCE_LIGHT, FENCE_DARK] = FENCES[Math.min(FENCES.length - 1, theme)]!;
  // 사탕 벽돌 테두리: 남색 외곽 + 분홍 벽돌 + 벽돌 이음매 + 바깥쪽 밝은 줄
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15 * v.scale;
  ctx.strokeRect(ax, ay, bx - ax, by - ay);
  ctx.strokeStyle = FENCE;
  ctx.lineWidth = 10 * v.scale;
  ctx.strokeRect(ax, ay, bx - ax, by - ay);
  ctx.strokeStyle = FENCE_DARK;
  ctx.setLineDash([3 * v.scale, 29 * v.scale]);
  ctx.strokeRect(ax, ay, bx - ax, by - ay);
  ctx.setLineDash([]);
  ctx.strokeStyle = FENCE_LIGHT;
  ctx.lineWidth = 2 * v.scale;
  ctx.strokeRect(ax - 2.5 * v.scale, ay - 2.5 * v.scale, bx - ax + 5 * v.scale, by - ay + 5 * v.scale);
  ctx.lineJoin = "miter";
  // 모서리 기둥: 알사탕 네 알
  for (const [px, py] of [[ax, ay], [bx, ay], [ax, by], [bx, by]] as const) {
    if (px < -30 * v.scale || py < -30 * v.scale || px > cw + 30 * v.scale || py > ch + 30 * v.scale) continue;
    sprite(ctx, ART.post, px, py, 34 * v.scale);
  }

  // 포도 젤리 길 (맵 기믹)
  if (g.stage?.streams) drawJelly(ctx, g.stage.streams, g.arena.w, v.scale, ax, ay, time, lowFx, g.player.dead ? g.enemies : [{ x: g.player.x, y: g.player.y, radius: g.player.radius * 1.5 }, ...g.enemies]);
  // 보스 등장 연출은 바닥에: 방울·예고·주인공을 덮지 않는다
  drawBossIntro(ctx, v.scale);
  // 바위 (맵 기믹)
  for (const rk of g.stage?.rocks ?? []) {
    const [x, y] = toScreen(v, rk.x, rk.y);
    if (rk.bumper) {
      // 꽃 범퍼 그림: 숨 쉬듯 살짝 커졌다 작아지며 천천히 돈다
      const pr = rk.r * (1 + 0.035 * Math.sin(time * 3 + rk.x)) * v.scale;
      groundShadow(ctx, x + 3 * v.scale, y + pr * 0.55, pr * 1.05, pr * 0.6);
      if (ready(ART.bumper)) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 0.6);
        sprite(ctx, ART.bumper, 0, 0, pr * 2.6);
        ctx.restore();
      }
      continue;
    }
    // 블록 그림: 각진 보석 블록 (충돌은 원이라 원에 거의 맞는 팔각형. 방울과 헷갈리지 않게 각지게)
    const R = rk.r * v.scale;
    groundShadow(ctx, x + R * 0.1, y + R * 0.62, R * 1.12, R * 0.62);
    sprite(ctx, ART.block, x, y, R * 2.48, 0.5, 0.527);
  }
  // 토템 범위
  drawTotemRange(ctx, g, v);
  for (const t of g.totems) {
    const [x, y] = toScreen(v, t.x, t.y);
    if (t.paintRate) {
      // 색 웅덩이: 안이 물감으로 가득 찬 얼룩 (막대 없이). 사라지기 전에 옅어진다
      const R = t.radius * v.scale * (lowFx ? 0.4 : 0.9);
      const fade = Math.min(1, t.t / 0.6);
      // 물감 얼룩: 울퉁불퉁한 둘레와 튄 방울, 왼쪽 위 윤기
      const blob = (k: number): void => {
        ctx.beginPath();
        for (let q = 0; q <= 48; q++) {
          const a = (q / 48) * Math.PI * 2;
          const d = R * k * (0.9 + 0.055 * Math.sin(a * 5 + t.x) + 0.045 * Math.sin(a * 8 - t.y + time * 0.8));
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        }
        ctx.closePath();
      };
      ctx.globalAlpha = fade * 0.48;
      ctx.fillStyle = mix(PALETTE[t.color], INK, 0.45);
      blob(1);
      ctx.fill();
      ctx.fillStyle = PALETTE[t.color];
      blob(0.93);
      ctx.fill();
      if (!lowFx) {
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineCap = "round";
        ctx.lineWidth = 4 * v.scale;
        ctx.beginPath();
        ctx.arc(x, y, R * 0.68, Math.PI * 1.08, Math.PI * 1.36);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = k * 1.7 + t.x;
          const pop = (time * 0.7 + k * 0.29) % 1;
          ctx.globalAlpha = fade * (1 - pop) * 0.8;
          ctx.lineWidth = 1.8 * v.scale;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5, R * (0.03 + 0.09 * pop), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      // 어느 색으로 물드는지: 가운데 모양 표식
      glyph(ctx, t.color, x, y, Math.max(10, t.radius * 0.3) * v.scale);
      continue;
    }
    // 자석 막대사탕: 크림색 막대 위에 색 사탕 (남색 외곽선)
    const u = v.scale;
    const cy = y - 28 * u;
    groundShadow(ctx, x, y + 9 * u, 13 * u, 4.5 * u);
    ctx.lineCap = "round";
    for (const [col, w] of [[INK, 11], ["#fff3d6", 6.4], ["#e3c48f", 1.8]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w * u;
      ctx.beginPath();
      ctx.moveTo(x + (w < 3 ? 2 * u : 0), cy + 12 * u);
      ctx.lineTo(x + (w < 3 ? 2 * u : 0), y + 7 * u);
      ctx.stroke();
    }
    const cr = 15 * u;
    if (!drawBubble(ctx, t.color, x, cy, cr, "plain")) {
      ctx.fillStyle = PALETTE[t.color];
      ctx.beginPath();
      ctx.arc(x, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    // 사탕의 소용돌이와 색 표식
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    for (let q = 4; q <= 16; q++) {
      const a = time * 1.5 + q * 0.5;
      const d = (q / 16) * 11.5 * u;
      ctx.lineTo(x + Math.cos(a) * d, cy + Math.sin(a) * d);
    }
    ctx.stroke();
    glyph(ctx, t.color, x, cy, 11 * u);
    // 나비 리본
    ctx.fillStyle = "#ff86c8";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * u;
    ctx.lineJoin = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, cy + 17 * u);
      ctx.lineTo(x + s * 11 * u, cy + 12 * u);
      ctx.lineTo(x + s * 11 * u, cy + 22 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, cy + 17 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  drawFlowers(ctx, g, v, time);
  // 폭죽 통: 터질 범위(점선)와 도화선. 터지기 직전에는 깜빡인다
  for (const f of g.effects) {
    if (f.kind !== "cracker" || f.total < 0.6) continue;
    const [x, y] = toScreen(v, f.x, f.y);
    const u = v.scale;
    const left = Math.max(0, Math.min(1, f.t / f.total));
    ctx.strokeStyle = "rgba(255,159,67,0.6)";
    ctx.lineWidth = 2 * u;
    ctx.setLineDash([6 * u, 8 * u]);
    ctx.beginPath();
    ctx.arc(x, y, f.radius * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    groundShadow(ctx, x, y + 14 * u, 15 * u, 5 * u);
    // 통 그림: 터지기 직전에는 빠르게 부풀었다 줄고 하얗게 번쩍인다
    const hot = left < 0.3;
    const kw = 44 * u * (hot ? 1 + 0.09 * Math.sin(time * 40) : 1);
    sprite(ctx, ART.keg, x, y, kw, 0.5, 0.56);
    if (hot && Math.floor(time * 16) % 2) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, kw * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 심지 끝 불꽃: 그림의 심지를 따라 타 내려간다
    fuseSpark(ctx, x + kw * 0.08 * left, y - kw * (0.31 + 0.13 * left), 5 * u, time);
  }
  // 반사벽: 공과 날아온 양이 튕기는 단단한 쿠션 (캐릭터는 지나간다). 어두운 테두리 + 밝은 면 + 양끝 기둥
  for (const w of g.walls) {
    const [x1, y1] = toScreen(v, w.x1, w.y1);
    const [x2, y2] = toScreen(v, w.x2, w.y2);
    const core = w.carried ? "#ffe14d" : w.boost > 1 ? "#ff9f43" : "#7ee8ff";
    // 사라지기 0.5초 전부터 깜빡인다 (언제 공 길이 열리는지 보이게)
    ctx.globalAlpha = w.carried ? 1 : w.t < 0.5 ? (Math.floor(w.t * 12) % 2 === 0 ? 0.25 : 0.9) : 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14 * v.scale;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = 8 * v.scale;
    ctx.stroke();
    // 사탕 줄무늬 + 윗면 윤기
    ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(255,255,255,0.62)";
    ctx.setLineDash([7 * v.scale, 10 * v.scale]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = "round";
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    // 윤기는 늘 위쪽(또는 왼쪽) 옆면에
    const side = Math.abs(x2 - x1) > Math.abs(y2 - y1) ? Math.sign(x2 - x1) : -Math.sign(y2 - y1);
    const nx = ((y2 - y1) / d) * side * 2 * v.scale;
    const ny = (-(x2 - x1) / d) * side * 2 * v.scale;
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.8 * v.scale;
    ctx.beginPath();
    ctx.moveTo(x1 + nx, y1 + ny);
    ctx.lineTo(x2 + nx, y2 + ny);
    ctx.stroke();
    // 양끝: 알사탕 마개
    for (const [qx, qy] of [[x1, y1], [x2, y2]] as const) {
      ctx.fillStyle = core;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3 * v.scale;
      ctx.beginPath();
      ctx.arc(qx, qy, 8 * v.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(qx - 2.6 * v.scale, qy - 2.8 * v.scale, 2.2 * v.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // 바닥 아이템
  // 회복 아이템: 체리 한 쌍 (데이터 이름은 milks 그대로)
  const drop = cherryHeight(g, lowFx);
  for (const m of g.milks) {
    const u = v.scale;
    const [x, y0] = toScreen(v, m.x, m.y);
    groundShadow(ctx, x, y0 + 12 * u, 11 * u, 3.5 * u);
    sprite(ctx, ART.cherry, x, y0 + Math.sin(time * 3 + m.x) * 1.5 * u - drop * u, 32 * u, 0.5, 0.55);
  }
  for (const gp of g.golds) {
    const [x, y0] = toScreen(v, gp.x, gp.y);
    if (x < -30 || x > cw + 30 || y0 < -30 || y0 > ch + 30) continue;
    ctx.globalAlpha = gp.t < 4 ? 0.5 + 0.5 * Math.sin(time * 12) : 1;
    const gr = (6 + Math.min(6, gp.amount)) * v.scale;
    groundShadow(ctx, x, y0 + gr * 1.05, gr * 0.9, gr * 0.3);
    sprite(ctx, ART.coin, x, y0 + Math.sin(time * 4 + gp.x * 0.05) * 1.5 * v.scale, gr * 2.56);
    ctx.globalAlpha = 1;
  }
  for (const b of g.bombs) {
    const [x, y] = toScreen(v, b.x, b.y);
    const u = v.scale;
    groundShadow(ctx, x, y + 12 * u, 12 * u, 4 * u);
    // 폭탄 그림 + 색 띠(어느 색 폭탄인지) + 타들어 가는 심지 불꽃
    sprite(ctx, ART.bomb, x, y, 34.3 * u, 0.5, 0.56);
    ctx.strokeStyle = PALETTE[b.color];
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    ctx.arc(x, y, 7.5 * u, 0, Math.PI * 2);
    ctx.stroke();
    // 색 띠만으로는 어느 색인지 알기 어려워 모양 표식도 얹는다
    glyph(ctx, b.color, x, y, 13 * u);
    fuseSpark(ctx, x + 14 * u, y - 15 * u, 4.2 * u, time + b.x);
  }
  for (const c of g.chests) {
    const [x, y0] = toScreen(v, c.x, c.y);
    const boss = c.kind === "boss";
    const s = (boss ? 22 : 16) * v.scale;
    const y = y0 + Math.sin(time * 3) * 2 * v.scale;
    // 뒤에서 도는 빛살 (여기 상자가 있다는 표시)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.8);
    const ray = ctx.createRadialGradient(0, 0, s * 0.4, 0, 0, s * 2.5);
    ray.addColorStop(0, `rgba(255,232,140,${0.5 + 0.14 * Math.sin(time * 6)})`);
    ray.addColorStop(1, "rgba(255,225,120,0)");
    ctx.fillStyle = ray;
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-s * 0.42, -s * 2.5);
      ctx.lineTo(s * 0.42, -s * 2.5);
      ctx.fill();
    }
    ctx.restore();
    groundShadow(ctx, x, y0 + s * 0.85, s * 1.1, s * 0.3);
    sprite(ctx, boss ? ART.chestBoss : ART.chest, x, y, s * 2.83, 0.5, 0.52);
  }

  drawSands(ctx, g, v, time);
  drawHops(ctx, g, v);
  drawRipples(ctx, g, v, time);
  drawRays(ctx, v, fx);
  drawUnderFx(ctx, v, fx);
  // 13스테이지의 회색 구름 바닥에서는 방울이 묻힌다: 밑에 어두운 그림자와 가는 밝은 테를 먼저 다 깐다 (옆 방울과 무리의 빛을 덮지 않게 그보다 먼저)
  if (floorLook(stageNo(g)) === 13) {
    const art = liftArt();
    for (const e of g.enemies) {
      if (e.dead || e.rank !== "normal" || e === hiddenEnemy) continue;
      const [x, y] = toScreen(v, e.x, e.y);
      const q = e.radius * v.scale * LIFT_REACH;
      if (x > -q && y > -q && x < cw + q && y < ch + q) ctx.drawImage(art, x - q, y - q, q * 2, q * 2);
    }
  }
  // 지금 공으로 터뜨릴 수 있는 무리: 바닥에 빛
  if (aim && aim.ready.size > 0) {
    ctx.fillStyle = `rgba(255,243,196,${0.22 + 0.12 * Math.sin(time * 8)})`;
    for (const e of g.enemies) {
      if (!aim.ready.has(e.id)) continue;
      const [x, y] = toScreen(v, e.x, e.y);
      ctx.beginPath();
      ctx.arc(x, y, (e.radius + 9) * v.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 소동: 종류마다 다른 바닥 효과. 공격 예고와 방울은 이 위에 그려 어두워지거나 가려지지 않는다
  drawCommotionFloor(ctx, g, v, time, lowFx, [ax, ay, bx, by], (x, y) => toScreen(v, x, y));
  // 바닥 경고는 적 아래, 탄은 적 위에 (drawHazards가 둘 다 그리므로 경고 먼저)
  drawAltar(ctx, g, v, time);
  drawHazards(ctx, g, v, time);
  if (!g.player.dead) heroPool(ctx, ...toScreen(v, g.player.x, g.player.y), g.player.radius * v.scale);
  // 적 (보스는 맨 위에)
  // 화면 밖 적은 건너뛴다 (폰 세로 화면은 경기장의 1/3쯤만 보인다). 잔상·가시·표식이 닿는 여유를 두어 보이는 것은 그대로
  const onScreen = (e: Enemy): boolean => {
    const [x, y] = toScreen(v, e.x, e.y);
    const m = (e.radius * 2.2 + 40 + Math.hypot(e.vx, e.vy) * 0.06) * v.scale;
    return x > -m && y > -m && x < cw + m && y < ch + m;
  };
  // 팡 반짝이(꾸미기)는 방울 아래에 깐다: 살아 있는 방울과 공을 덮지 않게
  if (!lowFx) for (const f of fx) if (f.kind === "shape" && f.t >= 0) drawSparkle(ctx, f, ...toScreen(v, f.x, f.y), v.scale);
  // 바닥에 드리운 그림자: 없으니 방울이 바닥에 붙인 딱지 같았다. 날아가는 방울은 더 멀리, 작게 져서 떠 있는 것이 보인다
  for (const e of g.enemies) {
    if (e === hiddenEnemy || e.dead || !onScreen(e)) continue;
    const [x, y] = toScreen(v, e.x, e.y);
    const r = e.radius * v.scale;
    const up = e.state === "launched" ? 0.5 : 0;
    groundShadow(ctx, x + r * (0.12 + up * 0.5), y + r * (0.86 + up), r * (1.06 - up * 0.3), r * (0.44 - up * 0.16));
  }
  for (const e of g.enemies) if (e.rank === "normal" && e.trait !== "drum" && e.trait !== "gift" && onScreen(e)) drawEnemy(ctx, v, e, time);
  // 둥둥 방울은 무리 속에 묻히지 않게 다른 방울 위에. 범위 고리가 넓어 화면 밖에 있어도 그린다.
  // 북소리(main.ts drumSounds)와 북채가 맞게 판 시계로 그린다
  for (const e of g.drums) if (!e.dead) drawEnemy(ctx, v, e, g.time);
  // 선물 방울도 무리 위에
  const gift = g.gift?.state === "here" ? g.enemies.find((e) => e.id === g.gift!.id && !e.dead) : undefined;
  if (gift && onScreen(gift)) {
    giftScared = Math.hypot(gift.x - g.player.x, gift.y - g.player.y) < RULES.visits.gift.flee;
    drawGiftGlow(ctx, ...toScreen(v, gift.x, gift.y), gift.radius * v.scale, time);
    drawEnemy(ctx, v, gift, time);
    drawGiftMark(ctx, ...toScreen(v, gift.x, gift.y), gift.radius * v.scale, v.scale, time);
  }
  drawBursts(ctx, v, fx);
  for (const e of g.enemies) if (e.rank !== "normal") drawEnemy(ctx, v, e, time);
  drawWires(ctx, g, v, time);
  // 별가루: 비스듬히 떨어지는 별과 꼬리, 떨어질 자리의 작은 고리
  for (const f of g.effects) {
    if (f.kind !== "star") continue;
    const e = g.enemies.find((o) => o.id === f.id && !o.dead);
    const [x, y] = toScreen(v, e?.x ?? f.x, e?.y ?? f.y);
    const u = v.scale;
    const left = Math.max(0, Math.min(1, f.t / f.total));
    const sx = x - 120 * left * u;
    const sy = y - 250 * left * u;
    ctx.strokeStyle = `rgba(255,226,122,${0.9 - left * 0.6})`;
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.ellipse(x, y, (12 + 16 * left) * u, (12 + 16 * left) * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (!lowFx) {
      // 무지개빛 꼬리 셋
      ["#ff86c8", "#ffe14d", "#7ee8ff"].forEach((c, k) => {
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = c;
        ctx.lineCap = "round";
        ctx.lineWidth = (5 - k) * u;
        ctx.beginPath();
        ctx.moveTo(sx + (k - 1) * 4 * u, sy - (k - 1) * 2 * u);
        ctx.lineTo(sx - (26 - Math.abs(k - 1) * 8) * u + (k - 1) * 4 * u, sy - (54 - Math.abs(k - 1) * 16) * u - (k - 1) * 2 * u);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#ffe14d";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * u;
    ctx.lineJoin = "round";
    starShape(ctx, sx, sy, 18 * u, time * 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fffbe0";
    starShape(ctx, sx, sy, 8.5 * u, time * 7);
    ctx.fill();
  }
  // 별을 맞아 무지개가 된 방울: 머리 위 작은 별 (끝나기 직전에는 깜빡인다)
  for (const e of g.enemies) {
    if (!e.star || e.dead || (e.star.t < 0.8 && Math.floor(time * 10) % 2)) continue;
    const [x, y] = toScreen(v, e.x, e.y);
    ctx.fillStyle = "#fff4aa";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5 * v.scale;
    starShape(ctx, x, y - (e.radius + 7) * v.scale, 7 * v.scale, time * 2);
    ctx.fill();
    ctx.stroke();
  }
  drawYoyos(ctx, g, v, time);
  drawBankGauge(ctx, g, v, time);
  drawArmor(ctx, g, v, time);
  drawThread(ctx, g, v);
  drawChainHints(ctx, g, v, time);

  // 회오리 칼날: 지나간 자리에 바람 꼬리. 색 공 규칙에서 이번 바퀴 cap을 다 쓰면 무뎌져 흐려진다
  const p = g.player;
  for (const w of g.weapons) {
    // 짝꿍 방울(herd)도 동작 종류는 orbit이지만 칼날이 없다 (12/04: 아무 일도 안 하는 칼날이 캐릭터 둘레에 그려지던 것)
    if (w.def.behavior !== "orbit" || w.level.params.herd) continue;
    const radius = (w.level.params.radius ?? 80) * p.stats.area;
    const blades = w.level.params.blades ?? 1;
    const dull = (w.bite ?? 0) >= (w.level.params.cap ?? 3);
    const [cx, cy] = toScreen(v, p.x, p.y);
    for (let k = 0; k < blades; k++) {
      const a = (w.angle ?? 0) + (k / blades) * Math.PI * 2;
      // 바람 꼬리: 칼날에서 멀수록 가늘고 옅다
      const br = BLADE_RADIUS * p.stats.area * v.scale;
      const R = radius * v.scale;
      const tail = (len: number, w: number, alpha: number): void => {
        ctx.fillStyle = `rgba(200,240,255,${dull ? alpha * 0.4 : alpha})`;
        ctx.beginPath();
        for (let q = 0; q <= 12; q++) ctx.lineTo(cx + Math.cos(a - (len * q) / 12) * (R + (w * (12 - q)) / 12), cy + Math.sin(a - (len * q) / 12) * (R + (w * (12 - q)) / 12));
        for (let q = 11; q >= 0; q--) ctx.lineTo(cx + Math.cos(a - (len * q) / 12) * (R - (w * (12 - q)) / 12), cy + Math.sin(a - (len * q) / 12) * (R - (w * (12 - q)) / 12));
        ctx.fill();
      };
      tail(1, br * 0.42, 0.16);
      if (!lowFx) tail(0.7, br * 0.2, 0.26);
      const [x, y] = toScreen(v, p.x + Math.cos(a) * radius, p.y + Math.sin(a) * radius);
      ctx.save();
      ctx.globalAlpha = dull ? 0.35 : 0.9;
      ctx.translate(x, y);
      ctx.rotate(time * 13);
      sprite(ctx, ART.blade, 0, 0, br * 1.3);
      ctx.restore();
    }
  }

  // 짝꿍 방울: 무리 둘레를 도는 꼬마 도우미 (맡은 무리 색 리본), 무리와 이어 주는 점선, 지나간 자리에 작은 방울 꼬리
  for (const w of g.weapons) {
    for (const d of w.dogs ?? []) {
      const [dx, dy] = toScreen(v, d.x, d.y);
      const [cx, cy] = toScreen(v, d.cx, d.cy);
      ctx.setLineDash([4 * v.scale, 6 * v.scale]);
      ctx.strokeStyle = PALETTE[d.color] + "88";
      ctx.lineWidth = 2 * v.scale;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      const r = 12 * v.scale;
      // 도는 방향 (각이 커지는 쪽)의 반대편으로 방울 꼬리 셋
      const ang = Math.atan2(dy - cy, dx - cx);
      const tx = -Math.sin(ang);
      const ty = Math.cos(ang);
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.5 * v.scale;
      for (let q = 1; q <= 3; q++) {
        ctx.globalAlpha = 0.8 - q * 0.2;
        ctx.beginPath();
        ctx.arc(dx - tx * r * (0.9 + q * 0.75), dy - ty * r * (0.9 + q * 0.75) + Math.sin(time * 9 + q) * 2 * v.scale, r * (0.42 - q * 0.08), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // 몸: 크림색 꼬마 방울 + 윤기
      const body = ctx.createRadialGradient(dx - r * 0.35, dy - r * 0.4, r * 0.1, dx, dy, r * 1.05);
      body.addColorStop(0, "#ffffff");
      body.addColorStop(0.6, "#fff3d6");
      body.addColorStop(1, "#e8cfa0");
      ctx.fillStyle = body;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5 * v.scale;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 눈: 가는 방향을 본다
      for (const sgn of [-1, 1]) {
        const ex = dx + tx * r * 0.28 - ty * sgn * r * 0.34;
        const ey = dy + ty * r * 0.28 + tx * sgn * r * 0.34;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex, ey, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
      // 리본: 맡은 무리 색 (머리 위 나비 리본)
      ctx.fillStyle = PALETTE[d.color];
      ctx.lineWidth = 1.8 * v.scale;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dx, dy - r * 0.95);
        ctx.lineTo(dx + sgn * r * 0.7, dy - r * 1.45);
        ctx.lineTo(dx + sgn * r * 0.7, dy - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(dx, dy - r * 0.98, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 날아가는 색 공
  for (const b of g.balls) {
    const [x, y] = toScreen(v, b.x, b.y);
    // 꼬리: 빠를수록 길다 (굴러가며 느려지는 게 보이게)
    ctx.strokeStyle = PALETTE[b.color];
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = RULES.ball.radius * 1.4 * v.scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - b.vx * 0.045 * v.scale, y - b.vy * 0.045 * v.scale);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (!drawBubble(ctx, b.color, x, y, RULES.ball.radius * v.scale, false)) {
      ctx.fillStyle = PALETTE[b.color];
      ctx.beginPath();
      ctx.arc(x, y, RULES.ball.radius * v.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 * v.scale;
      ctx.stroke();
      glyph(ctx, b.color, x, y, RULES.ball.radius * v.scale);
    }
    if (b.by === "echo_horn") {
      // 메아리 공: 소리 물결 두 겹이 뒤를 따라온다 (내가 던진 공과 모양으로 구별)
      const a = Math.atan2(b.vy, b.vx);
      const beat = (time * 2.2) % 1;
      ctx.lineCap = "round";
      for (let q = 0; q < 2; q++) {
        const d = RULES.ball.radius * (1.55 + (q + beat) * 0.6) * v.scale;
        for (const [col, w] of [[INK, 5], ["#bff3ff", 2.6]] as const) {
          ctx.globalAlpha = (1 - (q + beat) / 2) * (col === INK ? 0.55 : 1);
          ctx.strokeStyle = col;
          ctx.lineWidth = w * v.scale;
          ctx.beginPath();
          ctx.arc(x, y, d, a + Math.PI - 0.8, a + Math.PI + 0.8);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (b.by === "friend") {
      // 친구가 던진 공: 하늘색 두 토막 테가 돌고, 비눗방울이 뒤따른다 (내 공은 흰 테뿐, 보조 공은 금빛 테)
      const R = RULES.ball.radius * 1.55 * v.scale;
      const turn = lowFx ? 0.5 : time * 7;
      ctx.lineCap = "round";
      for (const [col, w] of [[INK, 6.5], [PAL_BLUE, 3.4]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w * v.scale;
        ctx.beginPath();
        for (const q of [0, Math.PI]) {
          ctx.moveTo(x + Math.cos(turn + q) * R, y + Math.sin(turn + q) * R);
          ctx.arc(x, y, R, turn + q, turn + q + 2.2);
        }
        ctx.stroke();
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (!lowFx && sp > 1)
        for (let q = 1; q <= 3; q++) {
          const d = (22 + q * 13) * v.scale;
          ctx.globalAlpha = 0.95 - q * 0.2;
          ctx.strokeStyle = PAL_BLUE;
          ctx.lineWidth = 2 * v.scale;
          ctx.beginPath();
          ctx.arc(x - (b.vx / sp) * d, y - (b.vy / sp) * d + Math.sin(time * 12 + q * 2) * 3 * v.scale, (6 - q) * v.scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      ctx.globalAlpha = 1;
    } else if (b.by) {
      // 브레이크 샷이 쏜 보조 공: 금빛 테두리
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 3 * v.scale;
      ctx.beginPath();
      ctx.arc(x, y, RULES.ball.radius * 1.5 * v.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 플레이어
  const [px, py] = toScreen(v, p.x, p.y);
  const pr = p.radius * v.scale;
  // 조준선과 손에 든 공
  if (aim && g.ball && !p.dead) {
    const ang = Math.atan2(aim.y - p.y, aim.x - p.x);
    if (aim.line) {
      // 당구 조준선: 쿠션(울타리·바위·반사벽)에서 꺾이는 길을 미리 보여 준다. 꺾인 곳마다 작은 점
      const pts = predictBallPath(g, ang, aim.cushions);
      ctx.strokeStyle = g.ball.cd > 0 ? "rgba(244,239,225,0.18)" : "rgba(244,239,225,0.5)";
      ctx.setLineDash([6 * v.scale, 8 * v.scale]);
      ctx.lineWidth = 2 * v.scale;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (const q of pts.slice(1)) {
        const [qx, qy] = toScreen(v, q.x, q.y);
        ctx.lineTo(qx, qy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#9fe3ff";
      for (const q of pts.slice(1, -1)) {
        const [qx, qy] = toScreen(v, q.x, q.y);
        ctx.beginPath();
        ctx.arc(qx, qy, 4 * v.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // 친구는 주인공이 맞아 깜빡여도 그대로 서 있는다
  drawFriend(ctx, g, v, time);
  // 쓰러진 뒤에는 drawDowned가 맨 위에 그린다
  // 하얗게 번쩍이는 동안은 깜빡이지 않는다
  const blink = heroHit <= 0 && p.iframes > 0 && Math.floor(time * 20) % 2 === 0;
  // 맞은 뒤 깜빡이는 동안에도 사라지지 않고 비쳐 보인다 (통째로 빼니 가장 위험한 때에 제 자리를 놓쳤다)
  if (!p.dead && blink) {
    ctx.globalAlpha = 0.45;
    drawHero(ctx, p.charId, px, py - heroLift * v.scale, pr, p.faceX, p.faceY, time);
    ctx.globalAlpha = 1;
  }
  if (!p.dead && !blink) {
    drawPerks(ctx, g, v, pr, time);
    // 거품 방패: 차 있는 동안 몸을 감싼다
    if (p.prisms?.includes("shield") && g.time >= (g.prismShield ?? 0)) {
      drawSoapShield(ctx, px, py, pr * 1.95, time, g.time - (g.prismShield ?? -9));
    }
    groundShadow(ctx, px, py + pr * 0.98, pr * 0.95, pr * 0.3);
    drawStarShine(ctx, px, py, pr, time);
    drawHero(ctx, p.charId, px, py - heroLift * v.scale, pr, p.faceX, p.faceY, time);
  }
  // 손에 든 공: 소품에 가려지지 않게 주인공 위에 그린다
  if (aim && g.ball && !p.dead) {
    const ang = Math.atan2(aim.y - p.y, aim.x - p.x);
    const hx = px + Math.cos(ang) * (pr + 12 * v.scale);
    const hy = py + Math.sin(ang) * (pr + 12 * v.scale) - heroLift * v.scale;
    const hr = RULES.ball.radius * v.scale * (g.ball.cd > 0 ? 0.7 : 1);
    if (!drawBubble(ctx, g.ball.current, hx, hy, hr, false)) {
      ctx.fillStyle = PALETTE[g.ball.current];
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 * v.scale;
      ctx.stroke();
      glyph(ctx, g.ball.current, hx, hy, hr);
    }
  }

  // 돌풍: 말려 가는 바람 가닥과 날리는 꽃잎·사탕 껍질
  if (g.wind.t > 0) drawGust(ctx, g.wind.dx, g.wind.dy, g.wind.t, v.scale, time, lowFx);
  // 안개 (맵 기믹, 화면 전용): 플레이어 둘레만 밝다
  if (g.stage?.fog) {
    const fr = RULES.terrain.fogRadius * v.scale;
    const mist = MISTS[floorLook(stageNo(g))] ?? MIST;
    // 솜구름 테: 불빛의 가장자리가 아니라 뭉게뭉게 둘러싼 안개로 보이게. 이미 짙은 자리에만 얹고, 겹치는 만큼 바탕(0.9 → 0.87)을 덜어 안개 너머가 비치는 정도는 전과 같다
    // 효과를 줄이면 안쪽 한 겹만
    const rings = ([[17, 1.17, 0.21, 0.03, 0.13], [21, 1.42, 0.21, -0.022, 0.12]] as const).filter(([n]) => !(lowFx && n > 17));
    // 테의 가장 먼 곳(1.42)을 감싸는 네모 밖은 모든 겹이 고른 색이라 합친 색으로 한 번만 칠한다. 네모의 변은 정수라 이음매가 없다
    const reach = Math.ceil(fr * 1.42) + 1;
    const clampX = (n: number): number => Math.min(cw, Math.max(0, n));
    const clampY = (n: number): number => Math.min(ch, Math.max(0, n));
    const bx0 = clampX(Math.floor(px - reach));
    const by0 = clampY(Math.floor(py - reach));
    const bw = clampX(Math.ceil(px + reach)) - bx0;
    const bh = clampY(Math.ceil(py + reach)) - by0;
    const [r, gg, b, a] = flatten([[...mist.base, 0.87], ...rings.map(([, , , , op]) => [...mist.puff, op] as const)]);
    ctx.fillStyle = `rgba(${r},${gg},${b},${a})`;
    for (const rect of [[0, 0, cw, by0], [0, by0 + bh, cw, ch - by0 - bh], [0, by0, bx0, bh], [bx0 + bw, by0, cw - bx0 - bw, bh]] as Rect[]) {
      if (rect[2] > 0 && rect[3] > 0) ctx.fillRect(...rect);
    }
    // 네모 안: 바탕(그러데이션)과 테. 그러데이션은 구워 둔 그림을 정수 자리에 옮긴다 (매 프레임 계산하면 옮기기의 다섯 배였다)
    const glow = fogGlow(fr, mist);
    const half = glow.width / 2;
    const ox = Math.round(px - half);
    const oy = Math.round(py - half);
    ctx.fillStyle = `rgba(${mist.base},0.87)`;
    for (const [x, y, w, h] of fogRects(ox + half - bx0, oy + half - by0, half, 0, bw, bh).solid) ctx.fillRect(x + bx0, y + by0, w, h);
    ctx.drawImage(glow, ox, oy);
    for (const [n, dist, puff, turn, op] of rings) {
      ctx.fillStyle = `rgba(${mist.puff},${op})`;
      const rim = new Path2D();
      const roll = lowFx ? 0 : time * turn;
      // 뭉치마다 곡선 하나: 골에서 골로, 안쪽으로 둥글게 부푼다
      const at = (k: number, d: number): [number, number] => [px + Math.cos((k / n) * Math.PI * 2 + roll) * d, py + Math.sin((k / n) * Math.PI * 2 + roll) * d];
      rim.moveTo(...at(0, fr * dist));
      for (let q = 0; q < n; q++) {
        const deep = fr * puff * (0.62 + 0.38 * Math.abs(Math.sin(q * 2.3 + 1)));
        rim.bezierCurveTo(...at(q + 0.02, fr * dist - deep * 1.33), ...at(q + 0.98, fr * dist - deep * 1.33), ...at(q + 1, fr * dist));
      }
      rim.closePath();
      const sheet = new Path2D();
      sheet.rect(bx0, by0, bw, bh);
      sheet.addPath(rim);
      ctx.fill(sheet, "evenodd");
      // 솜의 밝은 테: 겹마다 윤곽이 서야 반투명한 판이 아니라 뭉게구름으로 보인다
      if (lowFx || n > 17) continue; // 바깥 겹까지 그으면 그리는 데 두 배가 든다
      ctx.strokeStyle = `rgba(${mist.puff},0.4)`;
      ctx.lineWidth = 4.5 * v.scale;
      ctx.stroke(rim);
    }
  }

  // 화면 밖 엘리트·보스: 가장자리에 방향 표시 (그로기면 노랗게 깜빡임: 지금 때릴 틈)
  for (const e of g.enemies) {
    if (e.dead || e.rank === "normal") continue;
    const [ex, ey] = toScreen(v, e.x, e.y);
    const m = e.radius * v.scale * 0.5;
    if (ex > -m && ex < cw + m && ey > -m && ey < ch + m) continue;
    const boss = e.rank === "boss";
    const sz = (boss ? 15 : 12) * v.scale;
    const pad = sz * 2.5;
    const dx = ex - cw / 2;
    const dy = ey - ch / 2;
    const k = Math.min((cw / 2 - pad) / Math.max(1e-6, Math.abs(dx)), (ch / 2 - pad) / Math.max(1e-6, Math.abs(dy)));
    const ax = cw / 2 + dx * k;
    const ay = ch / 2 + dy * k;
    const a = Math.atan2(dy, dx);
    const groggy = (e.boss?.groggy ?? 0) > 0;
    const gold = boss ? "#ffc53d" : "#f3cf7a";
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    ctx.fillStyle = groggy && Math.floor(time * 7) % 2 ? "#fffbd0" : gold;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, 5 * v.scale);
    // 뾰족한 끝이 있는 물방울 모양 금테
    ctx.beginPath();
    ctx.arc(0, 0, sz * 1.3, 0.75, Math.PI * 2 - 0.75);
    ctx.lineTo(sz * 2.1, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
    // 안쪽: 그 적의 색 방울 (지금 몸 색)
    drawBubble(ctx, e.color, ax, ay, sz);
  }

  // 효과
  placedText.length = 0;
  // 그림 효과 → 위험의 테두리와 느낌표 → 글 차례. 위험이 색 줄기와 조각에 묻히지 않고, 글은 그 위에서 읽힌다
  const face = g.player.dead ? null : [px - pr * 1.15, py - pr * 1.75 - heroLift * v.scale, px + pr * 1.15, py + pr * 0.9] as const;
  for (const f of [...fx.filter((q) => q.kind !== "text"), null, ...fx.filter((q) => q.kind === "text")]) {
    if (!f) {
      drawHazardEdges(ctx, g, v, time);
      continue;
    }
    const [x, y] = toScreen(v, f.x, f.y);
    // t가 음수면 아직 나올 차례가 아니다 (늦게 터지는 효과)
    if (f.t < 0 || f.kind === "shape" || f.kind === "rays" || f.kind === "splat" || f.kind === "burst" || wideRing(f)) continue;
    // 효과를 줄였으면 장식 입자는 그리지 않는다 (고리·선·글자는 무슨 일이 났는지 알려 주므로 남긴다)
    if (lowFx && (f.kind === "flash" || f.kind === "spark" || f.kind === "star" || f.kind === "bubble" || f.kind === "shard" || f.kind === "coin")) continue;
    const k = f.t / f.life;
    if (f.kind === "clap") drawClap(ctx, x, y, k, v.scale);
    else if (f.kind === "fallen") {
      if (f.foe) drawFallen(ctx, v, f.foe, k, f.t, time);
    }
    else if (f.kind === "prize") drawPrize(ctx, x, y, k, f, v.scale);
    else if (f.kind === "bye") {
      // 친구가 비눗방울을 타고 떠오른다
      const r = 15 * v.scale;
      const up = lowFx ? 0 : k * k * 190 * v.scale;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      drawPal(ctx, f.shape ?? "", x, y - up, r, 1, time);
      drawSoapShield(ctx, x, y - up, r * 2, time, f.t);
      ctx.globalAlpha = 1;
    }
    else if (f.kind === "rain") drawRainCloud(ctx, x, y, k, v.scale, f.color);
    else if (f.kind === "flash") {
      // 번쩍: 색을 채운 원이 순식간에 커지며 사라진다 (팝이 터지는 순간)
      const rr = (f.radius ?? 40) * v.scale * (0.55 + 0.45 * k);
      // 가운데가 희고 가장자리로 스러지는 빛 (한 가지 색 원판은 넓게 뜰 때 탁한 얼룩처럼 보였다)
      const glow = ctx.createRadialGradient(x, y, 0, x, y, rr);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(Math.max(0.02, 0.4 * (1 - k)), mix(f.color, "#ffffff", 0.35));
      glow.addColorStop(0.72, `${f.color}90`);
      glow.addColorStop(1, `${f.color}00`);
      // 주인공 자리에서 터지는 빛(레벨업)은 가운데가 빈 고리로: 떼 한가운데서 제 몸이 하얗게 지워지지 않게
      const hole = face && Math.hypot(x - px, y - py) < pr ? pr * 1.5 : 0;
      ctx.globalAlpha = (1 - k) * 0.85;
      if (hole) {
        ctx.strokeStyle = mix(f.color, "#ffffff", 0.45);
        ctx.lineWidth = Math.max(1, 16 * v.scale * (1 - k));
        ctx.beginPath();
        ctx.arc(x, y - heroLift * v.scale, hole + rr * 0.5 * k + ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (f.kind === "ring") {
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 4 * v.scale * (1 - k) + 1;
      ctx.beginPath();
      const rr = (f.radius ?? 60) * v.scale * (0.3 + 0.7 * k);
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.stroke();
      // 작은 고리(팝·튕김)는 방울이 터지듯 물방울 여섯이 함께 튄다
      if (!lowFx && (f.radius ?? 60) <= 110) {
        ctx.fillStyle = f.color;
        const a0 = (f.x * 0.37 + f.y * 0.61) % 6.283;
        const dr = Math.max(1.5, (f.radius ?? 60) * 0.07 * v.scale * (1 - k));
        for (let q = 0; q < 6; q++) {
          const a = a0 + (q / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * rr * 1.18, y + Math.sin(a) * rr * 1.18, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else if (f.kind === "line") {
      const [x2, y2] = toScreen(v, f.x2 ?? f.x, f.y2 ?? f.y);
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = (f.radius ?? 3) * v.scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (f.kind === "bolt") {
      // 물감 벼락: 위에서 (x, y)로 꽂히는 지그재그. 꽂힌 뒤 가늘어지며 사라진다
      const u = v.scale;
      const down = Math.min(1, k * 4);
      const w = (1 - k) * u;
      const pts = [[34, -230], [6, -150], [26, -140], [-6, -66], [14, -58], [0, 0]] as const;
      const n = Math.max(2, Math.ceil(down * pts.length));
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
      ctx.beginPath();
      for (const [dx, dy] of pts.slice(0, n)) ctx.lineTo(x + dx * u, y + dy * u);
      for (const [col, lw] of [[INK, 17], [f.color, 11], ["#ffffff", 3.5]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * w;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (f.kind === "swap") {
      // 바꿔치기: 두 자리를 잇는 굽은 화살표 둘이 엇갈려 지나가고, 가운데서 마술 장갑이 휙 돈다
      const [x2, y2] = toScreen(v, f.x2 ?? f.x, f.y2 ?? f.y);
      const u = v.scale;
      const mx = (x + x2) / 2;
      const my = (y + y2) / 2;
      const bend = 0.28;
      const nx = -(y2 - y) * bend;
      const ny = (x2 - x) * bend;
      const go = Math.min(1, k * 2.2);
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      for (const [ax, ay, bx, by, s, col] of [[x, y, x2, y2, 1, "#c89bff"], [x2, y2, x, y, -1, "#ffd43b"]] as const) {
        const at = (q: number): [number, number] => {
          const cx = mx + nx * s;
          const cy = my + ny * s;
          return [(1 - q) ** 2 * ax + 2 * (1 - q) * q * cx + q * q * bx, (1 - q) ** 2 * ay + 2 * (1 - q) * q * cy + q * q * by];
        };
        const from = Math.max(0, go - 0.55);
        ctx.beginPath();
        for (let q = 0; q <= 12; q++) ctx.lineTo(...at(from + ((go - from) * q) / 12));
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8 * u;
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 4.5 * u;
        ctx.stroke();
        const [hx, hy] = at(go);
        const [px0, py0] = at(Math.max(0, go - 0.06));
        const a = Math.atan2(hy - py0, hx - px0);
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2 * u;
        ctx.beginPath();
        for (const [d, t] of [[13, 0], [10, 2.35], [10, -2.35]] as const) ctx.lineTo(hx + Math.cos(a + t) * d * u, hy + Math.sin(a + t) * d * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 두 자리의 뽀얀 연기
      for (const [qx, qy] of [[x, y], [x2, y2]] as const)
        for (let q = 0; q < (lowFx ? 0 : 6); q++) {
          const a = (q / 6) * Math.PI * 2 + 0.4;
          const d = (10 + 22 * Math.sqrt(k)) * u;
          ctx.globalAlpha = 0.65 * (1 - k);
          ctx.fillStyle = q % 2 ? "#f2e6ff" : "#ffffff";
          ctx.beginPath();
          ctx.arc(qx + Math.cos(a) * d, qy + Math.sin(a) * d, 8 * (1 - k * 0.5) * u, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate((k - 0.4) * 2.4);
      sprite(ctx, ART.glove, 0, 0, 46 * u * Math.min(1, k * 6));
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (f.kind === "shard") {
      // 방울 껍질 조각: 휜 조각이 빙글빙글 돌며 날아가 떨어진다
      const sx = x + (f.vx ?? 0) * f.t * v.scale;
      const sy = y + ((f.vy ?? 0) * f.t + 420 * f.t * f.t) * v.scale;
      const r = (f.radius ?? 20) * v.scale * (1 - k * 0.35);
      const a = (f.ang ?? 0) + f.t * ((f.vx ?? 0) > 0 ? 7 : -7);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      ctx.beginPath();
      ctx.arc(sx, sy, r, a - 0.75, a + 0.75);
      ctx.arc(sx + Math.cos(a) * r * 0.1, sy + Math.sin(a) * r * 0.1, r * 0.46, a + 0.95, a - 0.95, true);
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 3.6 * v.scale);
      ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = Math.max(1, 2 * v.scale);
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.86, a - 0.45, a + 0.1);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (f.kind === "coin") {
      // 저금통에서 솟구친 동전: 빙글 돌며 포물선으로 떨어진다
      const cx = x + (f.vx ?? 0) * f.t * v.scale;
      const cy = y + ((f.vy ?? 0) * f.t + 420 * f.t * f.t) * v.scale;
      const w = (f.radius ?? 11) * 2.2 * v.scale;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.translate(cx, cy);
      ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(f.t * 11 + (f.vx ?? 0))), 1);
      sprite(ctx, ART.coin, 0, 0, w);
      ctx.restore();
    } else if (f.kind === "slurp") {
      // 후루룩: 삼킨 자리에서 볼까지 굽은 길을 따라 방울 알갱이 셋이 줄지어 작아지며 빨려 든다
      const [x2, y2] = toScreen(v, f.x2 ?? f.x, f.y2 ?? f.y);
      const cx = (x + x2) / 2 - (y2 - y) * 0.22;
      const cy = (y + y2) / 2 + (x2 - x) * 0.22;
      const at = (q: number): [number, number] => [(1 - q) ** 2 * x + 2 * (1 - q) * q * cx + q * q * x2, (1 - q) ** 2 * y + 2 * (1 - q) * q * cy + q * q * y2];
      const head = Math.min(1, k * 1.25);
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.4 * (1 - k);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = (f.radius ?? 12) * 0.9 * v.scale;
      ctx.beginPath();
      for (let q = 0; q <= 10; q++) ctx.lineTo(...at(Math.max(0, head - 0.5) + ((head - Math.max(0, head - 0.5)) * q) / 10));
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (let q = lowFx ? 0 : 2; q >= 0; q--) {
        const go = head - q * 0.17;
        if (go <= 0 || go >= 1) continue;
        const [sx, sy] = at(go);
        const r = (f.radius ?? 12) * (1 - q * 0.26) * (1 - go * 0.55) * v.scale;
        ctx.fillStyle = f.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, 2.4 * v.scale);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.arc(sx - r * 0.32, sy - r * 0.36, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.kind === "wave") {
      // 소리 물결: 남색 테를 두른 활꼴 셋이 앞으로 퍼지며 가늘어진다
      const reach = (f.radius ?? 110) * v.scale;
      const half = f.half ?? 0.6;
      const a = f.ang ?? 0;
      ctx.lineCap = "round";
      for (let q = 0; q < 3; q++) {
        const go = k * 1.35 - q * 0.17;
        if (go <= 0 || go >= 1) continue;
        const rr = reach * (0.26 + 0.74 * go);
        for (const [col, w] of [[INK, 9], [q === 1 ? "#ffffff" : f.color, 5]] as const) {
          ctx.globalAlpha = (1 - go) * (col === INK ? 0.7 : 1);
          ctx.strokeStyle = col;
          ctx.lineWidth = w * (1 - go * 0.55) * v.scale;
          ctx.beginPath();
          ctx.arc(x, y, rr, a - half, a + half);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (f.kind === "gust") {
      // 부채 바람: 옅은 부채꼴 위로 초승달 물결 셋이 잇따라 밀려 나간다 (끊긴 줄이 바람결로 보인다)
      const range = (f.radius ?? 190) * v.scale;
      const half = f.half ?? 0.8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.ang ?? 0);
      const cone = ctx.createRadialGradient(0, 0, range * 0.12, 0, 0, range);
      cone.addColorStop(0, "rgba(226,212,255,0.34)");
      cone.addColorStop(1, "rgba(226,212,255,0)");
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, -half, half);
      ctx.fill();
      ctx.lineCap = "round";
      for (let q = 0; q < 3; q++) {
        const go = Math.min(1, Math.max(0, k * 1.5 - q * 0.2));
        if (go <= 0) continue;
        const rr = range * (0.2 + 0.76 * (1 - (1 - go) ** 2));
        const h = half * (0.92 - q * 0.12);
        ctx.globalAlpha = (1 - k) * (0.95 - q * 0.2);
        ctx.strokeStyle = q === 1 ? "#cbb4ff" : "#ffffff";
        ctx.lineWidth = Math.max(1.5, (6 - q) * v.scale * (1 - k * 0.5));
        ctx.setLineDash([rr * h * 0.62, rr * h * 0.2]);
        ctx.lineDashOffset = -q * rr * 0.17;
        ctx.beginPath();
        ctx.arc(0, 0, rr, -h, h);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (f.kind === "spark") {
      const sx = x + (f.vx ?? 0) * f.t * v.scale;
      const sy = y + (f.vy ?? 0) * f.t * v.scale;
      ctx.fillStyle = f.color;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(sx, sy, (f.radius ?? 4) * v.scale * (1 - k * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (f.kind === "star") {
      // 반짝 별: 네 갈래 별이 톡 튀어나와 돌면서 작아진다
      const sx = x + (f.vx ?? 0) * f.t * v.scale;
      const sy = y + (f.vy ?? 0) * f.t * v.scale;
      const rr = (f.radius ?? 8) * v.scale * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) * 0.9);
      if (rr > 0.5) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(k * 2.5 + f.x);
        ctx.beginPath();
        for (let q = 0; q < 8; q++) {
          const a = (q / 8) * Math.PI * 2;
          const d = q % 2 ? rr * 0.38 : rr;
          ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        ctx.closePath();
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1, 1.5 * v.scale);
        ctx.stroke();
        ctx.restore();
      }
    } else if (f.kind === "bubble") {
      // 빈 방울: 테와 윤기만 있는 작은 방울이 커지며 옅어진다
      const sx = x + (f.vx ?? 0) * f.t * v.scale;
      const sy = y + (f.vy ?? 0) * f.t * v.scale;
      const rr = (f.radius ?? 8) * v.scale * (0.7 + 0.5 * k);
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = Math.max(1.2, 2 * v.scale);
      ctx.beginPath();
      ctx.arc(sx, sy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, rr * 0.62, Math.PI * 1.1, Math.PI * 1.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (f.text) {
      // 톡 튀어나와 잠깐 또렷이 머물다가 끝의 1/3에서 스러진다
      const size = f.size ?? 1.18; // 따로 정하지 않은 글도 멀리서 읽히게 (720 기준 26px)
      const pop = f.t < 0.09 ? 0.55 + 7.2 * f.t : f.t < 0.18 ? 1.2 - 2.2 * (f.t - 0.09) : 1;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.8);
      // 떠오르는 글은 작고 외곽선이 굵어, 뚱뚱한 제목 글꼴이면 속공간이 메워져 B가 8처럼 보인다
      ctx.font = `${Math.round(22 * size * v.scale)}px Jua, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      const lw = Math.max(3, 6 * size * v.scale);
      // 화면 끝에서 글자가 잘리지 않게 안쪽으로 당긴다
      const half = ctx.measureText(f.text).width / 2 + lw + 20 * v.scale;
      const tx = ctx.canvas.width > half * 2 ? Math.min(ctx.canvas.width - half, Math.max(half, x)) : x;
      const px1 = 22 * size * v.scale;
      const up = px1 * 1.05;
      const down = px1 * 0.4;
      const rise = Math.max(26 * size * v.scale, y - 30 * v.scale * k);
      const hw = half - 20 * v.scale;
      if (f.shift === undefined) {
        // 처음 뜰 때 먼저 뜬 글과 겹치면 한 줄씩 내린다. 너무 멀어지면 제자리에 둔다
        let at = rise;
        for (let n = 0; n < 4; n++) {
          const hit = placedText.find(([l, a, r, b]) => tx + hw > l && tx - hw < r && at + down > a && at - up < b);
          if (!hit) break;
          at = hit[3] + up + 1;
        }
        // 주인공 얼굴 위에 뜨면 머리 위로 올려 쌓는다
        const onFace = (y: number): boolean => !!face && tx + hw > face[0] && tx - hw < face[2] && y + down > face[1] && y - up < face[3];
        if (onFace(at)) {
          at = face![1] - down - 1;
          for (let n = 0; n < 4; n++) {
            const hit = placedText.find(([l, a, r, b]) => tx + hw > l && tx - hw < r && at + down > a && at - up < b);
            if (!hit) break;
            at = hit[1] - down - 1;
          }
        }
        f.shift = Math.abs(at - rise) > 90 * v.scale ? 0 : (at - rise) / v.scale;
      }
      let ty = rise + f.shift * v.scale;
      // 위쪽 HUD·연쇄 총합·배너 자리는 비켜 그 아래로 (띠는 위에서 아래 차례)
      let moved = false;
      for (const [a, b] of textZones)
        if (ty + down > a && ty - up < b) {
          ty = b + up;
          moved = true;
        }
      // 비켜 온 글끼리 한 줄에 몰리지 않게 이어서 쌓는다
      for (let n = 0; moved && n < 4; n++) {
        const hit = placedText.find(([l, a, r, b]) => tx + hw > l && tx - hw < r && ty + down > a && ty - up < b);
        if (!hit) break;
        ty = hit[3] + up + 1;
      }
      if (ty + down > textFloor) {
        ty = textFloor - down;
        for (let n = 0; n < 4; n++) {
          const hit = placedText.find(([l, a, r, b]) => tx + hw > l && tx - hw < r && ty + down > a && ty - up < b);
          if (!hit) break;
          ty = hit[1] - down - 1;
        }
      }
      placedText.push([tx - hw, ty - up, tx + hw, ty + down]);
      // 떠 있는 글 밑으로 주인공이 지나가면 글이 비친다
      if (face && tx + hw > face[0] && tx - hw < face[2] && ty + down > face[1] && ty - up < face[3]) ctx.globalAlpha *= 0.4;
      ctx.save();
      ctx.translate(tx, ty - px1 * 0.35);
      if (!lowFx) ctx.scale(pop, pop);
      // 아케이드 글자: 남색 그림자와 굵은 외곽선, 위가 밝은 사탕색
      ctx.strokeStyle = ctx.fillStyle = INK;
      ctx.lineWidth = lw;
      ctx.strokeText(f.text, 0, px1 * 0.35 + 2.4 * size * v.scale);
      ctx.strokeText(f.text, 0, px1 * 0.35);
      const candy = f.gala ? ctx.createLinearGradient(-hw * 0.9, 0, hw * 0.9, 0) : ctx.createLinearGradient(0, -px1 * 0.45, 0, px1 * 0.45);
      if (f.gala) ["#ff8fcf", "#ffd84a", "#8dffb0", "#7ee8ff", "#c9a6ff"].forEach((c, i) => candy.addColorStop(i / 4, c));
      else {
        candy.addColorStop(0, mix(f.color, "#ffffff", 0.75));
        candy.addColorStop(0.55, f.color);
        candy.addColorStop(1, mix(f.color, "#ff8a3c", 0.22));
      }
      ctx.fillStyle = candy;
      ctx.fillText(f.text, 0, px1 * 0.35);
      ctx.restore();
      ctx.lineJoin = "miter";
      ctx.globalAlpha = 1;
    }
  }
}
