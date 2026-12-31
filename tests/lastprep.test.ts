import { describe, expect, it } from "vitest";
import { RULES } from "../src/core/rules.ts";
import { step, stateHash } from "../src/core/game.ts";
import { botInput } from "../src/sim/bot.ts";
import { CAMPAIGN } from "../src/data/index.ts";
import { startStage } from "../src/sim/campaign.ts";
import { PREP_IDS, prepAfter } from "../src/progression/lastprep.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";
import type { Game } from "../src/core/types.ts";

const last = CAMPAIGN[CAMPAIGN.length - 1]!;
const start = (prep?: (typeof PREP_IDS)[number], id = last): Game => startStage(5, "olly", id, null, null, false, true, { prep });
const run = (g: Game, secs: number): void => {
  for (let i = 0; i < secs * RULES.tickHz && g.phase === "play"; i++) step(g, botInput(g));
};

describe("마지막 준비", () => {
  it("14스테이지 뒤에만 열린다", () => {
    expect(prepAfter(13, CAMPAIGN.length)).toBe(true);
    expect(prepAfter(12, CAMPAIGN.length)).toBe(false);
  });

  it("마지막 스테이지가 아니면 듣지 않는다 (상점 앞의 게임을 되살릴 때)", () => {
    const g = start("lunch", CAMPAIGN[13]!);
    expect(g.prep).toBeUndefined();
    expect(g.player.maxHp).toBe(start(undefined, CAMPAIGN[13]!).player.maxHp);
  });

  it("든든한 도시락: 최대 체력이 늘고 가득 찬다", () => {
    const g = start("lunch");
    expect(Math.abs(g.player.maxHp - start().player.maxHp * RULES.lastPrep.lunch.hpMul)).toBeLessThanOrEqual(1);
    expect(g.player.hp).toBe(g.player.maxHp);
  });

  it("색 폭탄 꾸러미: 정한 때에 폭탄이 놓인다", () => {
    const g = start("bombs");
    const before = g.stats.bombDrops;
    g.time = RULES.lastPrep.bombs.first;
    step(g, botInput(g));
    expect(g.stats.bombDrops).toBeGreaterThan(before);
  });

  it("왕관 내기: 대왕 체력이 는다", () => {
    expect(start("crown").stage!.bossHpMul).toBeCloseTo((start().stage!.bossHpMul ?? 1) * RULES.lastPrep.crown.bossHpMul, 6);
  });

  it("도중 저장·이어 하기: 고른 것과 다음 폭탄 시각이 되살아난다", () => {
    const a = start("bombs");
    run(a, 20);
    const saved = JSON.parse(JSON.stringify(takeSnapshot(a)));
    const b = start("bombs");
    applySnapshot(b, saved);
    expect(b.prep).toEqual(a.prep);
    run(a, 20);
    run(b, 20);
    expect(stateHash(b)).toBe(stateHash(a));
  });
});
