import { describe, expect, it } from "vitest";
import { newSave } from "../src/progression/save.ts";
import { nextTargets } from "../src/progression/targets.ts";

describe("다음에 노릴 것", () => {
  it("짝 과제·새 친구·별이나 업적을 하나씩, 이번 판에 나아간 것을 앞세운다", () => {
    const before = newSave();
    const after = { ...before, runs: 4, totals: { ...before.totals, cushionPops: 40, poppedEnemies: 900 }, quests: { olly: [1000, 0, 7] } };
    const list = nextTargets(before, after, "olly");
    expect(list.map((t) => t.kind)).toEqual(["quest", "unlock", list[2]!.kind]);
    expect(["star", "award"]).toContain(list[2]!.kind);
    for (const t of list) expect(t.value).toBeLessThan(t.goal);
    expect(list[0]!.delta).toBeGreaterThan(0);
    expect(list[1]).toMatchObject({ char: "cue", value: 40, goal: 150, delta: 40 });
  });

  it("아무것도 안 나아가면 delta는 0이고, 열린 친구는 다시 나오지 않는다", () => {
    const s = { ...newSave(), unlocked: ["olly", "shepherd", "cue"] };
    const list = nextTargets(s, s, "olly");
    expect(list.every((t) => t.delta === 0)).toBe(true);
    expect(list.find((t) => t.kind === "unlock")?.char).not.toBe("cue");
  });
});
