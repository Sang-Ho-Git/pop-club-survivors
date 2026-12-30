import { describe, expect, it } from "vitest";
import { suggestNode } from "../src/progression/meta.ts";
import { botSpend, cheerCoins, earlyBonus, firstRunGift, newSave, recordRun } from "../src/progression/save.ts";
import { CHARACTERS } from "../src/data/index.ts";
import { FIRST_STEPS } from "../src/progression/first-steps.ts";

/** 첫 판 선물이 채워 주는 값: 강화 화면이 추천으로 짚는 첫 노드 (데이터에서) */
const cheapest = (c: string): number => suggestNode({}, c, Number.MAX_SAFE_INTEGER)!.cost;
/** 첫걸음 보상(first-steps.ts)은 따로 시험한다: 여기서는 다 채운 것으로 두고 바탕 셈만 본다 */
const fresh = (): ReturnType<typeof newSave> => ({ ...newSave(), firstSteps: FIRST_STEPS.map((x) => x.id) });
const run = (coins: number, firstGift = true) => ({ character: "olly", reached: 1, won: false, coins, firstGift });

describe("첫 판 선물", () => {
  it("첫 판 코인이 모자라면 추천하는 첫 강화 값까지 채운다", () => {
    for (const c of Object.keys(CHARACTERS)) expect(firstRunGift(fresh(), c, 5)).toBe(cheapest(c) - 5);
    expect(recordRun(fresh(), run(5)).coins).toBe(cheapest("olly"));
  });

  it("이미 살 수 있으면 더 주지 않는다", () => {
    expect(recordRun(fresh(), run(500)).coins).toBe(500);
    expect(firstRunGift(fresh(), "olly", cheapest("olly"))).toBe(0);
  });

  it("두 번째 판부터는 없고, 선물을 받지 않는 판(자동 플레이)도 없다", () => {
    const first = recordRun(fresh(), run(0));
    expect(recordRun(first, run(3, false)).coins).toBe(first.coins + 3);
    expect(recordRun(fresh(), run(5, false)).coins).toBe(5);
  });
});

describe("첫 판들 덤 (2~5판)", () => {
  it("1스테이지만 넘기고 쓰러지는 사람도 3판째 끝에 두 번째, 5판째 끝에 세 번째 강화를 산다", () => {
    let save = fresh();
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
    const at = (runs: number) => ({ ...fresh(), runs });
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

describe("첫 완주까지 응원 코인", () => {
  const died = { character: "olly", reached: 1, won: false, coins: 5, poppedEnemies: 300, firstGift: true };

  it("완주가 없는 세이브는 여섯 판째부터도 한 판에 50코인을 받는다", () => {
    expect(recordRun({ ...fresh(), runs: 5 }, died).coins).toBe(50);
    expect(recordRun({ ...fresh(), runs: 30 }, died).coins).toBe(50);
    // 초반 덤이 붙는 판은 덤까지 센 뒤 모자란 만큼만
    expect(recordRun({ ...fresh(), runs: 2 }, died).coins).toBe(50);
    expect(cheerCoins({ ...fresh(), runs: 2 }, { ...died, endless: false }, 20)).toBe(30);
  });

  it("이미 그만큼 벌었거나, 바로 접었거나, 끝없는 밤이거나, 자동 플레이면 없다", () => {
    const at = { ...fresh(), runs: 8 };
    expect(recordRun(at, { ...died, reached: 8, coins: 80 }).coins).toBe(80);
    expect(recordRun(at, { ...died, reached: 0, coins: 0, poppedEnemies: 12 }).coins).toBe(0);
    expect(recordRun(at, { ...died, endless: true }).coins).toBe(5);
    expect(recordRun(at, { ...died, firstGift: false }).coins).toBe(5);
  });

  it("한 번이라도 완주한 세이브와 완주한 판은 전과 같다", () => {
    for (const runs of [1, 5, 40]) {
      const save = { ...fresh(), runs, wins: 1 };
      expect(recordRun(save, died).coins).toBe(5 + earlyBonus(save, { ...died, endless: false }));
    }
    expect(recordRun({ ...fresh(), runs: 8 }, { ...died, reached: 15, won: true, coins: 5 }).coins).toBe(5);
  });
});
