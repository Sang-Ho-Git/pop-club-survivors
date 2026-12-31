import { describe, expect, it } from "vitest";
import { adapt, backdropScale, flatten, floorBlit, fogRects, frameDt, lowEffects, MAX_FRAME_DT, MIN_SCALE, newQuality, newRefresh, observeGap, refreshMs } from "../web/quality.ts";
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

  it("중앙값이 60fps여도 셋에 하나를 놓치면 되돌리지 않고, 고르게 빨라지면 되돌린다", () => {
    const q = newQuality(1);
    feed(q, 40, 600);
    for (let i = 0; i < 1800; i++) adapt(q, i % 3 === 0 ? 33.4 : 16.7, "auto", 1);
    expect(q.autoLow).toBe(true);
    expect(q.scale).toBe(MIN_SCALE);
    feed(q, 16.7, 400);
    expect(q.autoLow).toBe(false);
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

describe("그리기 값", () => {
  it("1080p까지는 바닥을 1:1로 두고, 그 위로는 600만 픽셀에서 멈춘다", () => {
    const at1080 = Math.min(1080 / 620, 1920 / 1102);
    expect(backdropScale(1920, 1080, at1080)).toBe(at1080);
    expect(backdropScale(1920, 1080, 1440 / 620) ** 2 * 1920 * 1080).toBeCloseTo(6_000_000);
  });

  it("1:1 복사는 원본 좌표가 정수, 늘릴 때는 그대로", () => {
    expect(floorBlit(-500.4, -300.6, 0, 0, 1920, 1080, 1)).toEqual([500, 301, 1920, 1080]);
    expect(floorBlit(-500, -300, 0, 0, 100, 100, 0.5)).toEqual([250, 150, 50, 50]);
    // 원본 끝을 넘지 않는다
    expect(floorBlit(-1423.5, -0.5, 0, 0, 1921, 1080, 1, 3344, 1881)).toEqual([1423, 1, 1921, 1080]);
    expect(floorBlit(-1423.6, 0, 0, 0, 1921, 1080, 1, 3344, 1881)[0]).toBe(1423);
  });

  it("안개 조각은 겹치지 않고, 안쪽 원 가운데만 빼고 화면을 다 덮는다", () => {
    const cw = 160;
    const ch = 90;
    for (const [px, py, outer] of [[80, 45, 40], [3.3, 88.7, 55], [150.5, 10.2, 300], [80, 45, 4], [-20, 45, 30]] as const) {
      const { solid, shade } = fogRects(px, py, outer, outer * 0.55, cw, ch);
      const hit = new Uint8Array(cw * ch);
      for (const [x, y, w, h] of [...solid, ...shade]) {
        for (const v of [x, y, w, h]) expect(Number.isInteger(v)).toBe(true);
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) hit[j * cw + i]!++;
      }
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++) {
          const n = hit[j * cw + i]!;
          expect(n).toBeLessThanOrEqual(1);
          // 칠하지 않은 곳은 안쪽 원 안 (원래도 투명)
          if (n === 0) expect(Math.hypot(i + 0.5 - px, j + 0.5 - py)).toBeLessThanOrEqual(outer * 0.55);
        }
      // 단색 칸은 바깥 원 밖 (원래도 끝 색)
      for (const [x, y, w, h] of solid) expect(Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h))).toBeGreaterThanOrEqual(outer - 1);
    }
  });
});

describe("안개 겹 합치기", () => {
  it("합친 한 번의 칠은 차례로 덮은 것과 같은 색이다", () => {
    const layers = [[30, 32, 82, 0.87], [150, 160, 232, 0.13], [150, 160, 232, 0.12]] as const;
    const [r, g, b, a] = flatten(layers);
    for (const under of [[0, 0, 0], [255, 255, 255], [200, 40, 90]]) {
      let c = under;
      for (const [lr, lg, lb, la] of layers) c = [lr * la + c[0]! * (1 - la), lg * la + c[1]! * (1 - la), lb * la + c[2]! * (1 - la)];
      const once = [r * a + under[0]! * (1 - a), g * a + under[1]! * (1 - a), b * a + under[2]! * (1 - a)];
      once.forEach((v, i) => expect(v).toBeCloseTo(c[i]!, 6));
    }
  });
});

describe("화면 갱신 간격에 맞춘 문턱", () => {
  const play = (hz: number, gap: number, frames = 600): Quality => {
    const r = newRefresh();
    const q = newQuality(1);
    for (let i = 0; i < 120; i++) observeGap(r, 1000 / hz);
    for (let i = 0; i < frames; i++) {
      observeGap(r, gap);
      adapt(q, gap, "auto", 1, refreshMs(r));
    }
    return q;
  };

  it("30Hz·50Hz·60Hz·144Hz에서 화면을 다 채우면 낮추지 않는다", () => {
    for (const hz of [30, 50, 60, 144]) {
      const q = play(hz, 1000 / hz + 0.2);
      expect([hz, q.scale, q.autoLow]).toEqual([hz, 1, false]);
    }
  });

  it("그 화면에서도 정말 느리면 낮춘다", () => {
    expect(play(30, 50).scale).toBe(MIN_SCALE);
    expect(play(50, 30).scale).toBe(MIN_SCALE);
    expect(play(60, 33.4).scale).toBe(MIN_SCALE);
    expect(play(144, 25).autoLow).toBe(true);
  });

  it("도중에 30Hz로 바뀌면 낮췄던 것을 1분쯤 뒤 되돌린다", () => {
    const r = newRefresh();
    const q = newQuality(1);
    for (let i = 0; i < 120; i++) observeGap(r, 1000 / 60);
    for (let i = 0; i < 30 * 180; i++) {
      observeGap(r, 33.4);
      adapt(q, 33.4, "auto", 1, refreshMs(r));
    }
    expect([q.scale, q.autoLow]).toEqual([1, false]);
  });
});
