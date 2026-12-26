/**
 * 소동이 난이도를 바꾸는지: 대표 캐릭터 여섯의 완주율을 있을 때·없을 때 견준다.
 *   node tools/commotion-measure.ts [--seeds 12] [--coins 0,2500] [--jobs 4]
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { botSpend, newSave, profileOf } from "../src/progression/save.ts";
import { runCampaign } from "../src/sim/campaign.ts";

const CHARS = ["olly", "shepherd", "cue", "pale", "breeze", "yoyo"];
const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};
interface Job { character: string; seed: number; coins: number; on: boolean }
const run = (j: Job): Job & { won: boolean; reached: number } => {
  const meta = j.coins > 0 ? profileOf(botSpend({ ...newSave(), coins: j.coins }, j.character), j.character) : undefined;
  const r = runCampaign(j.seed * 37 + 3, j.character, undefined, { meta, ballMode: true, commotion: j.on });
  return { ...j, won: r.won, reached: r.reached };
};

if (process.argv.includes("--worker")) process.on("message", (j) => process.send!(run(j as Job)));
else {
  const coins = arg("coins", "0,2500").split(",").map(Number);
  const jobs: Job[] = [];
  for (const c of coins) for (const on of [false, true]) for (const character of CHARS) for (let seed = 1; seed <= Number(arg("seeds", "12")); seed++) jobs.push({ character, seed, coins: c, on });
  const out: ReturnType<typeof run>[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(Number(arg("jobs", String(availableParallelism()))), jobs.length) }, () => {
      const child = fork(fileURLToPath(import.meta.url), [...process.argv.slice(2), "--worker"]);
      return new Promise<void>((done) => {
        const feed = (): void => {
          const j = jobs[next++];
          if (j) child.send(j);
          else {
            child.kill();
            done();
          }
        };
        child.on("message", (m) => {
          out.push(m as ReturnType<typeof run>);
          feed();
        });
        feed();
      });
    }),
  );
  for (const c of coins)
    for (const on of [false, true]) {
      const l = out.filter((x) => x.coins === c && x.on === on);
      const won = l.filter((x) => x.won).length;
      console.log(`강화 ${c} · 소동 ${on ? "있음" : "없음"}: 완주 ${won}/${l.length} (${((100 * won) / l.length).toFixed(1)}%) · 평균 도달 ${(l.reduce((a, x) => a + x.reached, 0) / l.length).toFixed(2)}`);
    }
}
