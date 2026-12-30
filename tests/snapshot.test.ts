import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stateHash, step } from "../src/core/game.ts";
import { RULES } from "../src/core/rules.ts";
import type { Game } from "../src/core/types.ts";
import { CAMPAIGN, CHARACTERS } from "../src/data/index.ts";
import { botInput } from "../src/sim/bot.ts";
import { startStage } from "../src/sim/campaign.ts";
import type { Carry } from "../src/sim/campaign.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";

const builds = JSON.parse(readFileSync(new URL("../web/dev-builds.json", import.meta.url), "utf8")) as Record<string, Record<string, Carry>>;

const play = (g: Game, ticks: number): void => {
  for (let i = 0; i < ticks && g.phase === "play"; i++) step(g, botInput(g));
};

/** 봇으로 at틱까지 돌리고 적었다가 되살려, 끊지 않은 게임과 after틱 뒤를 견준다 */
function roundTrip(character: string, n: number, seed: number, at: number, after: number, endless = false): void {
  const carry = builds[character]?.[String(Math.min(n, CAMPAIGN.length))] ?? null;
  const id = endless ? `stage${n}` : CAMPAIGN[n - 1]!;
  const make = (): Game => startStage(seed, character, id, carry, null, false, true, { endless: endless ? { seed } : undefined, commotion: true });
  const a = make();
  // 버티기만 하지 않고 무기·효과가 쌓인 상태를 보도록 체력을 넉넉히
  a.player.hp = a.player.maxHp = 1e9;
  play(a, at);
  const b = applySnapshot(make(), JSON.parse(JSON.stringify(takeSnapshot(a))));
  expect(stateHash(b)).toBe(stateHash(a));
  play(a, after);
  play(b, after);
  expect(stateHash(b)).toBe(stateHash(a));
  expect(JSON.stringify(takeSnapshot(b))).toBe(JSON.stringify(takeSnapshot(a)));
}

const HZ = RULES.tickHz;

describe("스테이지 도중 저장", () => {
  it.each(Object.keys(CHARACTERS))("%s: 되살린 게임이 끊지 않은 게임과 똑같이 굴러간다", (id) => {
    roundTrip(id, 8, 11, 40 * HZ, 15 * HZ);
  }, 60_000);

  it.each([1, 2, 5, 9, 11, 13, 15])("스테이지 %i (보스·엘리트·소동·기믹)", (n) => {
    roundTrip("olly", n, 7, 55 * HZ, 20 * HZ);
  }, 60_000);

  it("끝없는 밤 25", () => roundTrip("cue", 25, 3, 45 * HZ, 15 * HZ, true), 60_000);

  it("모르는 모양이면 던진다", () => {
    const g = startStage(1, "olly", "stage01", null, null, false, true);
    const s = takeSnapshot(g);
    expect(() => applySnapshot(startStage(1, "olly", "stage01", null, null, false, true), { ...s, v: 99 })).toThrow();
  });
});
