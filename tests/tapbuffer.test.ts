import { describe, expect, it } from "vitest";
import { keepTap, TAP_BUFFER } from "../web/tapbuffer.ts";

const DT = 1 / 60;
/** 톡을 누른 때 남은 쿨다운이 cd일 때 던져지는가 */
function fires(cd: number): boolean {
  let held = 0;
  for (;;) {
    held = keepTap(held, cd, DT);
    cd = Math.max(0, cd - DT);
    if (held === 0) return cd === 0;
  }
}

describe("던지기 톡 쥐기", () => {
  it("쿨다운이 끝났거나 곧 끝나면 던진다", () => {
    for (const cd of [0, DT / 2, DT, 0.05, TAP_BUFFER - DT]) expect(fires(cd), String(cd)).toBe(true);
  });
  it("너무 일찍 누른 것은 버린다", () => {
    for (const cd of [TAP_BUFFER + DT, 0.4, 0.55]) expect(fires(cd), String(cd)).toBe(false);
  });
});
