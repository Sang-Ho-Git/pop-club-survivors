/**
 * 새 플레이어의 첫 15판: 판마다 새로 열린 것·처음 본 화면·번 코인·살 수 있던 강화.
 * 45판까지 보면 결과 화면 소식 줄 수, 남는 목표, '다음 목표' 줄이 가리킨 것과 실제로 다음에 열린 캐릭터도 낸다.
 *   node tools/first-runs.ts [--seeds 8] [--runs 15] [--jobs 4] [--show 1]
 * 흐름은 tools/unlock-flow.ts의 봇(번 코인으로 그때그때 강화를 산다). 봇은 사람보다 잘하므로 사람에게는 더 늦게 온다.
 */
import { fork } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/core/rules.ts";
import { CHARACTERS, WEAPONS } from "../src/data/index.ts";
import { ACHIEVEMENTS, grant } from "../src/progression/achievements.ts";
import { DECOR_UNLOCK, upgradeCount } from "../src/progression/decor.ts";
import { costFor, isUnlocked, nodesFor } from "../src/progression/meta.ts";
import { allTreesProgress, profileOf } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import { nextTargets } from "../src/progression/targets.ts";
import { conditionProgress, isHardUnlocked, lockedWeapons, UNLOCKS } from "../src/progression/unlocks.ts";
import { nextGoal } from "../src/progression/goal.ts";
import { starCount } from "../src/progression/mastery.ts";
import { QUESTS, questsDone, questsOf } from "../src/progression/quests.ts";
import { isWeeklyUnlocked } from "../src/progression/weekly.ts";
import { flow } from "./unlock-flow.ts";

interface Row {
  run: number;
  char: string;
  reached: number;
  news: string[];
  coins: number;
  can: number;
  /** 결과 화면 소식 줄 (종류마다 한 줄: 새 친구·무기·모드·친구 미션·업적·신기록) */
  lines: number;
  /** 결과 화면의 '다음에 노릴 것' 세 줄에 이번 판에 나아간 것(+N)이 있다 (처음 세 판은 안 뜬다) */
  gain: boolean;
  /** '다음 목표' 줄: 가리킨 캐릭터·종류와 그 진행 */
  goal: { kind: string; char: string; text: string } | null;
  left: { locked: string[]; quests: number; stars: number; tree: number };
}

const snapshot = (s: SaveData): Row["left"] => ({
  locked: Object.keys(UNLOCKS.characters).filter((c) => !s.unlocked.includes(c)).map((c) => `${c} ${Math.round(100 * Math.max(...UNLOCKS.characters[c]!.any.map((k) => conditionProgress(s, k))))}%`),
  quests: Object.keys(CHARACTERS).reduce((a, c) => a + questsDone(s, c), 0),
  stars: Object.keys(CHARACTERS).reduce((a, c) => a + starCount(s, c), 0),
  tree: Math.round(100 * allTreesProgress(s)),
});

function goalOf(s: SaveData): Row["goal"] {
  const g = nextGoal(s);
  if (!g) return null;
  if (g.kind === "weekly") return { kind: g.kind, char: "", text: "주간 도장" };
  const text = g.kind === "unlock" ? `${g.cond.stat} ${g.cond.n}` : `${g.text}${g.goal !== undefined ? ` ${g.value}/${g.goal}` : ""}`;
  return { kind: g.kind, char: g.char, text };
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
    const quest = questsOf(after, char).filter((q) => q.done).length > questsOf(before, char).filter((q) => q.done).length;
    const rec = before.characters[char];
    const record = before.runs > 0 && (reached > (rec?.bestStage ?? 0) || after.bests.maxChain > before.bests.maxChain || after.bests.poppedEnemies > before.bests.poppedEnemies || after.bests.threeCushions > before.bests.threeCushions);
    const has = (p: string): boolean => news.some((n) => n.startsWith(p));
    const lines = [has("캐릭터:"), has("무기:"), ["모드:끝없는 밤·도전·장난", "모드:주간 도전", "모드:하드"].some((m) => news.includes(m)), quest, has("업적:"), record].filter(Boolean).length;
    const gain = before.runs >= 3 && nextTargets(before, recorded, char, {}).some((t) => t.delta > 0);
    rows.push({ run, char, reached, gain, news, coins: recorded.coins - before.coins, can: affordable(recorded, char), lines, goal: goalOf(after), left: snapshot(after) });
  });
  return rows;
}

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};

if (process.argv.includes("--worker")) {
  // 캐릭터를 다 연 뒤에도 45판까지 이어 가게 한다 (unlock-flow는 SAVES가 있으면 45판까지 돈다)
  process.env.SAVES ??= mkdtempSync(join(tmpdir(), "first-runs-"));
  process.on("message", (m) => process.send!(play((m as { seed: number }).seed, Number(arg("runs", "15")))));
}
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
            child.disconnect();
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

  // 45판 흐름 (해금 흐름 점검)
  const med = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;
  console.log(`\n소식 줄이 다섯 이상인 판(시드별 "판(줄)"): ${all.map((x) => x.filter((r) => r.lines >= 5).map((r) => `${r.run}(${r.lines})`).join(" ") || "-").join(" / ")}`);
  console.log(`소식 줄 가장 많은 수(시드별): ${all.map((x) => Math.max(...x.map((r) => r.lines))).join(", ")}`);
  for (const at of [15, 30, 40, 45].filter((n) => n <= runs)) {
    const l = all.map((x) => x[at - 1]!.left);
    console.log(`${at}판: 잠긴 캐릭터 ${med(l.map((v) => v.locked.length))} · 친구 미션 ${med(l.map((v) => v.quests))}/${Object.keys(QUESTS.chars).length * 3} · 별 ${med(l.map((v) => v.stars))}/${Object.keys(CHARACTERS).length * 5} · 트리 ${med(l.map((v) => v.tree))}% (시드 중앙) · 시드1 잠김: ${l[0]!.locked.join(", ") || "-"}`);
  }
  const dull = (f: (r: Row) => boolean): number[] => all.map((x) => x.filter(f).length);
  const longest = (f: (r: Row) => boolean): number[] => all.map((x) => x.reduce((a, r) => ((a.now = f(r) ? a.now + 1 : 0), (a.max = Math.max(a.max, a.now)), a), { now: 0, max: 0 }).max);
  const none = (r: Row): boolean => r.news.length === 0;
  const blank = (r: Row): boolean => none(r) && !r.gain;
  console.log(`\n진전이 안 보이는 판(시드별 / 합): 새 것 없는 판 ${dull(none).join(" ")} / ${dull(none).reduce((a, b) => a + b, 0)} → '+N' 줄까지 치면 ${dull(blank).join(" ")} / ${dull(blank).reduce((a, b) => a + b, 0)} · 가장 긴 구간 ${longest(none).join(" ")} → ${longest(blank).join(" ")}`);
  // '다음 목표'가 해금을 가리킨 판마다: 실제로 다음에 열린 캐릭터와 같은가
  let hit = 0, total = 0, waitGoal = 0, waitReal = 0;
  const miss = new Map<string, number>();
  for (const x of all) {
    const opened = x.map((r) => r.news.filter((n) => n.startsWith("캐릭터:")).map((n) => n.slice(4)));
    x.forEach((r, i) => {
      if (r.goal?.kind !== "unlock") return;
      const j = opened.findIndex((o, k) => k > i && o.length > 0);
      if (j < 0) return;
      total++;
      const k = opened.findIndex((o, n) => n > i && o.includes(r.goal!.char));
      waitReal += j - i;
      waitGoal += (k < 0 ? runs : k) - i;
      if (opened[j]!.includes(r.goal.char)) hit++;
      else miss.set(r.goal.char, (miss.get(r.goal.char) ?? 0) + 1);
    });
  }
  console.log(`\n'다음 목표'가 실제로 다음에 열린 캐릭터: ${hit}/${total} (${Math.round((100 * hit) / Math.max(1, total))}%) · 가리킨 캐릭터까지 평균 ${(waitGoal / Math.max(1, total)).toFixed(1)}판, 다음 해금까지 평균 ${(waitReal / Math.max(1, total)).toFixed(1)}판`);
  console.log(`빗나간 가리킴(캐릭터 판 수): ${[...miss].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ") || "-"}`);
  console.log("\n시드 1의 '다음 목표' 줄: " + show.map((r) => `${r.run}:${r.goal ? `${r.goal.kind === "star" ? "별 " : ""}${r.goal.char} ${r.goal.text}` : "-"}`).join(" | "));
}
