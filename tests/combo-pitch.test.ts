import { describe, expect, it } from "vitest";
import { comboPitch } from "../web/audio.ts";

describe("연쇄 음높이", () => {
  it("3옥타브까지는 한 단계마다 올라간다", () => {
    for (let s = 1; s <= 15; s++) expect(comboPitch(s)).toBeGreaterThan(comboPitch(s - 1));
  });
  it("아무리 긴 연쇄도 들리는 높이에 머문다", () => {
    // 팝 소리는 이 음에서 최대 1.7×0.6배까지, 쿠션은 1.5배까지 미끄러진다
    for (const s of [16, 28, 60, 500]) expect(comboPitch(s)).toBe(comboPitch(15));
    expect(comboPitch(500) * 1.7).toBeLessThan(8000);
  });
});
