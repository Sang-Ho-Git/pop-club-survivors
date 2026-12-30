/**
 * 팡 반짝이의 흩날림과 그리기. 판(render.ts)과 영구 강화 화면의 미리 보기(main.ts)가 같은 것을 쓴다.
 * 방울(반지름 16 안팎)만 한 모양이 터진 자리에서 솟아 바깥으로 흩어졌다가 떨어지며 사라진다:
 * 방울이 방금 터진 자리에서 밖으로 나가므로 남은 방울·공을 오래 가리지 않는다.
 */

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
  /** 움직임 줄이기: 날리지 않고 제자리에서 떴다 사라진다 */
  still?: boolean;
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
/** 색약 보조를 켰을 때의 색: 모양만으로 갈린다 */
export const SPARKLE_PLAIN = "#ffffff";

/** 둥근 다섯 꽃잎·별을 그리는 데 쓰는 극좌표 */
const at = (r: number, turns: number): [number, number] => [Math.cos((turns - 0.25) * Math.PI * 2) * r, Math.sin((turns - 0.25) * Math.PI * 2) * r];

/** 모양 하나를 -12~12 칸에 그린다. 블록·별 등불과 같은 그림체: 먹선, 평면 색, 아래쪽 그늘, 왼쪽 위 윤기 */
function paint(c: CanvasRenderingContext2D, shape: string, color: string): void {
  const plain = color === SPARKLE_PLAIN;
  const body = new Path2D();
  if (shape === "heart") {
    body.moveTo(0, 8.6);
    body.bezierCurveTo(-13.5, -0.4, -9.6, -8.6, -4.8, -8.6);
    body.bezierCurveTo(-2, -8.6, 0, -6.8, 0, -4.9);
    body.bezierCurveTo(0, -6.8, 2, -8.6, 4.8, -8.6);
    body.bezierCurveTo(9.6, -8.6, 13.5, -0.4, 0, 8.6);
  } else if (shape === "flower") {
    for (let k = 0; k < 5; k++) {
      const [x, y] = at(5, k / 5);
      body.moveTo(x + 4.1, y);
      body.arc(x, y, 4.1, 0, Math.PI * 2);
    }
    body.moveTo(4, 0);
    body.arc(0, 0, 4, 0, Math.PI * 2);
  } else {
    for (let k = 0; k < 10; k++) body.lineTo(...at(k % 2 ? 5.3 : 9.4, k / 10));
    body.closePath();
  }
  c.lineJoin = c.lineCap = "round";
  // 먹선은 바깥에만: 굵게 두르고 그 위를 색으로 덮는다. 색도 얇게 둘러 모서리를 통통하게 한다
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.stroke(body);
  c.fillStyle = c.strokeStyle = color;
  c.lineWidth = 1.6;
  c.stroke(body);
  c.fill(body);
  c.save();
  c.clip(body);
  // 아래쪽 그늘
  c.strokeStyle = plain ? "rgba(90,90,150,0.3)" : shape === "star" ? "rgba(240,140,20,0.6)" : shape === "heart" ? "rgba(206,34,110,0.5)" : "rgba(250,150,195,0.5)";
  c.lineWidth = shape === "star" ? 2.6 : 3.8;
  c.translate(-0.9, -1.4);
  c.stroke(body);
  c.restore();
  if (shape === "flower") {
    c.fillStyle = plain ? "#c9cbe6" : "#ffc52b";
    c.strokeStyle = plain ? "#8c8fbe" : "#e08a1e";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 0, 3.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  // 윤기
  c.strokeStyle = plain ? "rgba(255,255,255,0.95)" : "#ffffff";
  c.lineWidth = 1.7;
  c.beginPath();
  if (shape === "heart") {
    c.arc(-4.6, -4.6, 2.5, Math.PI * 0.95, Math.PI * 1.5);
  } else if (shape === "flower") {
    const [x, y] = at(5, 0);
    c.arc(x, y, 2.3, Math.PI * 1.05, Math.PI * 1.5);
  } else {
    c.moveTo(-3.6, -2);
    c.lineTo(-1.6, -2.6);
    c.lineTo(-0.7, -4.9);
  }
  c.stroke();
}

/** 칸 하나(24)를 굽는 크기. 4K에서도 흐리지 않게 */
const CELL = 128;
const sprites = new Map<string, HTMLCanvasElement>();
/** 모양과 색마다 한 번 구워 둔다 (한 조각을 선 다섯 겹으로 그리므로 매 프레임 그리기에는 무겁다) */
function sprite(shape: string, color: string): HTMLCanvasElement {
  const id = shape + color;
  let s = sprites.get(id);
  if (!s) {
    s = document.createElement("canvas");
    s.width = s.height = CELL;
    const c = s.getContext("2d");
    if (c) {
      c.translate(CELL / 2, CELL / 2);
      c.scale(CELL / 25, CELL / 25);
      paint(c, shape, color);
    }
    sprites.set(id, s);
  }
  return s;
}

/** 단추에 쓰는 작은 표시: 흩날리는 것과 같은 그림 */
export function sparkleMark(shape: string, color: string): HTMLCanvasElement {
  const n = document.createElement("canvas");
  n.width = n.height = 72;
  n.className = "step-mark";
  n.setAttribute("aria-hidden", "true");
  n.getContext("2d")?.drawImage(sprite(shape, color), 0, 0, 72, 72);
  return n;
}

/**
 * 판에서 이번 팡에 띄울 조각 수. live는 지금 떠 있는 조각(x·y는 터진 자리).
 * 방금 가까이에서 터졌으면 한 조각씩만 보태고, 전체 상한을 넘기지 않는다.
 */
export function sparkleCount(live: readonly { x: number; y: number; t: number }[], x: number, y: number, size: number): number {
  const near = live.filter((p) => p.t < CHAIN && Math.hypot(p.x - x, p.y - y) < NEAR).length;
  const want = near === 0 ? Math.min(6, 4 + Math.floor(size / 4)) : near < CHAIN_MAX ? 1 : 0;
  return Math.max(0, Math.min(want, SPARKLE_MAX - live.length));
}

/** 움직임 줄이기에서 조각이 떠 있는 시간(초)과 터진 자리에서 벌려 놓는 거리(경기장 단위) */
const STILL_LIFE = 0.45;
const STILL_SPREAD = 24;

/** size: 터진 방울 수. n을 주면 그만큼만. still(움직임 줄이기)이면 터진 자리 둘레에 놓고 날리지 않는다 */
export function sparkleBurst(shape: string, color: string, x: number, y: number, size: number, n = Math.min(6, 4 + Math.floor(size / 4)), still = false): SparklePiece[] {
  const turn = Math.random() * Math.PI * 2;
  return Array.from({ length: n }, (_, k) => {
    // 고르게 퍼지되 조금씩 어긋난다
    const a = turn + (k / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const sp = 150 + Math.random() * 130;
    if (still) return { kind: "shape" as const, shape, color, x: x + Math.cos(a) * STILL_SPREAD, y: y + Math.sin(a) * STILL_SPREAD, t: 0, life: STILL_LIFE, radius: 12 + Math.random() * 4, vx: 0, vy: 0, ang: 0, still };
    return { kind: "shape" as const, shape, color, x, y, t: 0, life: 0.8 + Math.random() * 0.1, radius: 12 + Math.random() * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 90, ang: Math.random() * 1.2 - 0.6 };
  });
}

/** (ox, oy)는 터진 자리의 화면 좌표 */
export function drawSparkle(ctx: CanvasRenderingContext2D, p: { shape?: string; color: string; t: number; life: number; radius?: number; vx?: number; vy?: number; ang?: number; still?: boolean }, ox: number, oy: number, scale: number): void {
  const k = Math.min(1, p.t / p.life);
  // 처음 빠르게 퍼지고 점점 느려진다
  const run = p.t * (1 - 0.35 * k);
  const x = ox + (p.vx ?? 0) * run * scale;
  const y = oy + (p.still ? 0 : (p.vy ?? 0) * run + GRAVITY * p.t * p.t) * scale;
  const pop = p.still ? 1 : k < 0.12 ? 0.5 + (k / 0.12) * 0.7 : 1.2 - (k - 0.12) * 0.6;
  const size = ((p.radius ?? 14) / 10) * scale * pop;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((p.ang ?? 0) * (1 + 1.5 * k));
  ctx.scale(size, size);
  ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  ctx.drawImage(sprite(p.shape ?? "star", p.color), -12.5, -12.5, 25, 25);
  ctx.restore();
}
