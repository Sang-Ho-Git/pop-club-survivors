/**
 * 카메라와 '보이는 네모'. 화면 그리기(web/render.ts)와 시뮬의 판정(방울이 나오는 곳, 색 폭탄)이 같은 식을 쓴다.
 * 카메라는 주인공을 따라가다 벽에서 멈춘다. 그래서 '보이는 곳'은 주인공 중심이 아니라 카메라 중심이다.
 */
import { RULES } from "./rules.ts";
import type { Game } from "./types.ts";

/** 보이는 크기가 vw×vh일 때 카메라 중심. 위아래는 HUD 높이만큼 벽 밖으로 더 밀린다 */
export function cameraCenter(px: number, py: number, arenaW: number, arenaH: number, vw: number, vh: number): { x: number; y: number } {
  const clamp = (c: number, half: number, size: number, lo = 0, hi = 0): number => (half * 2 >= size ? size / 2 : Math.min(size - half + hi, Math.max(half - lo, c)));
  return { x: clamp(px, vw / 2, arenaW), y: clamp(py, vh / 2, arenaH, vh * RULES.camera.hudTop, vh * RULES.camera.hudBottom) };
}

export interface Box {
  x: number;
  y: number;
  hw: number;
  hh: number;
}

const boxAt = (g: Game, w: number, h: number): Box => ({ ...cameraCenter(g.player.x, g.player.y, g.arena.w, g.arena.h, w, h), hw: w / 2, hh: h / 2 });

/**
 * 판정에 쓰는 보이는 네모들.
 * 가로 화면은 창 크기와 상관없이 고정한다: 화면에 따라 난이도·결정성이 달라지지 않고, 어느 화면에서도 이 밖은 안 보인다.
 * 첫째는 지원하는 가장 넓은 비율(2.4:1, 높이 720), 둘째는 가장 높은 비율(4:3, 높이 826: 위·아래 벽에서 카메라가 다르게 멈춘다).
 * 세로 화면(폰)은 모양이 전혀 달라 실제 보이는 크기 하나를 쓴다.
 */
export function judgeViews(g: Game): [Box, Box] {
  if (g.view.h > g.view.w) {
    const b = boxAt(g, g.view.w, g.view.h);
    return [b, b];
  }
  const { judgeW, judgeH, tallH } = RULES.camera;
  return [boxAt(g, judgeW, judgeH), boxAt(g, judgeW, tallH)];
}
