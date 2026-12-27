import { describe, expect, it } from "vitest";
import { RULES } from "../src/core/rules.ts";
import { crowdCard, forkAfter, forkOpen, forkStage, pactWeapon, takeFork } from "../src/progression/fork.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";

describe("갈림길", () => {
  it("5·10스테이지 뒤에만, 처음 세 판과 도전·끝없는 밤에는 없다", () => {
    expect([3, 4, 5, 9, 14].map(forkAfter)).toEqual([false, true, false, true, false]);
    expect(forkOpen(2, {})).toBe(false);
    expect(forkOpen(3, {})).toBe(true);
    expect(forkOpen(9, { endless: true })).toBe(false);
    expect(forkOpen(9, { daily: {} })).toBe(false);
  });

  it("붐비는 길: 더 자주 몰려오고 골드 배율이 붙는다. 다섯 스테이지가 지나면 끝난다", () => {
    const fork = { id: "crowd" as const, until: 10 };
    const plain = startStage(1, "olly", "stage06", null, null, false, true);
    const busy = startStage(1, "olly", "stage06", null, null, false, true, { fork });
    expect(busy.stage!.spawn[0]!.interval).toBeCloseTo(plain.stage!.spawn[0]!.interval * RULES.fork.crowd.intervalMul);
    expect(busy.goldMul).toBe(RULES.fork.crowd.goldMul);
    const later = startStage(1, "olly", "stage11", null, null, false, true, { fork });
    expect(later.goldMul).toBeUndefined();
    expect(forkStage(plain.stage!, "pass")).toBe(plain.stage);
    // 하드는 붐비는 길이 더 약하다
    const hard = forkStage(plain.stage!, "crowd", true);
    expect(hard.contactMul).toBeCloseTo((plain.stage!.contactMul ?? 1) * RULES.fork.crowd.hard.contactMul);
    expect(hard.spawn[0]!.interval).toBeCloseTo(plain.stage!.spawn[0]!.interval * RULES.fork.crowd.hard.intervalMul);
  });

  it("대가를 치르는 길: 최대 체력이 줄고 무기가 한 단계 오른다. 효과가 끝나면 체력 한도가 돌아온다", () => {
    const g = startStage(1, "olly", "stage05", null, null, false, true);
    const full = g.player.maxHp;
    const id = pactWeapon(g)!;
    const lv = g.weapons.find((w) => w.def.id === id)!.level.lv as number;
    takeFork(g, "pact");
    expect(g.weapons.find((w) => w.def.id === id)!.level.lv).toBe(lv + 1);
    const fork = { id: "pact" as const, until: 10 };
    const under = startStage(2, "olly", "stage06", carryOf(g), null, false, true, { fork });
    expect(under.player.maxHp).toBeLessThan(full * 0.95);
    expect(under.player.hp).toBeLessThanOrEqual(under.player.maxHp);
    const after = startStage(3, "olly", "stage11", carryOf(under), null, false, true, { fork });
    expect(after.player.maxHp).toBeGreaterThan(under.player.maxHp);
  });

  it("올릴 무기가 없으면 골드로 준다", () => {
    const g = startStage(1, "olly", "stage05", null, null, false, true);
    // 갈래를 골라야 하는 Lv3만 있으면 올리지 않는다
    while ((g.weapons[0]!.level.lv as number) < 3) takeFork(g, "pact");
    const gold = g.player.gold;
    expect(pactWeapon(g)).toBeNull();
    expect(takeFork(g, "pact")).toEqual({ weapon: null, gold: RULES.fork.pact.gold });
    expect(g.player.gold).toBe(gold + RULES.fork.pact.gold);
  });
});

it("카드에 적는 %는 일반·하드에서 실제로 걸리는 값과 같다. 끝없는 밤·도전에는 갈림길이 없다", () => {
  const plain = startStage(1, "olly", "stage06", null, null, false, true);
  for (const hard of [false, true]) {
    const fork = { id: "crowd" as const, until: 10 };
    const off = startStage(1, "olly", "stage06", null, null, false, true, { hard });
    const on = startStage(1, "olly", "stage06", null, null, false, true, { hard, fork });
    const card = crowdCard(hard);
    expect(Math.round((off.stage!.spawn[0]!.interval / on.stage!.spawn[0]!.interval - 1) * 100)).toBe(card.more);
    expect(Math.round(((on.stage!.contactMul ?? 1) / (off.stage!.contactMul ?? 1) - 1) * 100)).toBe(card.hurt);
    expect(Math.round((on.goldMul! - 1) * 100)).toBe(card.gold);
  }
  // 일반과 하드는 값이 다르다. 오늘·주간 도전은 일반 값도 하드 값도 아니라 갈림길 자체가 없다
  expect([crowdCard(false).hurt, crowdCard(true).hurt, crowdCard(false).more, crowdCard(true).more]).toEqual([45, 15, 30, 25]);
  expect([forkOpen(9, { endless: true }), forkOpen(9, { daily: {} })]).toEqual([false, false]);
  expect(plain.goldMul).toBeUndefined();
});
