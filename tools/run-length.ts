/**
 * 15스테이지 완주 한 판의 길이(1배속 추정): 판 안 시간(봇 시뮬) + 고르는 시간(가정).
 *   node tools/run-length.ts [--seeds 2] [--coins 2500] [--jobs 4]
 * 가정(초): 레벨업 카드 6, 상자 하나 6, 정비 상점 20(마지막 뒤에는 없음), 갈림길 10, 스테이지마다 클리어 연출 3.
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { CHARACTERS } from "../src/data/index.ts";
import { botSpend, newSave, profileOf } from "../src/progression/save.ts";
import { runCampaign } from "../src/sim/campaign.ts";
import type { CampaignReport } from "../src/sim/campaign.ts";

export const PICK = { card: 6, chest: 6, shop: 20, fork: 10, clear: 3 } as const;
const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};
interface Job { character: string; seed: number }

const run = (j: Job): { job: Job; r: CampaignReport } => {
  const meta = profileOf(botSpend({ ...newSave(), coins: Number(arg("coins", "2500")) }, j.character), j.character);
  return { job: j, r: runCampaign(j.seed * 37 + 3, j.character, undefined, { meta, ballMode: true }) };
};

if (process.argv.includes("--worker")) process.on("message", (j) => process.send!(run(j as Job)));
else {
  const jobs: Job[] = [];
  for (const character of Object.keys(CHARACTERS)) for (let seed = 1; seed <= Number(arg("seeds", "2")); seed++) jobs.push({ character, seed });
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
            child.disconnect();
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
  const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const min = (s: number): string => (s / 60).toFixed(1);
  const won = out.filter((x) => x.r.won);
  const parts = (r: CampaignReport): { play: number; pick: number; boss: number } => {
    const play = r.stages.reduce((a, s) => a + s.survived, 0);
    const cards = r.stages.at(-1)!.levelEnd - 1;
    const chests = r.stages.reduce((a, s) => a + s.chests, 0);
    const pick = cards * PICK.card + chests * PICK.chest + (r.stages.length - 1) * PICK.shop + 2 * PICK.fork + r.stages.length * PICK.clear;
    const boss = r.stages.filter((s) => s.bossTime !== null).reduce((a, s) => a + s.survived, 0);
    return { play, pick, boss };
  };
  console.log(`완주 ${won.length}/${out.length}판 (강화 ${arg("coins", "2500")}코인)`);
  console.log("| 캐릭터 | 완주 판 | 판 안(분) | 그중 대장 판(분) | 고르기(분) | 합(분) | 카드 수 |\n| --- | --- | --- | --- | --- | --- | --- |");
  for (const id of Object.keys(CHARACTERS)) {
    const l = won.filter((x) => x.job.character === id);
    if (l.length === 0) { console.log(`| ${id} | 0 | - | - | - | - | - |`); continue; }
    const p = l.map((x) => parts(x.r));
    console.log(`| ${id} | ${l.length} | ${min(mean(p.map((x) => x.play)))} | ${min(mean(p.map((x) => x.boss)))} | ${min(mean(p.map((x) => x.pick)))} | ${min(mean(p.map((x) => x.play + x.pick)))} | ${Math.round(mean(l.map((x) => x.r.stages.at(-1)!.levelEnd - 1)))} |`);
  }
  console.log("\n| 스테이지 | 종류 | 평균 걸린 시간(초) | 정해진 버티기(초) | 대장 처치까지(초) |\n| --- | --- | --- | --- | --- |");
  const { CAMPAIGN, stage } = await import("../src/data/index.ts");
  CAMPAIGN.forEach((id, i) => {
    const st = stage(id);
    const s = won.map((x) => x.r.stages[i]!);
    const boss = s.map((x) => x.bossTime).filter((v): v is number => v !== null);
    console.log(`| ${i + 1} | ${st.clear ?? "survive"} | ${mean(s.map((x) => x.survived)).toFixed(0)} | ${st.clear === "boss" || st.clear === "elites" ? "-" : st.duration} | ${boss.length ? mean(boss).toFixed(0) : "-"} |`);
  });
}
