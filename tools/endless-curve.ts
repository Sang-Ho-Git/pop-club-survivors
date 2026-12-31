/**
 * 끝없는 밤의 난이도 곡선 (화면 없이, 쓰러지는 봇): 스테이지마다 몇 판이 거기까지 갔고 넘겼는지, 버틴 시간, 최저 체력.
 *   node tools/endless-curve.ts [--seeds 8] [--chars olly,cue,fizzy] [--jobs 4]
 * 영구 강화는 끝까지 찍은 상태, 1스테이지부터.
 */
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CAMPAIGN } from "../src/data/index.ts";
import { botSpend, newSave, profileOf } from "../src/progression/save.ts";
import { runCampaign } from "../src/sim/campaign.ts";
import type { StageResult } from "../src/sim/campaign.ts";

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
};

function play(char: string, seed: number): StageResult[] {
  const save = botSpend({ ...newSave(), coins: 1e9 }, char);
  return runCampaign(seed, char, CAMPAIGN, { ballMode: true, endless: true, maxStage: 50, meta: profileOf(save, char) }).stages;
}

async function main(): Promise<void> {
  const seeds = Number(arg("seeds", "8"));
  const tasks = arg("chars", "olly,cue,fizzy").split(",").flatMap((c) => Array.from({ length: seeds }, (_, i) => [c, i + 1] as const));
  const out: StageResult[][] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Number(arg("jobs", "4")) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await new Promise<StageResult[]>((resolve, reject) => {
          const child = fork(fileURLToPath(import.meta.url), ["--child", tasks[i]![0], String(tasks[i]![1])]);
          child.once("message", (x) => resolve(x as StageResult[]));
          child.once("exit", (code) => code && reject(new Error(`${tasks[i]!.join(" ")}: ${code}`)));
        });
      }
    }),
  );
  console.log(`| 스테이지 | 온 판 / ${tasks.length} | 넘긴 판 | 버틴 시간 중앙(초) | 최저 체력 중앙 | 방울 최대 |`);
  console.log("|---|---|---|---|---|---|");
  for (let n = 1; n <= 50; n++) {
    const at = out.map((s) => s[n - 1]).filter((x): x is StageResult => !!x);
    if (at.length === 0) break;
    const mid = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    console.log(`| ${n} | ${at.length} | ${at.filter((x) => x.cleared).length} | ${Math.round(mid(at.map((x) => x.survived)))} | ${Math.round(mid(at.map((x) => x.hpMin)) * 100)}% | ${Math.max(...at.map((x) => x.alivePeak))} |`);
  }
}

if (process.argv[2] === "--child") process.send!(play(process.argv[3]!, Number(process.argv[4])), () => process.exit(0));
else await main();
