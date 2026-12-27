import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/data/index.ts";
import { ACHIEVEMENTS } from "../src/progression/achievements.ts";
import { questsOf } from "../src/progression/quests.ts";
import { nextGoal } from "../src/progression/goal.ts";
import { newSave, type SaveData } from "../src/progression/save.ts";
import { nextTargets } from "../src/progression/targets.ts";
import { nextUnlock } from "../src/progression/unlocks.ts";

const played = (over: Partial<SaveData["totals"]> = {}): SaveData => {
  const s = newSave();
  return { ...s, runs: 8, totals: { ...s.totals, ...over }, characters: { olly: { runs: 8, wins: 0, bestStage: 4 } } };
};

describe("다음에 노릴 것", () => {
  it("짝 과제·새 친구·별이나 업적을 하나씩, 누적형은 남은 판 수를 어림한다", () => {
    const before = played({ cushionPops: 10 });
    const after = { ...before, runs: 9, totals: { ...before.totals, cushionPops: 45, poppedEnemies: 900 }, quests: { olly: [45000, 0, 7] } };
    const list = nextTargets(before, after, "olly");
    expect(list.map((t) => t.kind).slice(0, 2)).toEqual(["quest", "unlock"]);
    expect(["star", "award"]).toContain(list[2]!.kind);
    for (const t of list) expect(t.value).toBeLessThan(t.goal);
    expect(list[0]).toMatchObject({ goal: 50000, delta: 45000, best: false, eta: 1, done: 0 });
  });

  it("새 친구 줄은 제목·선택 화면의 '다음 목표'와 같은 캐릭터다", () => {
    const saves = [
      played({ cushionPops: 25, threeCushions: 25, cherries: 210, bombPops: 100 }),
      played({ threeCushions: 120, cherries: 50 }),
      { ...played({ cushionPops: 149 }), endlessBest: 22 },
      { ...played({ cherries: 590, poppedEnemies: 3000 }), unlocked: ["olly", "shepherd", "cue", "frost"] },
      { ...played(), unlocked: Object.keys(CHARACTERS).filter((c) => c !== "yoyo") },
    ];
    for (const s of saves) {
      const goal = nextGoal(s);
      const line = nextTargets(s, s, "olly").find((t) => t.kind === "unlock");
      expect(goal?.kind).toBe("unlock");
      expect(line?.char).toBe(goal && goal.kind === "unlock" ? goal.char : "");
      expect(line?.char).toBe(nextUnlock(s)?.id);
    }
  });

  it("한 판 최고 기록형은 누적하지 않고, 기록을 넘긴 만큼만 나아간 것으로 친다", () => {
    const base = played();
    const before = { ...base, feats: { ...base.feats, level: 30 }, bests: { ...base.bests, maxChain: 5 } };
    const only = { ...before, achieved: [], unlocked: Object.keys(CHARACTERS) };
    const level = (run: number, level: number) => nextTargets(only, { ...only, feats: { ...only.feats, level } }, "olly", { level: run }).filter((t) => t.best && t.goal === 40);
    for (const t of level(12, 30)) expect(t).toMatchObject({ delta: 0, run: 12, value: 30 });
    for (const t of level(34, 34)) expect(t).toMatchObject({ delta: 4, run: 34 });
    // 레벨 1로 끝난 첫 기록은 진전이 아니다
    const fresh = nextTargets(base, { ...base, feats: { ...base.feats, level: 1 } }, "olly", { level: 1 });
    for (const t of fresh.filter((x) => x.best && x.goal === 40)) expect(t.delta).toBe(0);
  });
});

describe("다 채운 세이브", () => {
  const all = Object.keys(CHARACTERS);
  const full = () => {
    const s = newSave();
    s.wins = 40;
    s.runs = 200;
    s.endlessBest = 34;
    s.unlocked = [...all];
    s.achieved = ACHIEVEMENTS.map((a) => a.id);
    for (const id of all) {
      s.characters[id] = { runs: 10, wins: 2, bestStage: 15, endlessBest: 34 };
      s.quests = { ...(s.quests ?? {}), [id]: questsOf(s, id).map((q) => q.n) };
    }
    return s;
  };
  it("솜씨 별까지 다 채워도 끝없는 밤 기록과 이번 주 도장이 남는다", () => {
    const s = full();
    const list = nextTargets(s, s, "olly", {}, "2027-01-04");
    expect(list.map((t) => t.kind)).toContain("record");
    expect(list.map((t) => t.kind)).toContain("weekly");
    expect(list.find((t) => t.kind === "record")!.goal).toBe(40);
    expect(list.length).toBeGreaterThanOrEqual(2);
  });
  it("다른 친구의 남은 짝 과제를 보여 준다", () => {
    const s = full();
    s.quests!.cue = [0, 0, 0];
    const q = nextTargets(s, s, "olly", {}, "2027-01-04").find((t) => t.kind === "quest");
    expect(q?.char).toBe("cue");
  });
});
