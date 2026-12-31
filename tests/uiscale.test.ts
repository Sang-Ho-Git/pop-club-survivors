/** 메뉴·HUD 자동 배율: 스팀 PC의 흔한 화면들 */
import { describe, expect, it } from "vitest";
import { autoUiScale, chosenUiScale, UI_BASE, UI_MIN } from "../web/uiscale.ts";

describe("자동 UI 배율", () => {
  it("1280×720이 1이고, 넓거나 높은 화면은 짧은 쪽에 맞춘다", () => {
    const at = (w: number, h: number) => +autoUiScale(w, h, false).toFixed(3);
    expect([at(1280, 720), at(1280, 800), at(1920, 1080), at(1920, 1200), at(2560, 1080), at(3440, 1440), at(7680, 4320)]).toEqual([1, 1, 1.5, 1.5, 1.5, 2, 3]);
  });

  it("PC의 4:3·최소 창은 720p 배치가 들어가게 줄인다", () => {
    for (const [w, h] of [[1024, 768], [960, 540]] as const) {
      const s = autoUiScale(w, h, false);
      expect(s).toBeGreaterThanOrEqual(UI_MIN);
      expect(s).toBeLessThan(1);
      expect(w / s).toBeGreaterThanOrEqual(UI_BASE.w - 0.5);
      expect(h / s).toBeGreaterThanOrEqual(UI_BASE.h - 5);
    }
  });

  it("손가락 화면·좁은 창·세로 화면은 1 아래로 내리지 않는다", () => {
    expect(autoUiScale(960, 540, true)).toBe(1);
    expect(autoUiScale(844, 390, false)).toBe(1);
    expect(autoUiScale(390, 844, false)).toBe(1);
    expect(autoUiScale(1000, 1400, false)).toBe(1);
  });
});

describe("손으로 고른 배율", () => {
  it("PC 창에서는 옆으로 잘리지 않는 데까지만 키우고, 손가락 화면은 고른 대로", () => {
    expect(chosenUiScale(2, 1280, 720, false)).toBeCloseTo(1280 / 720);
    expect(chosenUiScale(1.75, 1280, 720, false)).toBe(1.75);
    expect(chosenUiScale(2, 1920, 1080, false)).toBe(2);
    expect(chosenUiScale(1, 960, 540, false)).toBe(1);
    expect(chosenUiScale(2, 390, 844, true)).toBe(2);
  });
});
