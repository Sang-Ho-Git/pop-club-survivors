import { describe, expect, it } from "vitest";
import { popProcs } from "../src/combat/procs.ts";
import { addPassive } from "../src/progression/passives.ts";
import { emptyGame, put, run } from "./helpers.ts";

/** 격자를 갱신하려고 한 틱 돌린 뒤 발동시킨다 */
function setup(passive: string, color: "red" | "blue", dx: number) {
  const g = emptyGame();
  addPassive(g, passive);
  const e = put(g, color, g.player.x + dx, g.player.y);
  run(g, 1);
  e.state = "walk";
  g.events.length = 0;
  return { g, e };
}

describe("조건부 패시브", () => {
  it("길잡이 별: 색 공 팝이면 같은 색이 그 자리로 끌려와 멈추고, 잠시는 다시 안 나간다", () => {
    const { g, e } = setup("guiding_star", "red", 100);
    popProcs(g, g.player.x, g.player.y, "red", 0, "ball");
    expect(e.state).toBe("stunned");
    expect(e.x - g.player.x).toBeLessThan(100);
    expect(g.events.filter((ev) => ev.type === "star-pull")).toHaveLength(1);
    popProcs(g, g.player.x, g.player.y, "red", 0, "ball");
    expect(g.events.filter((ev) => ev.type === "star-pull")).toHaveLength(1);
  });

  it("길잡이 별: 다른 색이거나 공이 아니면 안 움직인다", () => {
    const { g, e } = setup("guiding_star", "blue", 100);
    popProcs(g, g.player.x, g.player.y, "red", 0, "ball");
    popProcs(g, g.player.x, g.player.y, "blue", 0, "kick");
    expect(e.state).toBe("walk");
  });

  it("원심 장치: 연쇄 ×3부터 둘레를 날리고 연쇄를 잇는다", () => {
    const { g, e } = setup("centrifuge", "red", 90);
    popProcs(g, g.player.x, g.player.y, "red", 1, "ball");
    expect(e.state).toBe("walk");
    popProcs(g, g.player.x, g.player.y, "red", 2, "ball");
    expect(e.state).toBe("launched");
    expect(e.chainDepth).toBe(3);
    expect(e.chainT).toBeGreaterThan(0);
  });
});
