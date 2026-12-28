/** 늦게 열리던 넷의 문턱을 낮췄다 (12/28): 이미 새 문턱을 넘긴 세이브는 불러올 때 바로 열린다 */
import { describe, expect, it } from "vitest";
import { QUESTS } from "../src/progression/quests.ts";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";

const opened = (s: SaveData): string[] => {
  const r = parseSave(serializeSave(s));
  if (!r.ok) throw new Error(r.error);
  return r.save.unlocked;
};

describe("해금 문턱", () => {
  const base = newSave();
  const q = (n: number) => ({ olly: QUESTS.chars.olly!.quests.map((x, i) => (i < n ? x.n : 0)) });
  const cases: [string, SaveData, SaveData][] = [
    ["string", { ...base, characters: { olly: { runs: 1, wins: 0, bestStage: 3 } }, quests: q(3) }, { ...base, characters: { olly: { runs: 1, wins: 0, bestStage: 3 } }, quests: q(2) }],
    ["sand", { ...base, hardWins: 2 }, { ...base, hardWins: 1 }],
    ["wave", { ...base, feats: { ...base.feats, pactWins: 4 } }, { ...base, feats: { ...base.feats, pactWins: 3 } }],
    ["twinkle", { ...base, endlessBest: 23 }, { ...base, endlessBest: 22 }],
  ];
  it.each(cases)("%s", (id, enough, short) => {
    expect(opened(enough)).toContain(id);
    expect(opened(short)).not.toContain(id);
  });
});
