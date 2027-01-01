import { describe, expect, it } from "vitest";
import { stage } from "../src/data/index.ts";
import { hardStage } from "../src/progression/hard.ts";
import { RULES } from "../src/core/rules.ts";

// 초반 완화 (1/1, 사용자 결정): 2~5스테이지의 닿는 피해는 예전 값의 0.7배로 늘 걸린다.
// 하드는 스테이지 값에 배율을 곱하므로 같이 누그러진다.
describe("초반 완화: 2~5스테이지 접촉 피해 ×0.7", () => {
  const before = [1.18, 1.36, 1.4, 1.72];

  it("2~5스테이지 값은 예전 값의 0.7배다", () => {
    before.forEach((v, i) => expect(stage(`stage0${i + 2}`).contactMul).toBeCloseTo(v * 0.7, 6));
  });

  it("1스테이지와 6스테이지는 그대로다", () => {
    expect(stage("stage01").contactMul).toBe(1);
    expect(stage("stage06").contactMul).toBe(1.72);
  });

  it("하드에도 같이 적용된다", () => {
    before.forEach((v, i) => expect(hardStage(stage(`stage0${i + 2}`), i + 1).contactMul).toBeCloseTo(v * 0.7 * RULES.hard.earlyContactMul, 6));
  });
});
