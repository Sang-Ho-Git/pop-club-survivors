/**
 * 다시 뽑기의 값: 봇이 '하위 카드만 셋'일 때 다시 뽑는 판과 안 뽑는 판을 같은 시드로 견준다.
 *   node tools/reroll-bot.ts --json 파일 [--seeds 16] [--coins 600]
 * 하위 카드 = 공짜 값 표(docs/2026-12-26-주말-작업.md 갈래 64-(2))에서 +12%p 이하인 것과 채움(회복·골드).
 * 다시 돌리면 이미 잰 판은 건너뛴다.
 */
import { fork } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import type { Card } from "../src/core/types.ts";
import { CHARACTERS } from "../src/data/index.ts";
import { botSpend, newSave, profileOf } from "../src/progression/save.ts";
import { runCampaign } from "../src/sim/campaign.ts";

const WEAK = new Set(["kick", "lasso", "paint_gun", "whirlwind", "reflect_wall", "shepherd_bell", "elasticity", "guiding_star", "prism_lens", "centrifuge", "mixing_palette"]);
const weak = (c: Card): boolean => c.kind === "heal" || c.kind === "gold" || ("id" in c && c.kind !== "evolve" && c.kind !== "boon" && c.kind !== "burst" && WEAK.has(c.id));

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};
interface Job {
  character: string;
  seed: number;
  reroll: boolean;
}
type Row = Job & { won: boolean; reached: number; used: number };
const coins = Number(arg("coins", "600"));

const run = (j: Job): Row => {
  let used = 0;
  const meta = profileOf(botSpend({ ...newSave(), coins }, j.character), j.character);
  const r = runCampaign(j.seed * 37 + 3, j.character, undefined, {
    meta,
    ballMode: true,
    botReroll: j.reroll
      ? (cards) => {
          const again = cards.every(weak);
          if (again) used++;
          return again;
        }
      : undefined,
  });
  return { ...j, won: r.won, reached: r.reached, used };
};

if (process.argv.includes("--worker")) process.on("message", (j) => process.send!(run(j as Job)));
else {
  const file = arg("json", "");
  const out: Row[] = file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row) : [];
  const key = (j: Job): string => `${j.character}|${j.seed}|${j.reroll}`;
  const done = new Set(out.map(key));
  const jobs: Job[] = [];
  for (let seed = 1; seed <= Number(arg("seeds", "16")); seed++)
    for (const character of Object.keys(CHARACTERS)) for (const reroll of [false, true]) if (!done.has(key({ character, seed, reroll }))) jobs.push({ character, seed, reroll });
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => {
      const child = fork(fileURLToPath(import.meta.url), [...process.argv.slice(2), "--worker"]);
      return new Promise<void>((finish) => {
        const feed = (): void => {
          const j = jobs[next++];
          if (j) child.send(j);
          else {
            child.kill();
            finish();
          }
        };
        child.on("message", (m) => {
          out.push(m as Row);
          if (file) appendFileSync(file, `${JSON.stringify(m)}\n`);
          feed();
        });
        feed();
      });
    }),
  );
  const pairs = out.filter((r) => r.reroll).flatMap((b) => {
    const a = out.find((x) => !x.reroll && x.character === b.character && x.seed === b.seed);
    return a ? [[a, b] as const] : [];
  });
  const n = pairs.length || 1;
  const up = pairs.filter(([a, b]) => b.won && !a.won).length;
  const down = pairs.filter(([a, b]) => a.won && !b.won).length;
  const pct = (f: (p: readonly [Row, Row]) => boolean): string => ((100 * pairs.filter(f).length) / n).toFixed(1);
  console.log(`강화 ${coins}코인 · 짝 ${pairs.length} · 안 뽑음 ${pct(([a]) => a.won)}% → 뽑음 ${pct(([, b]) => b.won)}% (${((100 * (up - down)) / n).toFixed(1)}%p ±${((100 * Math.sqrt(up + down)) / n).toFixed(1)}) · 판당 ${(pairs.reduce((t, [, b]) => t + b.used, 0) / n).toFixed(2)}번`);
}
