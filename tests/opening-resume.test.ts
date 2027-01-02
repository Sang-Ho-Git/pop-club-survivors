/** 첫 무리(stage.opening): 나오는 순간에 닫았다 열어도 한 번만 나오고 물결이 어긋나지 않는다. 끝없는 밤 16스테이지부터는 없다 */
import { describe, expect, it } from "vitest";
import { stateHash, step } from "../src/core/game.ts";
import type { Game } from "../src/core/types.ts";
import { dailyChallenge } from "../src/progression/daily.ts";
import { weeklyChallenge } from "../src/progression/weekly.ts";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";
import { botInput } from "../src/sim/bot.ts";
import { liveGame, readLive, resumeMeta, stageGame, takeLive } from "../src/sim/resume.ts";
import type { LiveRun } from "../src/sim/resume.ts";

const base = { character: "olly", seed: 4242, carry: null };
function challenge(c: { date: string; seed: number; character: string; pranks: string[] }, stageIndex: number): LiveRun {
  return { character: c.character, seed: c.seed, carry: null, stageIndex, pranks: c.pranks, daily: c } as unknown as LiveRun;
}
const CASES: [string, LiveRun, number][] = [
  ["2스테이지", { ...base, stageIndex: 1 }, 8],
  ["6스테이지", { ...base, stageIndex: 5 }, 8],
  ["10스테이지", { ...base, stageIndex: 9 }, 8],
  ["15스테이지", { ...base, stageIndex: 14 }, 8],
  ["하드 6스테이지", { ...base, stageIndex: 5, hard: true }, 8],
  ["오늘의 도전 6스테이지", challenge(dailyChallenge("2027-01-02"), 5), 8],
  ["주간 도전 6스테이지", challenge(weeklyChallenge("2026-12-28"), 5), 8],
  ["끝없는 밤 6", { ...base, stageIndex: 5, endless: true }, 8],
  ["끝없는 밤 16", { ...base, stageIndex: 15, endless: true }, 0],
  ["끝없는 밤 20(대장)", { ...base, stageIndex: 19, endless: true }, 0],
];

const start = (run: LiveRun): Game => {
  const g = stageGame(run, resumeMeta(run, {}), null);
  g.player.maxHp = g.player.hp = 1e6;
  return g;
};
const play = (g: Game, ticks: number): Game => {
  for (let t = 0; t < ticks; t++) step(g, botInput(g));
  return g;
};
/** 닫았다 열기: 하던 자리를 저장 글로 적었다가 읽는다 */
function reopen(run: LiveRun, g: Game): Game {
  const s = parseSave(serializeSave({ ...newSave(), live: takeLive(run, {}, null, null, g) }));
  if (!s.ok) throw new Error(s.error);
  const live = readLive(s.save.live);
  const back = live && liveGame(live);
  expect(back?.restored).toBe(true);
  return back!.g;
}
const openers = (g: Game): number => g.enemies.filter((e) => e.driftUntil !== undefined).length;
/** 그동안 태어난 첫 무리 방울의 수 (터진 것도 센다) */
function born(g: Game, ticks: number): number {
  const ids = new Set<number>();
  for (let t = 0; t < ticks; t++) {
    step(g, botInput(g));
    for (const e of g.enemies) if (e.driftUntil !== undefined) ids.add(e.id);
  }
  return ids.size;
}
const mark = (g: Game): unknown => [stateHash(g), g.spawnTimer, g.enemies.length, openers(g)];

describe("첫 무리와 이어 하기", () => {
  // 나오는 틱은 60번째(1초)와 다음 틱. 그 앞뒤와 사이, 처음·2초에서 끊는다
  it.each(CASES)("%s: 어느 틱에 닫았다 열어도 끊지 않은 판과 같다", (_name, run, count) => {
    expect(born(start(run), 180)).toBe(count);
    const later = mark(play(start(run), 300));
    for (const cut of [0, 1, 58, 59, 60, 61, 120]) {
      const back = reopen(run, play(start(run), cut));
      expect(mark(play(back, 300 - cut)), `${cut}틱`).toEqual(later);
    }
  });

  it("1스테이지도 네 쌍이 두 틱에 걸쳐 한 번만 나온다", () => {
    expect(born(start({ ...base, stageIndex: 0 }), 180)).toBe(8);
  });
});
