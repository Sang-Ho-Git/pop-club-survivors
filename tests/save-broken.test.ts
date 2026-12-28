/** 깨지거나 이상한 세이브: 예외 없이 백업으로 돌아가거나 안전한 값으로 읽는다 */
import { describe, expect, it } from "vitest";
import { parseSave } from "../src/progression/save.ts";
import { loadSave, memoryStore, newSave, serializeSave } from "../src/progression/save.ts";

const good = { ...newSave(), runs: 33, coins: 900 };
const backup = serializeSave({ ...newSave(), runs: 7 });
const with_ = (patch: Record<string, unknown>): string => JSON.stringify({ ...good, ...patch });

const load = (text: string) => {
  const store = memoryStore(text);
  store.backup = backup;
  let recovered = false;
  const save = loadSave(store, undefined, () => (recovered = true));
  return { save, recovered };
};

describe("깨진 세이브", () => {
  it.each([
    ["잘린 JSON", serializeSave(good).slice(0, 40)],
    ["빈 파일", ""],
    ["null", "null"],
    ["배열", "[1,2]"],
    ["숫자", "123"],
    ["깨진 바이트", "\u0000\u0001{{{"],
    ["NaN 글자", '{"version":2,"coins":NaN}'],
    ["미래 버전", with_({ version: 99 })],
    ["버전이 글", with_({ version: "2" })],
    ["버전 없음", with_({ version: undefined })],
  ])("읽을 수 없으면 백업으로: %s", (_name, text) => {
    const r = load(text);
    expect(r.recovered).toBe(true);
    expect(r.save.runs).toBe(7);
  });

  it.each([
    ["음수", { coins: -5, runs: -1, wins: -1, bestStage: -3 }],
    ["거대한 수", { coins: 1e300, runs: 1e18, bestStage: 999, endlessBest: 1e15 }],
    ["숫자 자리에 글", { coins: "많음", runs: {}, meta: "x", totals: 7, bests: [] }],
    ["없는 캐릭터", { unlocked: ["dragon", "constructor"], characters: { dragon: { runs: 3 }, olly: null }, meta: { dragon: { sturdy: 2 } } }],
    ["이상한 모양", { quests: { olly: "x" }, daily: { history: [null, 3], days: -1 }, weekly: { stamps: ["a"] }, dex: { seen: [3], defeated: { jelly: "NaN" } }, guides: [1, null], decor: { owned: [4] }, skins: "x" }],
  ])("읽을 수 있으면 값만 고친다: %s", (_name, patch) => {
    const { save, recovered } = load(with_(patch as Record<string, unknown>));
    expect(recovered).toBe(false);
    for (const v of [save.coins, save.runs, save.wins, save.bestStage, save.endlessBest, save.totals.poppedEnemies, save.daily.days]) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
    }
    expect(save.bestStage).toBeLessThanOrEqual(15);
    expect(save.unlocked).not.toContain("dragon");
    expect(save.unlocked).toContain("olly");
  });
});

describe("가져올 세이브 글", () => {
  const good = JSON.stringify({ version: 2, coins: 7, runs: 3 });
  it("더 새 버전이 만든 것과 깨진 것을 가른다 (안내가 다르다)", () => {
    expect(parseSave(JSON.stringify({ version: 99 }))).toMatchObject({ ok: false, newer: true });
    for (const bad of ["", "안녕", "[]", "null", "{}", good.slice(0, -3)]) {
      const r = parseSave(bad);
      expect(r.ok, bad).toBe(false);
      expect("newer" in r, bad).toBe(false);
    }
  });
  it("메모장이 앞에 붙인 보이지 않는 표시가 있어도 읽는다", () => {
    expect(parseSave(`\uFEFF${good}`)).toMatchObject({ ok: true, save: { coins: 7, runs: 3 } });
  });
});
