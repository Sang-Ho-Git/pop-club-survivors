/**
 * 짝 과제 꾸미기의 캐릭터 무늬: 발자국, 발밑 빛무리, 선택·결과 화면의 작은 표시가 같은 모양을 쓴다.
 * -10~10 칸에 그린 SVG 경로. line이면 채우지 않고 굵은 선으로 긋는다.
 */
export interface StepShape {
  d: string;
  line?: boolean;
  /** 걷는 쪽을 보고 찍힌다 (나머지는 바로 서서 좌우로 조금 기운다) */
  turn?: boolean;
}
const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const star = (n: number, a: number, b: number): string =>
  `M${Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? b : a;
    const t = (i / n) * Math.PI - Math.PI / 2;
    return `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`;
  }).join("L")}Z`;

const SHAPES: Record<string, StepShape> = {
  // 발바닥
  olly: { d: `M0 -1C5 -1 8 4 7 7C6 10 3 8 0 8S-6 10 -7 7C-8 4 -5 -1 0 -1Z${dot(-7.5, -2, 2.3)}${dot(-3, -6.5, 2.5)}${dot(3, -6.5, 2.5)}${dot(7.5, -2, 2.3)}`, turn: true },
  // 방패의 별
  shepherd: { d: star(5, 10, 4.6) },
  // 당구공 고리와 점
  cue: { d: `${dot(0, 0, 9)}${dot(0, 0, 5.5)}${dot(0, 0, 2.6)}` },
  // 물감 얼룩
  pale: { d: `M-7 -5C-4 -9 3 -8 5 -5C10 -5 9 1 7 3C8 8 2 8 0 6C-5 9 -9 5 -7 1C-10 -1 -9 -4 -7 -5Z${dot(8.5, 7.5, 1.7)}` },
  // 눈꽃
  frost: { d: "M0 -9V9M-7.8 -4.5L7.8 4.5M-7.8 4.5L7.8 -4.5M-2.5 -8L0 -5.5L2.5 -8M-2.5 8L0 5.5L2.5 8", line: true },
  // 폭죽 불꽃
  boomer: { d: star(8, 10, 5) },
  // 나뭇잎
  breeze: { d: "M-8 8C-10 -3 -2 -10 9 -9C10 2 3 10 -5 7L1 0L-7 6Z" },
  // 번개
  spark: { d: "M3 -10L-7 2H-1L-3 10L7 -2H1Z" },
  // 꽃
  sprout: { d: Array.from({ length: 5 }, (_, k) => dot(+(Math.sin((k * Math.PI * 2) / 5) * 5.6).toFixed(1), +(-Math.cos((k * Math.PI * 2) / 5) * 5.6).toFixed(1), 3.4)).join("") },
  // 바람개비
  yoyo: { d: "M0 0C-1 -7 4 -10 8 -8C6 -6 5 -3 0 0C7 -1 10 4 8 8C6 6 3 5 0 0C1 7 -4 10 -8 8C-6 6 -5 3 0 0C-7 1 -10 -4 -8 -8C-6 -6 -3 -5 0 0Z" },
  // 초승달
  twinkle: { d: "M4 -9A9.5 9.5 0 1 0 9 5A8 8 0 0 1 4 -9Z" },
  // 광대 마름모
  prank: { d: "M0 -10L6.5 0L0 10L-6.5 0Z" },
  // 체리
  gulp: { d: `${dot(-4.5, 5, 4.2)}${dot(5, 6, 4)}M-5 1Q-3 -6 4 -9Q8 -9 9 -6Q5 -5 3.5 -7Q5 -2 5.5 2.5L4 2.5Q3 -3 1.5 -5.5Q-3 -2 -3.5 1Z` },
  // 퍼지는 소리
  echo: { d: "M-6 -3A5 5 0 0 1 -6 3M-1.5 -6A9 9 0 0 1 -1.5 6M3.5 -8.5A13 13 0 0 1 3.5 8.5", line: true },
  // 구멍 난 동전
  stack: { d: `${dot(0, 0, 9)}M-1.8 -5H1.8V5H-1.8Z` },
  // 단추
  string: { d: `${dot(0, 0, 9.5)}${dot(-3, -3, 1.6)}${dot(3, -3, 1.6)}${dot(-3, 3, 1.6)}${dot(3, 3, 1.6)}` },
  // 조개
  wave: { d: "M-3 9H3L4 6C9 4 11 -1 9 -5C8 -8 5 -8 4.5 -6.5C4 -10 -4 -10 -4.5 -6.5C-5 -8 -8 -8 -9 -5C-11 -1 -9 4 -4 6ZM-0.9 -5V4H0.9V-5ZM-5.5 -3.5L-2.8 3.5L-1.8 3L-4.3 -4ZM5.5 -3.5L2.8 3.5L1.8 3L4.3 -4Z" },
  // 손바닥
  clap: { d: `M-6 2C-7 -2 6 -3 7 1C9 9 4 10 0 10S-6 8 -6 2Z${dot(-5.5, -5, 2)}${dot(-1.5, -7.5, 2.1)}${dot(2.8, -7.2, 2.1)}${dot(6.6, -4, 1.9)}${dot(-9, 2.5, 2)}`, turn: true },
  // 모래시계
  sand: { d: "M-8 -10H8V-7H6C6 -3 1.5 -2 1.5 0C1.5 2 6 3 6 7H8V10H-8V7H-6C-6 3 -1.5 2 -1.5 0C-1.5 -2 -6 -3 -6 -7H-8Z" },
  // 하트
  thump: { d: "M0 9C-14 -1 -9 -9 -4.5 -9C-1.5 -9 0 -7 0 -5C0 -7 1.5 -9 4.5 -9C9 -9 14 -1 0 9Z" },
};
export const stepShape = (id: string): StepShape => SHAPES[id] ?? { d: dot(0, 0, 5) };

/** 화면(DOM)에 쓰는 작은 표시 */
export function stepMark(id: string, color: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "-12 -12 24 24");
  s.setAttribute("class", "step-mark");
  s.setAttribute("aria-hidden", "true");
  const { d, line } = stepShape(id);
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", d);
  p.setAttribute("fill-rule", "evenodd");
  p.setAttribute("fill", line ? "none" : color);
  if (line) {
    p.setAttribute("stroke", color);
    p.setAttribute("stroke-width", "3");
    p.setAttribute("stroke-linecap", "round");
  }
  s.append(p);
  return s;
}
