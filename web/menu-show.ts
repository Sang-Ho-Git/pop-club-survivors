/**
 * 제목 화면의 '팡 쇼': 판 양옆의 빈 하늘에서 번갈아, 같은 색 방울 둘에 색 공이 날아가 붙어 팡! 터지고
 * 튕겨 나간 방울이 옆의 짝을 이어 터뜨린다. 글을 읽지 않아도 무엇을 하는 게임인지 보이게 한다.
 * 그림뿐이고 세이브·판과는 관계없다. 한 번에 5.2초짜리 장면이 되풀이된다.
 */
import type { MatchColor } from "../src/core/types.ts";

const INK = "#170f3a";
const LOOP = 5.2;
const PAIRS: readonly (readonly [MatchColor, MatchColor])[] = [["red", "blue"], ["yellow", "green"], ["blue", "yellow"], ["green", "red"]];
/** 때: 방울이 모여든다 → 친구가 겨눠 공을 던진다 → 붙어서 셋이 된다 → 첫 팡 → 튕긴 방울이 옆 짝에 닿아 둘째 팡 */
const THROW = 1.1;
const STICK = 1.6;
const POP1 = 1.86;
const POP2 = 2.36;

/** 팡이 터진 직후 친구들이 뛰어오르는 높이(0~1) [왼쪽, 오른쪽]. 둘째 팡에 한 번 더 */
export function showCheer(time: number): [number, number] {
  const n = Math.floor(time / LOOP);
  const t = time - n * LOOP;
  const hop = (at: number): number => (t > at && t < at + 0.46 ? Math.sin(((t - at) / 0.46) * Math.PI) : 0);
  const k = Math.max(hop(POP1) * 0.7, hop(POP2));
  return n % 2 ? [0, k] : [k, 0];
}

type Bubble = (color: MatchColor, x: number, y: number, r: number, face: boolean) => void;
const ease = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

/** room은 판 옆의 빈 폭 (캔버스 px). 자리가 좁으면 그리지 않는다. pop은 "팡!"의 글, color는 방울 색 */
export function drawMenuShow(ctx: CanvasRenderingContext2D, time: number, room: number, pop: string, palette: (c: MatchColor) => string, bubble: Bubble): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const u = Math.min(w, h) / 720;
  if (room < 190 * u) return;
  const n = Math.floor(time / LOOP);
  const t = time - n * LOOP;
  const right = n % 2 === 1;
  const [a, b] = PAIRS[n % PAIRS.length]!;
  const wide = Math.min(room, 420 * u);
  // 판에서 가까운 쪽 빈자리의 가운데. 장면은 판 쪽으로 이어진다
  const cx = right ? w - room / 2 : room / 2;
  const cy = h * (0.5 + 0.05 * Math.sin(n * 2.4));
  const dir = right ? -1 : 1;
  const r = 24 * u;
  const A: [number, number] = [cx - dir * wide * 0.17, cy + 26 * u];
  const B: [number, number] = [cx + dir * wide * 0.2, cy - 44 * u];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  const come = ease(t / 0.8);
  const bob = Math.sin(time * 2.6) * 4 * u;
  // 둘씩 모여든 방울
  const pair = (c: MatchColor, [x, y]: [number, number], out: number): void => {
    for (const s of [-1, 1]) bubble(c, x + s * (r * 0.98 + (1 - come) * 90 * u), y + s * 5 * u + bob + (1 - come) * out * u, r, true);
  };
  ctx.globalAlpha = come;
  if (t < STICK) pair(a, A, 70);
  if (t < POP2) pair(b, B, -70);
  ctx.globalAlpha = 1;
  // 날아오는 색 공: 아래쪽 친구가 던진 것처럼 포물선으로. 던지기 전에는 겨누는 점선
  const from: [number, number] = [cx - dir * wide * 0.34, h * 0.86];
  const land: [number, number] = [A[0] - dir * r * 0.1, A[1] + r * 1.62];
  const at = (q: number): [number, number] => [from[0] + (land[0] - from[0]) * q, from[1] + (land[1] - from[1]) * q - Math.sin(q * Math.PI) * 70 * u];
  if (t >= 0.55 && t < STICK) {
    ctx.fillStyle = "#fff8e7";
    const gone = t < THROW ? 0 : (t - THROW) / (STICK - THROW);
    for (let q = 1; q < 9; q++) {
      if (q / 9 <= gone) continue;
      const [x, y] = at(q / 9);
      ctx.globalAlpha = 0.75 * Math.min(1, (t - 0.55) * 4) * (t < THROW ? 1 : 0.6);
      ctx.beginPath();
      ctx.arc(x, y, 3.4 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (t >= THROW && t < STICK) {
    const k = (t - THROW) / (STICK - THROW);
    const [x, y] = at(k);
    const [px, py] = at(Math.max(0, k - 0.16));
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = palette(a);
    ctx.lineWidth = r * 1.05;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    bubble(a, x, y, r * 0.8, false);
  }
  // 붙었다: 셋이 한 덩이로 부풀고 흰 테가 둘러진다 (붙자마자 터지면 '셋이 모였다'가 안 보였다)
  if (t >= STICK && t < POP1) {
    const k = (t - STICK) / (POP1 - STICK);
    const swell = 1 + 0.16 * k;
    const three: [number, number][] = [[A[0] - r * 0.98, A[1] - 5 * u + bob], [A[0] + r * 0.98, A[1] + 5 * u + bob], [land[0], land[1] + bob]];
    ctx.strokeStyle = "#fff8e7";
    ctx.lineWidth = r * 2 * swell + 12 * u;
    ctx.globalAlpha = 0.55 + 0.45 * k;
    ctx.beginPath();
    for (const [x, y] of three) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (const [x, y] of three) bubble(a, x, y, r * swell, true);
  }
  // 첫 팡에서 튕겨 나가 옆 짝에 부딪히는 방울
  if (t >= POP1 && t < POP2) {
    const k = (t - POP1) / (POP2 - POP1);
    const x = A[0] + (B[0] - A[0]) * k;
    const y = A[1] + (B[1] - A[1]) * k;
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = palette(b);
    ctx.lineWidth = r * 1.3;
    ctx.beginPath();
    ctx.moveTo(x - (B[0] - A[0]) * 0.28 * Math.min(1, k * 3), y - (B[1] - A[1]) * 0.28 * Math.min(1, k * 3));
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    bubble(b, x, y, r, true);
  }
  // 글은 판 옆의 빈자리 안에 (영어는 길어 판 뒤로 잘렸다)
  const free: [number, number] = right ? [w - room + 14 * u, w - 14 * u] : [14 * u, room - 14 * u];
  burst(ctx, A, t - POP1, palette(a), u, pop, 1, free);
  burst(ctx, B, t - POP2, palette(b), u, `${pop} ×2`, 1.25, free);
  ctx.restore();
}

/** 터지는 순간: 물감 자국, 고리, 껍질 조각, 글 */
function burst(ctx: CanvasRenderingContext2D, [x, y]: [number, number], t: number, color: string, u: number, word: string, big: number, [from, to]: [number, number]): void {
  if (t < 0 || t > 1.5) return;
  if (t < 0.5) {
    const k = t / 0.5;
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let q = 0; q < 30; q++) {
      const a = (q / 30) * Math.PI * 2;
      const d = (44 + 34 * ease(k)) * big * u * (0.84 + 0.16 * Math.sin(a * 5 + x));
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.fill();
    ctx.globalAlpha = 1 - k;
    for (const [col, lw] of [[INK, 11], [color, 6]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * (1 - k * 0.6) * u;
      ctx.beginPath();
      ctx.arc(x, y, (28 + 74 * ease(k)) * big * u, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (t < 0.85) {
    const k = t / 0.85;
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    for (let q = 0; q < 11; q++) {
      const a = (q / 11) * Math.PI * 2 + x;
      const sp = (150 + (q % 3) * 60) * big * u;
      const px = x + Math.cos(a) * sp * t;
      const py = y + Math.sin(a) * sp * t + 260 * u * t * t;
      const turn = a + t * 8;
      const s = (q % 2 ? 9 : 6.5) * u;
      ctx.beginPath();
      if (q % 3 === 0) {
        for (let p = 0; p < 10; p++) {
          const b = (p / 10) * Math.PI * 2 + turn;
          const d = p % 2 ? s * 0.55 : s * 1.2;
          ctx.lineTo(px + Math.cos(b) * d, py + Math.sin(b) * d);
        }
        ctx.closePath();
      } else {
        ctx.arc(px, py, s, turn - 0.8, turn + 0.8);
        ctx.arc(px + Math.cos(turn) * s * 0.1, py + Math.sin(turn) * s * 0.1, s * 0.45, turn + 1, turn - 1, true);
        ctx.closePath();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4 * u;
      ctx.stroke();
      ctx.fillStyle = q % 3 === 0 ? "#fff3c4" : color;
      ctx.fill();
    }
  }
  const pop = t < 0.1 ? 0.5 + t * 8 : t < 0.2 ? 1.3 - (t - 0.1) * 3 : 1;
  ctx.globalAlpha = Math.min(1, (1.5 - t) * 3);
  ctx.save();
  ctx.font = `${Math.round(40 * big * u)}px "Bagel Fat One", Jua, sans-serif`;
  const half = ctx.measureText(word).width / 2 + 8 * u;
  const fit = Math.min(1, (to - from) / (half * 2));
  ctx.translate(Math.min(to - half * fit, Math.max(from + half * fit, x)), y - 14 * u - 26 * u * ease(t / 1.2));
  ctx.rotate(-0.07);
  ctx.scale(pop * fit, pop * fit);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10 * u;
  ctx.strokeText(word, 0, 3 * u);
  ctx.strokeText(word, 0, 0);
  ctx.fillStyle = "#ffe14d";
  ctx.fillText(word, 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;
}
