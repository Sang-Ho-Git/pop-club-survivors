import { describe, expect, it } from "vitest";
import { FIRST_STEPS, stepsLeft } from "../src/progression/first-steps.ts";
import { newSave, parseSave, recordRun, serializeSave } from "../src/progression/save.ts";

const run = (extra: Record<string, unknown> = {}) => ({ character: "olly", reached: 2, won: false, coins: 0, firstGift: true, poppedEnemies: 700, maxChain: 7, cushionPops: 9, ...extra });

describe("첫걸음", () => {
  it("한 판에 하나씩 앞에서부터 채우고 코인을 준다", () => {
    const one = recordRun(newSave(), run());
    expect(one.firstSteps).toEqual(["pop"]);
    const two = recordRun(one, run());
    expect(two.firstSteps).toEqual(["pop", "chain3"]);
  });

  it("못 채운 것이 있어도 뒤의 것이 막히지 않는다", () => {
    let s = recordRun(newSave(), run({ cushionPops: 0 }));
    s = recordRun(s, run({ cushionPops: 0 }));
    s = recordRun(s, run({ cushionPops: 0 }));
    expect(s.firstSteps).toEqual(["pop", "chain3", "stage2"]);
  });

  it("사람이 한 판이 아니면 건너뛴다", () => {
    expect(recordRun(newSave(), run({ firstGift: false })).firstSteps).toBeUndefined();
  });

  it("열 판 넘게 한 옛 세이브에는 나오지 않는다", () => {
    expect(stepsLeft({ ...newSave(), runs: 12 })).toEqual([]);
    expect(stepsLeft({ ...newSave(), runs: 3 })).toHaveLength(FIRST_STEPS.length);
  });

  it("세이브를 저장했다 읽어도 남는다", () => {
    const r = parseSave(serializeSave(recordRun(newSave(), run())));
    expect(r.ok && r.save.firstSteps).toEqual(["pop"]);
  });
});
