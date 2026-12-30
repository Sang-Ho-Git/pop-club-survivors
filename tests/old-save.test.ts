/**
 * 옛 세이브를 새 버전이 읽을 때: 첫걸음(12/30)이 없던 세이브, 배치 순서가 바뀌기 전에 고른 캐릭터,
 * 중반의 손님이 없던 때의 이어 하기.
 */
import { describe, expect, it } from "vitest";
import { FIRST_STEPS, stepsLeft } from "../src/progression/first-steps.ts";
import { newSave, parseSave, recordRun } from "../src/progression/save.ts";
import { openShop } from "../src/progression/shop.ts";
import { UNLOCKS } from "../src/progression/unlocks.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import { readResume, resumeGame } from "../src/sim/resume.ts";
import type { Resume } from "../src/sim/resume.ts";

/** 첫걸음 칸이 없던 때 적힌 세이브 */
const old = (extra: Record<string, unknown>) => {
  const raw: Record<string, unknown> = { ...newSave(), ...extra };
  delete raw.firstSteps;
  const r = parseSave(JSON.stringify(raw));
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const run = { character: "olly", reached: 2, won: false, coins: 0, firstGift: true, poppedEnemies: 700 };

describe("옛 세이브", () => {
  it("몇 판 안 한 세이브에는 첫걸음이 처음부터 나온다", () => {
    const s = old({ runs: 5 });
    expect(stepsLeft(s)).toHaveLength(FIRST_STEPS.length);
    expect(recordRun(s, run).firstSteps).toEqual(["pop"]);
  });

  it("12판 넘은 세이브에는 나오지 않고 판을 더 해도 생기지 않는다", () => {
    const s = old({ runs: 30 });
    expect(stepsLeft(s)).toEqual([]);
    const after = recordRun(s, run);
    expect(after.firstSteps).toBeUndefined();
    expect(stepsLeft(after)).toEqual([]);
  });

  it("열어 둔 캐릭터는 늘어놓는 차례가 바뀌어도 그대로다", () => {
    const unlocked = ["olly", "wave", "prank", "fizzy"];
    expect(old({ runs: 30, unlocked }).unlocked).toEqual(expect.arrayContaining(unlocked));
    expect(UNLOCKS.order).toEqual(expect.arrayContaining(unlocked));
  });

  it("손님이 없던 때의 이어 하기: 고른 캐릭터 그대로, 손님은 이때 정한다", () => {
    const g = startStage(7, "wave", "stage01", null, undefined, true, true);
    const carry = carryOf(g);
    delete carry.visits;
    const shop = openShop(g);
    const v: Resume = { v: 1, run: { character: "wave", stageIndex: 0, seed: 7 } as never, profile: {}, carry, rng: g.rng.state(), shop, sold: shop.items.map(() => null), dare: null };
    const back = readResume(JSON.parse(JSON.stringify(v)));
    expect(back).not.toBeNull();
    const next = resumeGame(back!);
    expect(next.player.charId).toBe("wave");
    const visits = next.player.visits!;
    expect(visits.friend).not.toBe(visits.gift);
    expect(visits.who).not.toBe("wave");
  });

  it("손님 칸의 모양이 틀린 저장은 받지 않는다", () => {
    const g = startStage(7, "olly", "stage01", null, undefined, true, true);
    const shop = openShop(g);
    const base: Resume = { v: 1, run: { character: "olly", stageIndex: 0, seed: 7 } as never, profile: {}, carry: carryOf(g), rng: g.rng.state(), shop, sold: shop.items.map(() => null), dare: null };
    for (const visits of [null, { friend: "4", gift: 7, who: "frost" }, { friend: 4, gift: 7, who: "gone" }])
      expect(readResume({ ...base, carry: { ...base.carry, visits } }), JSON.stringify(visits)).toBeNull();
    expect(readResume(base)).not.toBeNull();
  });
});
