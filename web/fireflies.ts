/**
 * 끝없는 밤 20~29의 반딧불이: 보라색 한밤(30) 전의 열 판이 같아 보여 더한 꾸밈. 판 규칙·게임 난수와는 상관없다.
 * 스테이지가 깊을수록 늘고, 방울이 터지면 둘레의 반딧불이가 밝아지며 흩어졌다가 돌아온다.
 */
export const fireflyCount = (endless: boolean | undefined, n: number): number => (endless && n >= 20 && n < 30 ? 28 + (n - 20) * 4 : 0);

export interface Burst {
  x: number;
  y: number;
  /** 터진 때 (게임 시각, 초) */
  t: number;
}
/** 흩어짐이 남는 시간(초)과 닿는 거리(월드) */
const LIFE = 1.4;
const REACH = 240;
const bursts: Burst[] = [];
export function fireflyBurst(x: number, y: number, t: number): void {
  bursts.push({ x, y, t });
  if (bursts.length > 8) bursts.shift();
}

const frac = (v: number): number => v - Math.floor(v);

/** i번째 반딧불이의 월드 자리와 밝기(0~1). w·h는 마당 크기 */
export function firefly(i: number, time: number, w: number, h: number, recent: readonly Burst[] = bursts): { x: number; y: number; a: number } {
  let x = frac(i * 0.6180339 + 0.13) * w + Math.sin(time * 0.31 + i * 1.7) * 60 + Math.sin(time * 0.83 + i) * 18;
  let y = frac(i * 0.7548776 + 0.37) * h + Math.cos(time * 0.27 + i * 2.3) * 48 + Math.sin(time * 1.1 + i * 3) * 12;
  let a = 0.6 + 0.3 * Math.max(0, Math.sin(time * 1.9 + i * 2.1));
  for (const b of recent) {
    const age = time - b.t;
    // 새 스테이지는 시각이 0부터라 앞 스테이지의 것은 age가 음수다
    if (age < 0 || age >= LIFE) continue;
    const dx = x - b.x;
    const dy = y - b.y;
    const d = Math.hypot(dx, dy);
    if (d >= REACH) continue;
    const k = Math.sin((age / LIFE) * Math.PI) * (1 - d / REACH);
    x += (dx / (d || 1)) * k * 90;
    y += (dy / (d || 1)) * k * 90 - k * 50;
    a += k * 0.9;
  }
  return { x, y, a: Math.min(1, a) };
}
