/**
 * 팡 반짝이의 흩날림과 그리기. 판(render.ts)과 영구 강화 화면의 미리 보기(main.ts)가 같은 것을 쓴다.
 * 방울(반지름 16 안팎)만 한 모양이 터진 자리에서 솟아 바깥으로 흩어졌다가 떨어지며 사라진다:
 * 방울이 방금 터진 자리에서 밖으로 나가므로 남은 방울·공을 오래 가리지 않는다.
 */
import { stepShape } from "./steps.ts";

export interface SparklePiece {
  kind: "shape";
  shape: string;
  color: string;
  x: number;
  y: number;
  t: number;
  life: number;
  radius: number;
  vx: number;
  vy: number;
  ang: number;
}

/** 한 번에 떠 있는 조각의 상한 */
export const SPARKLE_MAX = 25;
/** 이 거리(경기장 단위)·시간 안에 잇달아 터지면 한 연쇄로 묶는다 */
const NEAR = 130;
const CHAIN = 0.35;
/** 한 연쇄가 한자리에 띄우는 조각의 상한 */
const CHAIN_MAX = 8;
const INK = "#170f3a";
const GRAVITY = 190;
const paths = new Map<string, Path2D>();

/**
 * 판에서 이번 팡에 띄울 조각 수. live는 지금 떠 있는 조각(x·y는 터진 자리).
 * 방금 가까이에서 터졌으면 한 조각씩만 보태고, 전체 상한을 넘기지 않는다.
 */
export function sparkleCount(live: readonly { x: number; y: number; t: number }[], x: number, y: number, size: number): number {
  const near = live.filter((p) => p.t < CHAIN && Math.hypot(p.x - x, p.y - y) < NEAR).length;
  const want = near === 0 ? Math.min(6, 4 + Math.floor(size / 4)) : near < CHAIN_MAX ? 1 : 0;
  return Math.max(0, Math.min(want, SPARKLE_MAX - live.length));
}

/** size: 터진 방울 수. n을 주면 그만큼만 */
export function sparkleBurst(shape: string, color: string, x: number, y: number, size: number, n = Math.min(6, 4 + Math.floor(size / 4))): SparklePiece[] {
  const turn = Math.random() * Math.PI * 2;
  return Array.from({ length: n }, (_, k) => {
    // 고르게 퍼지되 조금씩 어긋난다
    const a = turn + (k / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const sp = 150 + Math.random() * 130;
    return { kind: "shape" as const, shape, color, x, y, t: 0, life: 0.8 + Math.random() * 0.1, radius: 12 + Math.random() * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 90, ang: Math.random() * 1.2 - 0.6 };
  });
}

/** (ox, oy)는 터진 자리의 화면 좌표 */
export function drawSparkle(ctx: CanvasRenderingContext2D, p: { shape?: string; color: string; t: number; life: number; radius?: number; vx?: number; vy?: number; ang?: number }, ox: number, oy: number, scale: number): void {
  const k = Math.min(1, p.t / p.life);
  // 처음 빠르게 퍼지고 점점 느려진다
  const run = p.t * (1 - 0.35 * k);
  const x = ox + (p.vx ?? 0) * run * scale;
  const y = oy + ((p.vy ?? 0) * run + GRAVITY * p.t * p.t) * scale;
  const pop = k < 0.12 ? 0.5 + (k / 0.12) * 0.7 : 1.2 - (k - 0.12) * 0.6;
  const size = ((p.radius ?? 14) / 10) * scale * pop;
  const id = p.shape ?? "";
  let path = paths.get(id);
  if (!path) paths.set(id, (path = new Path2D(stepShape(id).d)));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((p.ang ?? 0) * (1 + 1.5 * k));
  ctx.scale(size, size);
  ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  ctx.lineJoin = "round";
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke(path);
  ctx.fillStyle = p.color;
  ctx.fill(path, "evenodd");
  ctx.restore();
}
