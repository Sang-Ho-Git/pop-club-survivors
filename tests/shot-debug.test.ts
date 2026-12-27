import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("촬영 점검 값", () => {
  it("주소 해시 없는 보통 판에서는 꺼져 있다 (__pop.shot은 자동 플레이에서만 채우고, keep도 거기서만 듣는다)", () => {
    const src = readFileSync(new URL("../web/main.ts", import.meta.url), "utf8");
    expect(src).toContain("if (auto) autoTick(dt);");
    expect(src.indexOf("dbg.shot = {")).toBeGreaterThan(src.indexOf("function autoTick("));
    expect(src).toContain("if (auto && g) g.weapons = g.weapons.slice(0, n);");
  });
});
