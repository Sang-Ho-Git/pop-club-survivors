/** 게임패드 메뉴 이동 */
import { describe, expect, it } from "vitest";
import { padNext } from "../web/padnav.ts";
import type { Box, PadDir } from "../web/padnav.ts";

const box = (left: number, top: number, width = 100, height = 50): Box => ({ left, top, width, height });
/** 3×3 격자 + 아래 넓은 단추 하나 */
const grid = [...Array.from({ length: 9 }, (_, i) => box((i % 3) * 120, Math.floor(i / 3) * 70)), box(0, 250, 340)];

describe("padNext", () => {
  it("격자에서는 위아래가 줄을, 좌우가 칸을 옮긴다", () => {
    expect(padNext(grid, 4, "up")).toBe(1);
    expect(padNext(grid, 4, "down")).toBe(7);
    expect(padNext(grid, 4, "left")).toBe(3);
    expect(padNext(grid, 4, "right")).toBe(5);
  });

  it("줄 끝의 좌우는 앞뒤 순서로 넘어가고, 위아래 끝은 반대쪽으로 돈다", () => {
    expect(padNext(grid, 2, "right")).toBe(3);
    expect(padNext(grid, 0, "left")).toBe(9);
    expect(padNext(grid, 9, "down")).toBeLessThan(3);
    expect(padNext(grid, 1, "up")).toBe(9);
  });

  it("어느 칸이든 네 방향만으로 모두 닿는다", () => {
    const uneven = [box(300, 0, 200, 80), box(0, 120), box(120, 120), box(260, 130), box(0, 200, 500), box(10, 300, 60, 30), box(400, 300, 60, 30)];
    for (const layout of [grid, uneven]) {
      const seen = new Set([0]);
      for (const i of seen) for (const d of ["up", "down", "left", "right"] as PadDir[]) seen.add(padNext(layout, i, d));
      expect(seen.size).toBe(layout.length);
    }
  });
});
