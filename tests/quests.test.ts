import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/data/index.ts";
import { startStage } from "../src/sim/campaign.ts";
import { perksOf, QUESTS, questsOf, startWeaponUse } from "../src/progression/quests.ts";
import { newSave, parseSave, recordRun, serializeSave } from "../src/progression/save.ts";

const run = (character: string, extra: Record<string, number> = {}) => ({ character, reached: 3, won: false, coins: 0, ...extra });

describe("캐릭터별 짝 과제", () => {
  it("캐릭터마다 셋씩 있고 글에 숫자가 들어 있다", () => {
    expect(Object.keys(QUESTS.chars).sort()).toEqual(Object.keys(CHARACTERS).sort());
    for (const c of Object.values(QUESTS.chars)) {
      expect(c.quests).toHaveLength(3);
      for (const q of c.quests) expect(q.text.replaceAll(",", "")).toContain(String(q.n));
    }
  });

  it("누적은 더하고 한 판 최고는 큰 값을 남기며, 깨면 코인과 꾸미기를 준다", () => {
    let s = recordRun(newSave(), run("thump", { weaponHits: 30, cherries: 60 }));
    expect(questsOf(s, "thump").map((q) => q.value)).toEqual([30, 60, 0]);
    expect(s.coins).toBe(0);
    expect(perksOf(s, "thump").name).toBeNull();
    s = recordRun(s, run("thump", { weaponHits: 20, cherries: 40 }));
    expect(questsOf(s, "thump").map((q) => q.value)).toEqual([50, 60, 0]);
    s = recordRun(s, run("thump", { weaponHits: 100, cherries: 100 }));
    expect(questsOf(s, "thump").map((q) => q.done)).toEqual([true, true, false]);
    expect(s.coins).toBe(QUESTS.rewards[0]! + QUESTS.rewards[1]!);
    expect(perksOf(s, "thump").steps).not.toBeNull();
    expect(perksOf(s, "thump").glow).toBeNull();
    // 이미 깬 것은 다시 주지 않는다
    const again = recordRun(s, run("thump", { weaponHits: 100, cherries: 100 }));
    expect(again.coins).toBe(s.coins);
  });

  it("세이브에 남고, 없는 옛 세이브는 0", () => {
    const s = recordRun(newSave(), run("olly", { weaponHits: 500 }));
    const back = parseSave(serializeSave(s));
    expect(back.ok && back.save.quests?.olly?.[0]).toBe(500);
    expect(questsOf(newSave(), "olly").every((q) => q.value === 0 && !q.done)).toBe(true);
  });
});

describe("뽀글 셋째 과제", () => {
  it("안 맞고 넘긴 스테이지 85개면 끝난다", () => {
    let s = recordRun(newSave(), run("shepherd", { cleanStages: 84 }));
    expect(questsOf(s, "shepherd")[2]!.done).toBe(false);
    s = recordRun(s, run("shepherd", { cleanStages: 1 }));
    expect(questsOf(s, "shepherd")[2]!.done).toBe(true);
  });
});

describe("두근 짝 과제", () => {
  it("밀어내기는 '갑옷으로 막기'에 세지 않는다", () => {
    const g = startStage(1, "thump", "stage01", null, undefined, true, true);
    const armor = g.weapons.find((w) => w.def.id === "bubble_armor")!;
    armor.hits = 12;
    armor.extraHits = 9;
    expect(startWeaponUse(g, "bubble_armor").weaponHits).toBe(3);
  });
});
