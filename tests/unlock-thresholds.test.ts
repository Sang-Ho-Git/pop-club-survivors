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
  /** 여러 캐릭터에 걸쳐 친구 미션 n개를 끝낸 것 (캐릭터마다 셋) */
  const qs = (n: number) => Object.fromEntries(Object.entries(QUESTS.chars).slice(0, 3).map(([c, v], i) => [c, v.quests.map((x, j) => (i * 3 + j < n ? x.n : 0))]));
  const played = Object.fromEntries(Object.keys(QUESTS.chars).slice(0, 3).map((c) => [c, { runs: 1, wins: 0, bestStage: 3 }]));
  const cases: [string, SaveData, SaveData][] = [
    ["string", { ...base, characters: played, quests: qs(8) }, { ...base, characters: played, quests: qs(7) }],
    ["sand", { ...base, hardWins: 2 }, { ...base, hardWins: 1 }],
    ["wave", { ...base, feats: { ...base.feats, pactWins: 4 } }, { ...base, feats: { ...base.feats, pactWins: 3 } }],
    ["twinkle", { ...base, endlessBest: 23 }, { ...base, endlessBest: 22 }],
  ];
  it.each(cases)("%s", (id, enough, short) => {
    expect(opened(enough)).toContain(id);
    expect(opened(short)).not.toContain(id);
  });
});
