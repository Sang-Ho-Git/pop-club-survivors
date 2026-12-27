/** 게임패드 메뉴 이동: 화면에 놓인 자리를 따라 고른다 (목록 순서로만 가면 격자에서 아래를 눌러도 옆 칸으로 갔다) */
export type PadDir = "up" | "down" | "left" | "right";
export type Box = { left: number; top: number; width: number; height: number };

/** 지금 칸(from)에서 dir 쪽의 다음 칸 번호. 그쪽에 아무것도 없으면 반대쪽 끝으로 돈다 */
export function padNext(boxes: readonly Box[], from: number, dir: PadDir): number {
  const here = boxes[from];
  if (!here) return 0;
  const vertical = dir === "up" || dir === "down";
  const sign = dir === "down" || dir === "right" ? 1 : -1;
  const main = (b: Box): number => (vertical ? b.top + b.height / 2 : b.left + b.width / 2) * sign;
  /** 옆으로 벗어난 거리: 겹치면 0 */
  const side = (b: Box): number => {
    const [a0, a1, b0, b1] = vertical ? [here.left, here.left + here.width, b.left, b.left + b.width] : [here.top, here.top + here.height, b.top, b.top + b.height];
    return Math.max(0, Math.max(a0, b0) - Math.min(a1, b1));
  };
  const off = (b: Box): number => Math.abs(vertical ? b.left + b.width / 2 - (here.left + here.width / 2) : b.top + b.height / 2 - (here.top + here.height / 2));
  const half = (vertical ? here.height : here.width) / 2;
  let best = -1;
  let score = Infinity;
  boxes.forEach((b, i) => {
    const d = main(b) - main(here);
    // 가운데가 지금 칸 절반 넘게 그쪽에 있어야 다른 줄(칸)로 본다
    if (i === from || d <= half) return;
    // 좌우는 같은 줄 안에서만 (줄이 다르면 아래에서 순서대로 넘어간다)
    if (!vertical && side(b) > 0) return;
    const s = d + side(b) * 3 + off(b) * 0.2;
    if (s < score) (score = s), (best = i);
  });
  if (best >= 0) return best;
  // 줄 끝의 좌우는 앞뒤 순서로
  if (!vertical) return (from + sign + boxes.length) % boxes.length;
  // 위아래 끝: 반대쪽 끝 줄에서 가장 가까운 칸
  const far = Math.min(...boxes.map(main));
  boxes.forEach((b, i) => {
    // 끝 줄 안에서만 고른다 (멀리 옆에 있다는 이유로 제자리에 남지 않게)
    if (main(b) - far > half) return;
    const s = off(b);
    if (s < score) (score = s), (best = i);
  });
  return best;
}
