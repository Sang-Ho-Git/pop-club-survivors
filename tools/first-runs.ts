/**
 * 새 플레이어의 첫 15판: 판마다 새로 열린 것·처음 본 화면·번 코인·살 수 있던 강화.
 *   node tools/first-runs.ts [--seeds 8] [--runs 15] [--jobs 4] [--show 1]
 * 흐름은 tools/unlock-flow.ts의 봇(번 코인으로 그때그때 강화를 산다). 봇은 사람보다 잘하므로 사람에게는 더 늦게 온다.
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/core/rules.ts";
import { ACHIEVEMENTS, grant } from "../src/progression/achievements.ts";
import { DECOR_UNLOCK, upgradeCount } from "../src/progression/decor.ts";
import { costFor, isUnlocked, nodesFor } from "../src/progression/meta.ts";
import { profileOf } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import { isHardUnlocked, lockedWeapons } from "../src/progression/unlocks.ts";
import { WEAPONS } from "../src/data/index.ts";
import { isWeeklyUnlocked } from "../src/progression/weekly.ts";
import { flow } from "./unlock-flow.ts";

interface Row {
  run: number;
  char: string;
  reached: number;
  news: string[];
  coins: number;
  can: number;
}

const affordable = (s: SaveData, ch: string): number =>
  nodesFor(ch)
    .filter((n) => isUnlocked(profileOf(s, ch), n.id))
    .filter((n) => (costFor(s.meta, ch, n.id)?.cost ?? Infinity) <= s.coins).length;

function play(seed: number, runs: number): Row[] {
  const rows: Row[] = [];
  const seen = new Set<string>();
  let achieved: string[] = [];
  const once = (news: string[], key: string, on: boolean): void => {
    if (on && !seen.has(key)) {
      seen.add(key);
      news.push(key);
    }
  };
  flow(seed, runs, ({ run, char, before, recorded, after, result }) => {
    const news: string[] = [];
    const reached = result.reached;
    // 판 안에서 처음 보는 것
    once(news, "화면:도전 카드", reached >= RULES.dare.fromStage);
    once(news, "보스:5", reached >= 4);
    once(news, "화면:갈림길", before.runs >= RULES.fork.minRuns && reached >= 5);
    once(news, "보스:10", reached >= 9);
    once(news, "보스:15", reached >= 14);
    // 판이 끝나며 열리는 것
    once(news, "모드:끝없는 밤·도전·장난", after.wins > 0);
    once(news, "모드:주간 도전", isWeeklyUnlocked(after));
    once(news, "모드:하드", isHardUnlocked(after));
    once(news, "단추:꾸미기", upgradeCount(after) >= DECOR_UNLOCK / 2);
    for (const id of after.unlocked) if (!before.unlocked.includes(id)) news.push(`캐릭터:${id}`);
    const wasLocked = lockedWeapons(before);
    for (const id of wasLocked) if (!lockedWeapons(after).includes(id)) news.push(`무기:${WEAPONS[id]?.name ?? id}`);
    const g = grant({ ...after, achieved }, {});
    for (const id of g.fresh) news.push(`업적:${ACHIEVEMENTS.find((a) => a.id === id)!.name}`);
    achieved = g.save.achieved;
    rows.push({ run, char, reached, news, coins: recorded.coins - before.coins, can: affordable(recorded, char) });
  });
  return rows;
}

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};

if (process.argv.includes("--worker")) process.on("message", (m) => process.send!(play((m as { seed: number }).seed, Number(arg("runs", "15")))));
else {
  const seeds = Number(arg("seeds", "8"));
  const all: Row[][] = [];
  let next = 1;
  await Promise.all(
    Array.from({ length: Math.min(Number(arg("jobs", String(availableParallelism()))), seeds) }, () => {
      const child = fork(fileURLToPath(import.meta.url), [...process.argv.slice(2), "--worker"]);
      return new Promise<void>((done) => {
        let mine = 0;
        const feed = (): void => {
          if (next > seeds) {
            child.kill();
            done();
          } else {
            mine = next++;
            child.send({ seed: mine });
          }
        };
        child.on("message", (m) => {
          all[mine - 1] = m as Row[];
          feed();
        });
        feed();
      });
    }),
  );
  const show = all[Number(arg("show", "1")) - 1]!;
  console.log("| 판 | 캐릭터 | 도달 | 번 코인 | 살 수 있던 강화 | 새로 생긴 것 |\n| --- | --- | --- | --- | --- | --- |");
  for (const r of show) console.log(`| ${r.run} | ${r.char} | ${r.reached} | ${r.coins} | ${r.can} | ${r.news.join(", ") || "-"} |`);
  console.log(`\n판마다 새로 생긴 수 (시드 ${seeds}개): 중앙 / 0인 시드 수`);
  const runs = Math.max(...all.map((x) => x.length));
  for (let i = 0; i < runs; i++) {
    const c = all.map((x) => x[i]?.news.length ?? 0).sort((a, b) => a - b);
    console.log(`${i + 1}판: ${c[c.length >> 1]} / ${c.filter((n) => n === 0).length}  (살 수 있던 강화 중앙 ${all.map((x) => x[i]?.can ?? 0).sort((a, b) => a - b)[seeds >> 1]})`);
  }
  const streak = all.map((x) => x.reduce((a, r) => ((a.now = r.news.length === 0 ? a.now + 1 : 0), (a.max = Math.max(a.max, a.now)), a), { now: 0, max: 0 }).max);
  console.log(`가장 긴 빈 구간(시드별): ${streak.join(", ")}`);
  for (let i = 0; i < 3; i++) console.log(`${i + 1}판 도달 스테이지(시드별): ${all.map((x) => x[i]!.reached).join(" ")}`);
  // 무엇이 몇 판째에 처음 오는가 (시드 중앙)
  const first = new Map<string, number[]>();
  for (const x of all) for (const r of x) for (const n of r.news) if (!n.startsWith("업적:")) first.set(n, [...(first.get(n) ?? []), r.run]);
  console.log("처음 오는 판(중앙, 오는 시드 수):", [...first].map(([k, v]) => `${k} ${v.sort((a, b) => a - b)[v.length >> 1]}(${v.length})`).sort().join(" · "));
}
