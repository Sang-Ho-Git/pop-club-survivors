/** 보름달 방울과 무지개 대왕 */
import { note, INK, TAU, HEX, COLORS, clamp, put, squash } from "./kit.js";

/** open 0(감음)~1(부릅뜸). 게임의 나른한 눈은 0.55쯤 */
export function moonking(ctx, p, t) {
  const { x, y, r, sqx = 0, open = 0, look = [0, 0] } = p;
  note(ctx, "달", x, y, sqx);
  ctx.save();
  ctx.translate(x, y);
  // 옆에서 받은 충격이라 가로로 눌린다
  const [a, b] = squash(sqx);
  ctx.scale(b, a);
  ctx.rotate(0.02 * Math.sin(t * 1.3));
  ctx.scale(r / 100, r / 100);
  const glow = ctx.createRadialGradient(0, 0, 90, 0, 0, 260);
  glow.addColorStop(0, "rgba(255,238,176,0.4)");
  glow.addColorStop(1, "rgba(255,238,176,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-260, -260, 520, 520);
  put(ctx, "bubble.blue", -115, -115);
  put(ctx, "moonking.rest", -200, -260);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(35, -8, 22, 25, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(35 + look[0] * 9 * s, -2 + look[1] * 12, 11.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(31 + look[0] * 9 * s, -7 + look[1] * 12, 3.6, 0, TAU);
    ctx.fill();
    // 눈꺼풀
    const ly = -36 + 56 * (1 - open);
    ctx.fillStyle = "#cfc4f4";
    ctx.beginPath();
    ctx.rect(5, -40, 60, ly + 40);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(35, -8, 22, 25, 0, 0, TAU);
    ctx.stroke();
    // 속눈썹
    const e = clamp(1 - open) * 16;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(57, -12 + e);
    ctx.lineTo(72, -21 + e * 1.4);
    ctx.moveTo(57, -4 + e);
    ctx.lineTo(74, -7 + e * 1.4);
    if (p.brow) {
      ctx.moveTo(14, -47);
      ctx.lineTo(52, -44);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-9, 48);
  ctx.quadraticCurveTo(0, p.brow ? 46 : 54, 9, 48);
  ctx.stroke();
  ctx.restore();
}

/** 무지개 대왕. (x, y)는 발밑. hue: 0~4로 흐르는 몸 색. crown: {dx, dy, rot} | false */
export function rainbowking(ctx, p, t) {
  const { x, y, r, sq = 0, rot = 0, look = [0, 0], lid = 0, wide = 1, hue = 0, crown = {}, dark = 0 } = p;
  note(ctx, "대왕", x, y, sq);
  const [sx, sy] = squash(sq);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale((sx * r) / 100, (sy * r) / 100);
  ctx.translate(0, -103);
  const i = Math.floor(hue) % 4;
  const f = hue - Math.floor(hue);
  put(ctx, `bubble.${COLORS[i]}`, -115, -115);
  const mixk = clamp((f - 0.7) / 0.3);
  if (mixk > 0) put(ctx, `bubble.${COLORS[(i + 1) % 4]}`, -115, -115, mixk);
  put(ctx, "king.rest", -200, -260);
  ctx.lineCap = ctx.lineJoin = "round";
  if (dark) {
    ctx.fillStyle = `rgba(16,6,40,${dark})`;
    ctx.beginPath();
    ctx.arc(0, 0, 106, 0, TAU);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 34, -10);
    ctx.scale(wide, wide * Math.max(0.07, 1 - lid));
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 25, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(look[0] * 9, 3 + look[1] * 12, 11 / wide, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(look[0] * 9 - 3.5, -1 + look[1] * 12, 3.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (p.mouth) {
    // 콧수염 밑의 입
    ctx.fillStyle = "#8c1c48";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 54, 16 + 8 * p.mouth, 4 + 15 * p.mouth, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  if (crown) {
    ctx.save();
    ctx.translate(crown.dx ?? 0, (crown.dy ?? 0) - 60);
    ctx.rotate(crown.rot ?? 0);
    ctx.translate(0, 60);
    put(ctx, "king.crown", -200, -260);
    ctx.restore();
  }
  ctx.restore();
  void [t, HEX];
}
