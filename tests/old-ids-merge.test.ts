import { describe, expect, it } from "vitest";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";

/**
 * 옛 id와 새 id가 한 세이브에 함께 있는 경우: id를 바꾸기 전 빌드가 새 세이브를 읽어 이어서 쓰면
 * 새 id의 기록은 그대로 두고 옛 id로 0부터 다시 적는다. 어느 쪽도 버리면 안 된다.
 */
const OLD = "shep" + "herd";
const load = (v: unknown) => {
  const r = parseSave(JSON.stringify(v));
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const stats = (n: number) => ({ poppedEnemies: n, cushionPops: n });

describe("옛 id와 새 id가 함께 든 세이브", () => {
  const both = {
    ...newSave(),
    runs: 7,
    wins: 3,
    characters: {
      fizzy: { runs: 4, wins: 1, bestStage: 9, prankBest: 1, prankPaid: 2, endlessBest: 20, endlessBuild: ["a:1"], bests: stats(10) },
      [OLD]: { runs: 3, wins: 2, bestStage: 15, prankBest: 3, endlessBest: 18, endlessBuild: ["b:1"], bests: stats(30) },
    },
    meta: { fizzy: { sturdy: 1 }, [OLD]: { sturdy: 3, fleece: 1 } },
    quests: { fizzy: [5, 0, 2], [OLD]: [1, 7] },
    unlocked: ["olly", OLD, "fizzy"],
  };

  it("판 수·완주 수는 더하고 기록·강화·과제는 큰 쪽을 남긴다", () => {
    const save = load(both);
    expect(save.characters.fizzy).toMatchObject({ runs: 7, wins: 3, bestStage: 15, prankBest: 3, prankPaid: 2, endlessBest: 20, endlessBuild: ["a:1"] });
    expect(save.characters.fizzy!.bests).toMatchObject(stats(30));
    expect(save.meta.fizzy).toEqual({ sturdy: 3, fleece: 1 });
    expect(save.quests!.fizzy).toEqual([6, 7, 2]); // 첫 과제는 누적식이라 더한다
    expect(save.unlocked.filter((c) => c === "fizzy")).toHaveLength(1);
    expect(Object.keys(save.characters)).not.toContain(OLD);
  });

  it("저장하고 다시 읽어도 더해지지 않는다", () => {
    const save = load(both);
    expect(load(JSON.parse(serializeSave(save))).characters.fizzy).toMatchObject({ runs: 7, wins: 3 });
  });

  it("한쪽에만 적힌 칸은 그대로 옮긴다", () => {
    const save = load({ ...newSave(), characters: { fizzy: { runs: 1, wins: 0, bestStage: 2 }, [OLD]: { runs: 2, wins: 1, bestStage: 1, endlessBest: 17, endlessBuild: ["b:1"] } } });
    expect(save.characters.fizzy).toMatchObject({ runs: 3, wins: 1, bestStage: 2, endlessBest: 17, endlessBuild: ["b:1"] });
  });
});
