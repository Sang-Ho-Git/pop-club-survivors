/**
 * 해금의 흐름 재기: 빈 세이브에서 봇이 판을 이어 하며 캐릭터가 몇 판째에 열리는지 본다.
 *   node tools/unlock-flow.ts [--seeds 8] [--from 1] [--runs 70] [--jobs 4] [--json 파일]
 * 사람 흉내 순서: 새로 열린(아직 안 해 본) 캐릭터를 먼저, 그다음은 아직 완주 못 한 캐릭터를 돌려 쓰고, 다 완주했으면 전부 돌려 쓴다.
 * 하드가 열리면 HARD_EVERY판에 한 번은 완주해 본 캐릭터 중 가장 많이 키운 것으로 하드를 한다.
 * 끝없는 밤·장난으로 여는 캐릭터가 잠겨 있으면, 첫 완주 뒤 NEW_MODE_EVERY판에 한 번씩 끝없는 밤 한 판과 장난 하나를 켠 판을 한다
 * (사람처럼 완주해 본 것 중 많이 키운 캐릭터로, 장난은 아직 안 깬 것 중 견딜 만한 것부터).
 * PICK=even을 주면 가장 적게 해 본 캐릭터를 고른다 (사람처럼 골고루).
 * 오늘의·주간 도전은 하지 않는다. CHALLENGE=3을 주면 (첫 완주 뒤) 세 판에 한 번은 도전 판을 한다:
 * 오늘의 도전과 주간 도전을 번갈아(주간은 열린 뒤), 도전 한 번마다 날짜가 하루 지난다. 도전 판은 누적 기록에 안 들어가고 도장만 남는다.
 * 하드·끝없는 밤·장난·대가 길의 차례는 도전이 아닌 판만 세어 정한다 (도전이 그 차례를 가로채면 파도·총총이 안 열린다).
 * 코인은 판이 끝날 때마다 방금 한 캐릭터의 영구 강화에 싼 것부터 쓴다.
 * 결과의 판 번호는 "그 판이 끝나며 열렸다" (첫 판 = 1).
 */
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CAMPAIGN } from "../src/data/index.ts";
import { RULES } from "../src/core/rules.ts";
import { dailyChallenge, dailyKey, dailyMeta, recordDaily } from "../src/progression/daily.ts";
import { isWeeklyUnlocked, recordWeekly, weekKey, weeklyChallenge } from "../src/progression/weekly.ts";
import { botSpend, newSave, profileOf, recordRun, treeProgress } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import type { PrankId } from "../src/progression/pranks.ts";
import { questsDone } from "../src/progression/quests.ts";
import { isHardUnlocked, lockedWeapons, newlyUnlocked, statValue, UNLOCKS } from "../src/progression/unlocks.ts";
import { runCampaign } from "../src/sim/campaign.ts";
import { botInput } from "../src/sim/bot.ts";
import type { Game, Input } from "../src/core/types.ts";
import type { CampaignReport } from "../src/sim/campaign.ts";

const HARD_EVERY = 4;
const NEW_MODE_EVERY = 4;
/** 봇이 켜 보는 장난: 2500코인에서 완주율이 덜 떨어지는 것부터 */
const BOT_PRANKS: PrankId[] = ["bigshot", "dry", "pockets", "swift", "bare", "prickly"];
/** 환경 변수 SAVES=폴더 를 주면 이 판들이 끝난 뒤의 세이브를 남긴다 (화면 점검용) */
const SNAPSHOTS = [5, 15, 30, 45];

export interface FlowRow {
  run: number;
  char: string;
  hard: boolean;
  reached: number;
  opened: string[];
  /** 이 판까지의 누적·최고 (조건 수치를 고를 때 본다) */
  stats: Record<string, number>;
}

function pickChar(save: SaveData, run: number, turn: number): { char: string; hard: boolean } {
  const open = save.unlocked;
  const fresh = [...open].reverse().find((c) => !save.characters[c]?.runs);
  if (fresh) return { char: fresh, hard: false };
  if (isHardUnlocked(save) && run % HARD_EVERY === 0) {
    const won = open.filter((c) => (save.characters[c]?.wins ?? 0) > 0).sort((a, b) => treeProgress(save, b) - treeProgress(save, a) || a.localeCompare(b));
    // 가장 많이 키운 셋을 번갈아 (한 캐릭터만 막히면 영영 못 깨는 것을 피한다)
    const pool = won.slice(0, 3);
    if (pool.length > 0) return { char: pool[(run / HARD_EVERY) % pool.length | 0]!, hard: true };
  }
  // PICK=even: 사람처럼 골고루 고른다 (가장 적게 해 본 캐릭터부터). 기본은 완주 못 한 것을 돌려 쓰는데, 일찍 완주한 캐릭터가 거의 안 뽑힌다
  if (process.env.PICK === "even") return { char: [...open].sort((a, b) => (save.characters[a]?.runs ?? 0) - (save.characters[b]?.runs ?? 0) || open.indexOf(a) - open.indexOf(b))[0]!, hard: false };
  const todo = open.filter((c) => !(save.characters[c]?.wins ?? 0));
  const list = todo.length > 0 ? todo : open;
  return { char: list[turn % list.length]!, hard: false };
}

/** 완주해 본 것 중 많이 키운 셋을 번갈아 (새 모드를 할 때) */
function strongest(save: SaveData, run: number): string {
  const won = save.unlocked.filter((c) => (save.characters[c]?.wins ?? 0) > 0).sort((a, b) => treeProgress(save, b) - treeProgress(save, a) || a.localeCompare(b)).slice(0, 3);
  return won[Math.floor(run / NEW_MODE_EVERY) % won.length] ?? save.unlocked[0]!;
}

/** 이 판에서 진화시킨 무기 */
function evolvedIn(r: CampaignReport): string[] {
  const out = new Set(r.stages.flatMap((s) => s.evolved));
  for (const m of (r.stages.at(-1)?.weapons ?? "").split(" ")) if (m.includes("evo")) out.add(m.slice(0, m.indexOf("evo")));
  return [...out];
}

/** CLUMSY=1: 웹의 '-clumsy'를 옮긴 서툰 사람 (0.45초 늦게, 조준 ±25°, 다섯에 한 번 엉뚱한 곳) */
function clumsy(seed: number): (g: Game) => Input {
  let r = seed % 2147483646 || 1;
  const rand = (): number => ((r = (r * 48271) % 2147483647) / 2147483647);
  let at = 0;
  let next: Input | null = null;
  let now: Input = { moveX: 0, moveY: 0 } as Input;
  return (g) => {
    const fresh = botInput(g);
    if (g.time < at - 1) at = 0;
    if (g.time >= at) {
      at = g.time + 0.45;
      now = next ?? now;
      next = fresh;
      if (fresh.aimX !== undefined && fresh.aimY !== undefined) {
        const dx = fresh.aimX - g.player.x;
        const dy = fresh.aimY - g.player.y;
        const t = rand() < 0.2 ? rand() * Math.PI * 2 : (rand() - 0.5) * 0.87;
        next = { ...fresh, aimX: g.player.x + dx * Math.cos(t) - dy * Math.sin(t), aimY: g.player.y + dx * Math.sin(t) + dy * Math.cos(t) };
      }
    }
    return now;
  };
}

/** 판 하나가 끝날 때: 시작 전 세이브, 기록한 뒤(코인을 쓰기 전), 코인을 쓴 뒤 */
export type OnRun = (r: { run: number; char: string; hard: boolean; before: SaveData; recorded: SaveData; after: SaveData; result: CampaignReport }) => void;

export function flow(seed: number, maxRuns: number, onRun?: OnRun): FlowRow[] {
  let save = newSave();
  let prankWins = 0;
  let pactTen = 0;
  const rows: FlowRow[] = [];
  const all = Object.keys(UNLOCKS.characters);
  const challengeEvery = Number(process.env.CHALLENGE ?? 0);
  let challenges = 0;
  for (let run = 1; run <= maxRuns; run++) {
    if (challengeEvery > 0 && save.wins > 0 && run % challengeEvery === 1 % challengeEvery) {
      const date = new Date(2027, 0, 4 + challenges);
      const week = challenges % 2 === 1 && isWeeklyUnlocked(save);
      challenges++;
      const c = week ? weeklyChallenge(weekKey(date)) : dailyChallenge(dailyKey(date));
      // 같은 주의 도전은 같은 판이지만, 사람은 다시 할 때 다르게 움직인다: 봇 판의 시드만 날마다 바꾼다
      const r = runCampaign(c.seed + (week ? challenges * 31 : 0), c.character, CAMPAIGN, { ballMode: true, applied: dailyMeta(c), pranks: c.pranks, prankScale: RULES.pranks.dailyPower, commotion: true });
      const rec = { date: c.date, reached: r.reached, won: r.won, time: 1, pops: 0, character: c.character };
      const before = save;
      save = botSpend(week ? recordWeekly(save, rec).save : recordDaily(save, rec).save, c.character);
      rows.push({ run, char: c.character, hard: false, reached: r.reached, opened: newlyUnlocked(before, save), stats: { ...rows.at(-1)!.stats, stamps: statValue(save, "total", "stamps"), won: r.won ? 1 : 0, pact: 0 } });
      if (all.every((id) => save.unlocked.includes(id))) break;
      continue;
    }
    // 봇의 차례(하드·끝없는 밤·장난·대가 길)는 도전이 아닌 판만 센다: 도전이 그 차례를 가로채지 않게
    const n = run - challenges;
    const picked = pickChar(save, n, seed + run);
    // 새로 연 캐릭터를 해 보는 판은 건드리지 않는다
    const fresh = !save.characters[picked.char]?.runs;
    const endless = save.wins > 0 && !fresh && !save.unlocked.includes("twinkle") && n % NEW_MODE_EVERY === 1;
    // 아직 완주로 남기지 못한 장난을 켠다
    const prank = save.wins > 0 && !fresh && !save.unlocked.includes("prank") && n % NEW_MODE_EVERY === 3 ? BOT_PRANKS.find((p) => !save.feats.prankKinds.includes(p)) : undefined;
    const { char, hard } = endless || prank ? { char: strongest(save, n), hard: false } : picked;
    // 넘실이 잠겨 있으면 세 판에 한 번은 갈림길에서 대가를 치르는 길을 고른다.
    // PACT=always는 갈림길마다 고르는 사람(처음 세 판에는 갈림길이 없다), PACT=never는 한 번도 안 고르는 사람
    const mode = process.env.PACT;
    const pact = !hard && !endless && (mode === "always" ? save.runs >= 3 : mode !== "never" && !save.unlocked.includes("wave") && n % 3 === 0);
    const r = runCampaign(seed * 1000 + run, char, CAMPAIGN, { ballMode: true, meta: profileOf(save, char), hard, lockedWeapons: lockedWeapons(save), endless, ...(endless ? { maxStage: 30 } : {}), pranks: prank ? [prank] : [], commotion: !endless && save.runs >= 3, ...(pact ? { fork: "pact" as const } : {}), ...(process.env.CLUMSY ? { input: clumsy(seed * 1000 + run) } : {}) });
    const before = save;
    const recorded = recordRun(save, { ...r, pact, hard, firstGift: true, endless, prankIds: prank ? [prank] : [], evolved: evolvedIn(r), elites: r.stages.reduce((a, s) => a + s.elitesKilled, 0) });
    save = botSpend(recorded, char);
    if (pact && r.reached >= 10) pactTen++;
    onRun?.({ run, char, hard, before, recorded, after: save, result: r });
    if (prank && r.won) prankWins++;
    rows.push({
      run,
      char,
      hard,
      reached: r.reached,
      opened: newlyUnlocked(before, save),
      stats: {
        pops: save.totals.poppedEnemies,
        cushion: save.totals.cushionPops,
        bombs: save.totals.bombPops,
        big: save.totals.bigPops,
        long: save.totals.longChains,
        cherry: save.totals.cherries,
        clean: save.totals.cleanStages,
        three: save.totals.threeCushions,
        chain: save.bests.maxChain,
        wins: save.wins,
        evolved: save.feats.evolved.length,
        winChars: Object.values(save.characters).filter((c) => c.wins > 0).length,
        hardWins: save.hardWins,
        elites: save.feats.elites,
        evolutions: save.feats.evolutions,
        reached: save.totals.reached,
        endlessBest: save.endlessBest,
        prankKinds: save.feats.prankKinds.length,
        quests: all.reduce((a, c) => a + questsDone(save, c), 0),
        pactWins: save.feats.pactWins,
        pactTen,
        stamps: statValue(save, "total", "stamps"),
        commotions: save.totals.commotions,
        won: r.won ? 1 : 0,
        pact: pact ? 1 : 0,
        prankWins,
      },
    });
    if (process.env.SAVES && SNAPSHOTS.includes(run)) writeFileSync(`${process.env.SAVES}/s${seed}-r${run}.json`, JSON.stringify(save));
    // 세이브를 뽑을 때는 마지막 시점까지 이어 간다
    if (all.every((c) => save.unlocked.includes(c)) && (!process.env.SAVES || run >= Math.max(...SNAPSHOTS))) break;
  }
  return rows;
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? (process.argv[i + 1] as string) : fallback;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

async function main(): Promise<void> {
  const seeds = Number(arg("seeds", "8"));
  const from = Number(arg("from", "1"));
  const runs = Number(arg("runs", "70"));
  const jobs = Number(arg("jobs", "4"));
  const results: FlowRow[][] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(jobs, seeds) }, async () => {
      while (next < seeds) {
        const i = next++;
        results[i] = await new Promise<FlowRow[]>((resolve, reject) => {
          const child = fork(fileURLToPath(import.meta.url), ["--child", String(from + i), String(runs)]);
          child.once("message", (m) => resolve(m as FlowRow[]));
          child.once("exit", (code) => code && reject(new Error(`시드 ${from + i}: ${code}`)));
        });
      }
    }),
  );
  if (arg("json", "")) writeFileSync(arg("json", ""), JSON.stringify(results));
  const ids = Object.keys(UNLOCKS.characters);
  console.log(`시드 ${from}~${from + seeds - 1}, 최대 ${runs}판`);
  console.log(`| 시드 | ${ids.join(" | ")} |`);
  console.log(`|---|${ids.map(() => "---|").join("")}`);
  const at = results.map((rows) => ids.map((id) => rows.find((r) => r.opened.includes(id))?.run ?? Infinity));
  at.forEach((a, i) => console.log(`| ${from + i} | ${a.map((n) => (n === Infinity ? "-" : n)).join(" | ")} |`));
  console.log(`| **중앙** | ${ids.map((_, k) => median(at.map((a) => a[k]!))).map((n) => (n === Infinity ? "-" : n)).join(" | ")} |`);
  const gap = (a: number[]): number => {
    const s = [0, ...a.filter((n) => n !== Infinity)].sort((x, y) => x - y);
    return Math.max(...s.slice(1).map((n, i) => n - s[i]!));
  };
  const burst = (rows: FlowRow[]): number => Math.max(...rows.map((r) => r.opened.length));
  console.log(`\n가장 긴 빈 구간(판): ${at.map(gap).join(", ")} · 한 판에 가장 많이 열린 수: ${results.map(burst).join(", ")} · 10판 안에 열린 수: ${at.map((a) => a.filter((n) => n <= 10).length).join(", ")}`);
}

// 다른 도구가 flow를 가져다 쓸 때는 아무것도 돌리지 않는다
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--child") process.send!(flow(Number(process.argv[3]), Number(process.argv[4])), () => process.exit(0));
  else await main();
}
