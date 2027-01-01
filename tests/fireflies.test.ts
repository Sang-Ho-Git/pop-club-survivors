import { describe, expect, it } from "vitest";
import { firefly, fireflyCount } from "../web/fireflies.ts";

describe("끝없는 밤의 반딧불이", () => {
  it("끝없는 밤 20~29에만 있고 깊을수록 늘어난다", () => {
    expect(fireflyCount(false, 25)).toBe(0);
    expect(fireflyCount(true, 19)).toBe(0);
    expect(fireflyCount(true, 30)).toBe(0);
    expect(fireflyCount(true, 29)).toBeGreaterThan(fireflyCount(true, 20));
  });
  it("가까이에서 터지면 밀려나며 밝아지고, 지나간 것은 남지 않는다", () => {
    const calm = firefly(3, 10, 1920, 1080, []);
    const burst = [{ x: calm.x - 40, y: calm.y, t: 9.4 }];
    const hit = firefly(3, 10, 1920, 1080, burst);
    expect(hit.x).toBeGreaterThan(calm.x);
    expect(hit.a).toBeGreaterThan(calm.a);
    expect(firefly(3, 12, 1920, 1080, burst)).toEqual(firefly(3, 12, 1920, 1080, []));
    expect(firefly(3, 1, 1920, 1080, burst)).toEqual(firefly(3, 1, 1920, 1080, []));
  });
});
