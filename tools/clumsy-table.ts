/**
 * 첫 판들의 벽이 '서툰 손' 때문인지 '느린 성장' 때문인지 가르는 자료 (화면 없이 판 안 규칙 그대로).
 * 새 세이브로 같은 캐릭터를 이어 하며 번 코인은 판마다 싼 것부터 강화를 산다.
 *   node tools/clumsy-table.ts [--seeds 3] [--runs 20] [--jobs 4] [--out docs/data/clumsy-runs.jsonl]
 * 서툰 손: 웹의 -clumsy를 옮긴 것 (0.45초 늦게, 조준 ±25°, 다섯에 한 번 엉뚱한 곳). 서툰 고르기: 카드·상점 품목을 아무거나.
 * 웹의 서툰 봇은 상점에서 열에 셋은 그냥 넘어가는데 여기서는 살 수 있는 만큼 산다.
 */
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CAMPAIGN } from "../src/data/index.ts";
import { botSpend, newSave, profileOf, recordRun } from "../src/progression/save.ts";
import { lockedWeapons, UNLOCKS } from "../src/progression/unlocks.ts";
import { runCampaign } from "../src/sim/campaign.ts";
import { botInput } from "../src/sim/bot.ts";
import type { Card, Game, Input } from "../src/core/types.ts";

export const MODES = {
  A: { name: "서툰 손 + 서툰 고르기 + 강화", hand: true, pick: true, spend: true },
  B: { name: "서툰 손 + 서툰 고르기, 강화 안 삼", hand: true, pick: true, spend: false },
  C: { name: "서툰 손 + 봇 고르기 + 강화", hand: true, pick: false, spend: true },
  D: { name: "봇 손 + 서툰 고르기 + 강화", hand: false, pick: true, spend: true },
  E: { name: "봇 손 + 봇 고르기, 강화 안 삼", hand: false, pick: false, spend: false },
} as const;
type ModeId = keyof typeof MODES;

interface Row {
  mode: ModeId;
  seed: number;
  run: number;
  character: string;
  reached: number;
  stage: number;
  won: boolean;
  cause: string;
  seconds: number;
  earned: number;
  coins: number;
  bought: string[];
  metaLevels: number;
}

function random(seed: number): () => number {
  let r = seed % 2147483646 || 1;
  return () => (r = (r * 48271) % 2147483647) / 2147483647;
}

function clumsyHand(rand: () => number): (g: Game, fresh: Input) => Input {
  let at = 0;
  let next: Input | null = null;
  let now = { moveX: 0, moveY: 0 } as Input;
  return (g, fresh) => {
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

/** 쓰러진 판의 마지막 틱을 보고 무엇에 맞았는지 */
function causeOf(g: Game): string {
  if (!g.player.dead) return "시간 초과";
  const hit = g.events.find((e) => e.type === "hazard-hit");
  const boss = g.enemies.some((e) => !e.dead && e.rank === "boss") ? " (보스 있음)" : "";
  if (hit && hit.type === "hazard-hit") return `공격 ${hit.act}${boss}`;
  const p = g.player;
  const near = g.enemies.filter((e) => !e.dead && e.state === "walk" && Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + e.radius + 2);
  const rank = near.some((e) => e.rank === "boss") ? "보스 몸" : near.some((e) => e.rank === "elite") ? "엘리트 몸" : "방울";
  return `${rank}${rank === "보스 몸" ? "" : boss}`;
}

const levels = (s: ReturnType<typeof newSave>, ch: string): Record<string, number> => ({ ...(profileOf(s, ch) as Record<string, number>) });

function play(mode: ModeId, seed: number, runs: number): Row[] {
  const m = MODES[mode];
  const ch = UNLOCKS.order[0]!;
  let save = newSave();
  const rows: Row[] = [];
  for (let run = 1; run <= runs; run++) {
    const s = seed * 1000 + run;
    const hand = clumsyHand(random(s));
    const pickRand = random(s + 77777);
    const scores = new WeakMap<Card, number>();
    let game: Game | null = null;
    const r = runCampaign(s, ch, CAMPAIGN, {
      ballMode: true,
      meta: profileOf(save, ch),
      lockedWeapons: lockedWeapons(save),
      commotion: save.runs >= 3,
      prep: "lunch",
      input: (g) => {
        game = g;
        const fresh = botInput(g);
        return m.hand ? hand(g, fresh) : fresh;
      },
      ...(m.pick
        ? {
            cardBias: (c: Card) => {
              if (!scores.has(c)) scores.set(c, 1000 + pickRand() * 1000);
              return scores.get(c)!;
            },
          }
        : {}),
    });
    const before = save;
    const recorded = recordRun(save, { ...r, firstGift: true, evolved: r.stages.flatMap((x) => x.evolved), elites: r.stages.reduce((a, x) => a + x.elitesKilled, 0) });
    save = m.spend ? botSpend(recorded, ch) : recorded;
    const was = levels(before, ch);
    const now = levels(save, ch);
    rows.push({
      mode,
      seed,
      run,
      character: ch,
      reached: r.reached,
      stage: r.stages.length,
      won: r.won,
      cause: r.won ? "완주" : causeOf(game!),
      seconds: Math.round(r.stages.reduce((a, x) => a + x.survived, 0)),
      earned: recorded.coins - before.coins,
      coins: save.coins,
      bought: Object.keys(now).flatMap((k) => (now[k]! > (was[k] ?? 0) ? [`${k}+${now[k]! - (was[k] ?? 0)}`] : [])),
      metaLevels: Object.values(now).reduce((a, x) => a + x, 0),
    });
  }
  return rows;
}

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
};

async function main(): Promise<void> {
  const seeds = Number(arg("seeds", "3"));
  const runs = Number(arg("runs", "20"));
  const tasks = (Object.keys(MODES) as ModeId[]).flatMap((mode) => Array.from({ length: seeds }, (_, i) => ({ mode, seed: i + 1 })));
  const out: Row[][] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Number(arg("jobs", "4")) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await new Promise<Row[]>((resolve, reject) => {
          const child = fork(fileURLToPath(import.meta.url), ["--child", tasks[i]!.mode, String(tasks[i]!.seed), String(runs)]);
          child.once("message", (x) => resolve(x as Row[]));
          child.once("exit", (code) => code && reject(new Error(`${tasks[i]!.mode} 시드 ${tasks[i]!.seed}: ${code}`)));
        });
      }
    }),
  );
  const rows = out.flat();
  writeFileSync(arg("out", "docs/data/clumsy-runs.jsonl"), rows.map((r) => `${JSON.stringify(r)}\n`).join(""));
  const mean = (xs: number[]): string => (xs.reduce((a, b) => a + b, 0) / (xs.length || 1)).toFixed(1);
  console.log("| 조건 | 1~5판 평균 스테이지 | 6~10판 | 11~20판 | 가장 멀리(시드별) | 첫 완주 판(시드별) | 산 강화 단계(20판 뒤) |\n|---|---|---|---|---|---|---|");
  for (const [id, m] of Object.entries(MODES)) {
    const of = rows.filter((r) => r.mode === id);
    const band = (a: number, b: number): string => mean(of.filter((r) => r.run >= a && r.run <= b).map((r) => r.stage));
    const bySeed = Array.from({ length: seeds }, (_, i) => of.filter((r) => r.seed === i + 1));
    console.log(`| ${id} ${m.name} | ${band(1, 5)} | ${band(6, 10)} | ${band(11, runs)} | ${bySeed.map((x) => Math.max(...x.map((r) => r.stage))).join(" / ")} | ${bySeed.map((x) => x.find((r) => r.won)?.run ?? "-").join(" / ")} | ${bySeed.map((x) => x.at(-1)!.metaLevels).join(" / ")} |`);
  }
  console.log("\n### A의 판별 표\n\n| 판 | " + Array.from({ length: seeds }, (_, i) => `시드${i + 1} 스테이지 | 원인 | 판 길이 | 번 코인 | 산 강화`).join(" | ") + " |");
  console.log(`|---|${"---|".repeat(seeds * 5)}`);
  for (let run = 1; run <= runs; run++) {
    const cells = Array.from({ length: seeds }, (_, i) => {
      const r = rows.find((x) => x.mode === "A" && x.seed === i + 1 && x.run === run)!;
      return `${r.stage} | ${r.cause} | ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, "0")} | ${r.earned} | ${r.bought.join(" ") || "-"}`;
    });
    console.log(`| ${run} | ${cells.join(" | ")} |`);
  }
  console.log("\n쓰러진 원인 (조건별)");
  for (const id of Object.keys(MODES)) {
    const n: Record<string, number> = {};
    for (const r of rows.filter((x) => x.mode === id && !x.won)) n[r.cause] = (n[r.cause] ?? 0) + 1;
    console.log(`- ${id}: ${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  }
}

if (process.argv[2] === "--child") process.send!(play(process.argv[3] as ModeId, Number(process.argv[4]), Number(process.argv[5])), () => process.exit(0));
else await main();
