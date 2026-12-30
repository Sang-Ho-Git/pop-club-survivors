/** 장난 겹침 보상: 캐릭터마다 2개·3개 첫 완주에 한 번. 옛 세이브에는 소급하지 않는다 */
import { describe, expect, it } from "vitest";
import { newSave, parseSave, prankReward, recordRun, serializeSave } from "../src/progression/save.ts";
import type { RunResult, SaveData } from "../src/progression/save.ts";

const run = (pranks: number, over: Partial<RunResult> = {}): RunResult => ({ character: "olly", reached: 15, won: true, coins: 0, pranks, ...over });
/** 친구 미션·첫 판 보상 없이 장난 보상만 보려고, 같은 판의 장난 0개와 견준다 */
const got = (s: SaveData, r: RunResult): number => recordRun(s, r).coins - recordRun(s, { ...r, pranks: 0 }).coins;

describe("장난 겹침 보상", () => {
  it("2개 첫 완주 150, 3개 첫 완주 300, 한 번씩만", () => {
    let s = newSave();
    expect(got(s, run(1))).toBe(0);
    expect(got(s, run(2))).toBe(150);
    s = recordRun(s, run(2));
    expect(got(s, run(2))).toBe(0);
    expect(got(s, run(3))).toBe(300);
    s = recordRun(s, run(4));
    expect(s.characters.olly!.prankPaid).toBe(3);
    expect(got(s, run(6))).toBe(0);
  });

  it("3개를 먼저 하면 둘 다, 캐릭터마다 따로", () => {
    const s = recordRun(newSave(), run(3));
    expect(got(newSave(), run(3))).toBe(450);
    expect(got(s, run(2, { character: "cue" }))).toBe(150);
  });

  it("못 깬 판과 끝없는 밤은 없다", () => {
    expect(prankReward(newSave(), run(3, { won: false, reached: 9 }))).toEqual([]);
    expect(prankReward(newSave(), run(3, { endless: true }))).toEqual([]);
  });

  it("저장하고 불러와도 받은 것을 기억한다", () => {
    const r = parseSave(serializeSave(recordRun(newSave(), run(2))));
    if (!r.ok) throw new Error(r.error);
    expect(r.save.characters.olly!.prankPaid).toBe(2);
    expect(got(r.save, run(2))).toBe(0);
  });

  it("옛 세이브(prankBest만 있음)는 소급 지급 없이 다음 완주 때 준다", () => {
    const old = { ...newSave(), coins: 7, characters: { olly: { runs: 5, wins: 2, bestStage: 15, prankBest: 3 } } };
    const r = parseSave(serializeSave(old));
    if (!r.ok) throw new Error(r.error);
    expect(r.save.coins).toBe(7);
    expect(got(r.save, run(3))).toBe(450);
  });
});
