import { describe, expect, it } from "vitest";
import { sparkleBurst } from "../web/sparkle-fx.ts";

describe("팡 반짝이와 움직임 줄이기", () => {
  it("움직임 줄이기에서는 날리지 않고 터진 자리 둘레에서 짧게 뜬다", () => {
    const pieces = sparkleBurst("star", "#fff", 100, 200, 8, 6, true);
    expect(pieces).toHaveLength(6);
    for (const p of pieces) {
      expect([p.vx, p.vy, p.ang, p.still]).toEqual([0, 0, 0, true]);
      expect(p.life).toBeLessThanOrEqual(0.5);
      expect(Math.hypot(p.x - 100, p.y - 200)).toBeCloseTo(24);
    }
  });
  it("평소에는 터진 자리에서 바깥으로 날린다", () => {
    for (const p of sparkleBurst("star", "#fff", 100, 200, 8)) {
      expect([p.x, p.y, p.still]).toEqual([100, 200, undefined]);
      expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(0);
    }
  });
});
