/**
 * 새 스테이지가 열리는 짧은 전환: 어두운 막에서 주인공 자리를 가운데로 물결 테의 구멍이 벌어진다.
 * 그림뿐이다. 판은 이미 흐르고 있고(시작 직후에는 방울이 없다) 저장·이어 하기와도 관계없다.
 */
export const WIPE_TIME = 0.36;
const BANDS = ["#8fe0ff", "#ffe08a", "#ff9ac0"] as const;

/** k: 0 → 1. calm이면 움직임 없이 막만 옅어진다 */
export function drawStageWipe(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, calm: boolean): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.save();
  if (calm) {
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = "#170f3a";
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.12;
  const open = far * k ** 1.7;
  const band = Math.min(w, h) * 0.04;
  // 바깥 막부터 안쪽 띠까지: 구멍 둘레가 구름처럼 볼록볼록하다
  const hole = (r: number): void => {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    for (let q = 0; q <= 96; q++) {
      const a = (q / 96) * Math.PI * 2;
      const d = Math.max(0, r) * (0.95 + 0.07 * Math.abs(Math.sin(a * 6 + k)));
      if (q === 0) ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill("evenodd");
  };
  for (const [i, color] of [...BANDS, "#170f3a"].entries()) {
    ctx.fillStyle = color;
    hole(open + i * band * Math.min(1, k * 4));
  }
  ctx.restore();
}
