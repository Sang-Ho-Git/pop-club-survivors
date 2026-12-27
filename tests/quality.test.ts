import { describe, expect, it } from "vitest";
import { adapt, frameDt, lowEffects, MAX_FRAME_DT, MIN_SCALE, newQuality } from "../web/quality.ts";
import type { FxMode, Quality } from "../web/quality.ts";

const feed = (q: Quality, gap: number, n: number, mode: FxMode = "auto", max = 1): void => {
  for (let i = 0; i < n; i++) adapt(q, gap, mode, max);
};

describe("느린 PC 화질 단계", () => {
  it("빠르면 아무것도 바꾸지 않는다", () => {
    const q = newQuality(1);
    feed(q, 16.7, 600);
    expect(q.scale).toBe(1);
    expect(lowEffects(q, "auto")).toBe(false);
  });

  it("느리면 해상도를 바닥까지 낮추고, 그래도 느리면 효과를 줄인다", () => {
    const q = newQuality(1);
    feed(q, 40, 60);
    expect(q.scale).toBe(0.8);
    expect(q.autoLow).toBe(false);
    feed(q, 40, 600);
    expect(q.scale).toBe(MIN_SCALE);
    expect(lowEffects(q, "auto")).toBe(true);
  });

  it("끔이면 해상도는 1 아래로 내려가지 않고 효과도 그대로, 켬이면 늘 줄인다", () => {
    const q = newQuality(2);
    feed(q, 60, 1000, "off", 2);
    expect(q.scale).toBe(1);
    expect(lowEffects(q, "off")).toBe(false);
    expect(lowEffects(newQuality(1), "on")).toBe(true);
  });

  it("아주 느리면 60프레임을 기다리지 않고 판단한다", () => {
    const q = newQuality(1);
    feed(q, 150, 15);
    expect(q.scale).toBe(0.8);
  });
});

describe("프레임 시간", () => {
  it("가려졌던 창이 돌아온 첫 프레임도 0.1초를 넘지 않는다 (시간이 거꾸로 가지도 않는다)", () => {
    expect(frameDt(1016, 1000)).toBeCloseTo(0.016);
    expect(frameDt(600_000, 1000)).toBe(MAX_FRAME_DT);
    expect(frameDt(900, 1000)).toBe(0);
  });
});

it("해상도 바닥에서 45fps에 못 미치면 효과를 줄이고, 그 위면 두고 본다", () => {
  const slow = newQuality(MIN_SCALE);
  feed(slow, 23, 60);
  expect(lowEffects(slow, "auto")).toBe(true);
  const fine = newQuality(MIN_SCALE);
  feed(fine, 21.5, 600);
  expect(lowEffects(fine, "auto")).toBe(false);
});
