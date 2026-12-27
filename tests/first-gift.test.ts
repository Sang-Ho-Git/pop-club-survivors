import { describe, expect, it } from "vitest";
import { nodesFor } from "../src/progression/meta.ts";
import { botSpend, earlyBonus, firstRunGift, newSave, recordRun } from "../src/progression/save.ts";
import { CHARACTERS } from "../src/data/index.ts";

/** 처음부터 살 수 있는 가장 싼 노드 값 (데이터에서) */
const cheapest = (c: string): number => Math.min(...nodesFor(c).filter((n) => !n.requires).map((n) => n.costs[0]!));
const run = (coins: number, firstGift = true) => ({ character: "olly", reached: 1, won: false, coins, firstGift });

describe("첫 판 선물", () => {
  it("첫 판 코인이 모자라면 가장 싼 강화 값까지 채운다", () => {
    for (const c of Object.keys(CHARACTERS)) expect(firstRunGift(newSave(), c, 5)).toBe(cheapest(c) - 5);
    expect(recordRun(newSave(), run(5)).coins).toBe(cheapest("olly"));
  });

  it("이미 살 수 있으면 더 주지 않는다", () => {
    expect(recordRun(newSave(), run(500)).coins).toBe(500);
    expect(firstRunGift(newSave(), "olly", cheapest("olly"))).toBe(0);
  });

  it("두 번째 판부터는 없고, 선물을 받지 않는 판(자동 플레이)도 없다", () => {
    const first = recordRun(newSave(), run(0));
    expect(recordRun(first, run(3, false)).coins).toBe(first.coins + 3);
    expect(recordRun(newSave(), run(5, false)).coins).toBe(5);
  });
});

describe("첫 판들 덤 (2~5판)", () => {
  it("1스테이지만 넘기고 쓰러지는 사람도 3판째 끝에 두 번째, 5판째 끝에 세 번째 강화를 산다", () => {
    let save = newSave();
    let spent = 0;
    const bought: number[] = [];
    // 서툰 봇이 실제로 번 판: 1스테이지(5코인) 넷, 1스테이지에서 쓰러진 판 하나(0코인, 방울 152)
    for (const [reached, coins, popped] of [[1, 5, 410], [1, 5, 476], [1, 5, 491], [0, 0, 152], [1, 5, 367]] as const) {
      save = recordRun(save, { character: "olly", reached, won: false, coins, poppedEnemies: popped, firstGift: true });
      const levels = () => Object.values(save.meta.olly ?? {}).reduce((a, n) => a + n, 0);
      const before = levels();
      save = botSpend(save, "olly");
      spent += levels() - before;
      bought.push(spent);
    }
    expect(bought[0]).toBe(1);
    expect(bought[2]).toBeGreaterThanOrEqual(2);
    expect(bought[4]).toBeGreaterThanOrEqual(3);
  });

  it("여섯 판째부터, 바로 접은 판, 끝없는 밤, 자동 플레이에는 없다", () => {
    const at = (runs: number) => ({ ...newSave(), runs });
    const played = { reached: 1, poppedEnemies: 300, endless: false };
    expect([0, 1, 4, 5, 40].map((n) => earlyBonus(at(n), played))).toEqual([0, 15, 15, 0, 0]);
    expect(earlyBonus(at(2), { reached: 0, poppedEnemies: 12, endless: false })).toBe(0);
    expect(earlyBonus(at(2), { reached: 0, poppedEnemies: 150, endless: false })).toBe(15);
    expect(earlyBonus(at(2), { ...played, endless: true })).toBe(0);
    // 2스테이지까지만: 멀리 간 판에는 없다
    expect([2, 3, 15].map((reached) => earlyBonus(at(2), { ...played, reached }))).toEqual([15, 0, 0]);
    expect(recordRun(at(2), { character: "olly", reached: 1, won: false, coins: 5 }).coins).toBe(5);
  });
});
