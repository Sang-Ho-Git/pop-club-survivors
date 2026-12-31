/**
 * 뜸한 때의 작은 무리(src/combat/lull.ts) 퍼즈: 같은 시드는 같은 결과인지, 도중 저장 → 이어 하기 뒤에도 똑같이 흘러가는지
 * (타이머가 남고 복원 직후에 무리가 튀어나오지 않는지), 끝없는 밤·다른 스테이지에는 안 나오는지.
 *   node tools/lull-fuzz.ts [--cases 200] [--from 1] [--jobs 4]
 */
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CAMPAIGN, CHARACTERS } from "../src/data/index.ts";
import { RULES } from "../src/core/rules.ts";
import { step } from "../src/core/game.ts";
import { botInput } from "../src/sim/bot.ts";
import { startStage, startWeapon } from "../src/sim/campaign.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";
import type { Game, Input } from "../src/core/types.ts";

interface Result {
  problems: string[];
  waves: number;
  restores: number;
  lullStages: number;
}

const random = (seed: number): (() => number) => {
  let r = seed % 2147483646 || 1;
  return () => (r = (r * 48271) % 2147483647) / 2147483647;
};

function one(n: number): Result {
  const rand = random(n * 7919);
  const chars = Object.keys(CHARACTERS);
  const char = chars[Math.floor(rand() * chars.length)]!;
  // 넷에 하나는 끝없는 밤. 6~9스테이지를 자주 고른다
  const endless = rand() < 0.25;
  const stageNo = rand() < 0.7 ? 6 + Math.floor(rand() * 4) : 1 + Math.floor(rand() * (endless ? 30 : CAMPAIGN.length));
  const id = `stage${String(stageNo).padStart(2, "0")}`;
  const friend = rand() < 0.25 ? stageNo : 4;
  const carry = { level: 1, xp: 0, hp: 9999, passives: {}, weapons: [{ id: startWeapon(char), lv: 1 + Math.floor(rand() * 3), branch: null }], gold: 0, purchases: 0, revives: 0, cardRerolls: 2, visits: { friend, gift: 5, who: "frost" } };
  const seed = 1 + Math.floor(rand() * 1e6);
  const make = (): Game => startStage(seed, char, id, structuredClone(carry), null, false, true, { ...(endless ? { endless: { seed } } : {}), });
  /** 연쇄가 드물어야 무리가 나온다: 봇 그대로, 공을 안 던지는 봇, 가만히 */
  const mode = Math.floor(rand() * 3);
  const input = (g: Game): Input => (mode === 2 ? { moveX: 0, moveY: 0, whistle: false } : mode === 1 ? { ...botInput(g), throwBall: false } : botInput(g));
  const tag = `#${n} ${char} ${endless ? "끝없는 " : ""}${id} 시드 ${seed} 입력 ${mode}`;
  const out: Result = { problems: [], waves: 0, restores: 0, lullStages: 0 };
  const fail = (m: string): void => void (out.problems.length < 3 && out.problems.push(`${tag}: ${m}`));

  const a = make();
  const b = make();
  const should = !endless && (RULES.lull.stages as readonly number[]).includes(stageNo) && friend !== stageNo;
  if (!!a.lull !== should) fail(`무리를 ${a.lull ? "건다" : "안 건다"} (손님 스테이지 ${friend})`);
  if (a.lull) out.lullStages++;
  const restoreAt = Math.floor(rand() * 70 * RULES.tickHz);
  let c: Game | null = null;
  let lastChain = 0;
  let lastWave = -1e9;
  const state = (g: Game): string => JSON.stringify(takeSnapshot(g));
  for (let t = 0; t < 100 * RULES.tickHz && a.phase === "play"; t++) {
    if (t === restoreAt) {
      c = make();
      applySnapshot(c, JSON.parse(state(a)));
      out.restores++;
      if (JSON.stringify(c.lull) !== JSON.stringify(a.lull)) fail(`복원한 타이머가 다르다 ${JSON.stringify(c.lull)} ${JSON.stringify(a.lull)}`);
    }
    for (const g of [a, b, c]) {
      if (!g) continue;
      // 쓰러지지 않게 (세 판에 똑같이)
      g.player.hp = g.player.maxHp;
      g.choices = [];
    }
    const was = a.lull?.at;
    const time = a.time;
    step(a, input(a));
    step(b, input(b));
    if (c) step(c, input(c));
    const chained = a.events.some((e) => e.type === "pop" && e.chainDepth >= 1);
    if (chained) lastChain = time;
    if (a.lull && a.lull.at !== was && !chained) {
      out.waves++;
      if (a.time - lastChain < RULES.lull.secs - 0.1) fail(`연쇄 ${(a.time - lastChain).toFixed(1)}초 만에 무리`);
      if (a.time - lastWave < RULES.lull.secs - 0.1) fail(`무리 사이 ${(a.time - lastWave).toFixed(1)}초`);
      if (a.time > a.stage!.duration - RULES.lull.quietEnd + 0.1) fail(`끝나기 직전 ${a.time.toFixed(1)}초에 무리`);
      lastWave = a.time;
    }
    if (t % 120 === 0 || t === restoreAt + 1) {
      const s = state(a);
      if (s !== state(b)) return fail(`같은 시드인데 ${time.toFixed(1)}초에 다르다`), out;
      if (c && s !== state(c)) return fail(`복원(${(restoreAt / RULES.tickHz).toFixed(1)}초) 뒤 ${time.toFixed(1)}초에 다르다`), out;
    }
  }
  return out;
}

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
};

async function main(): Promise<void> {
  const cases = Number(arg("cases", "200"));
  const from = Number(arg("from", "1"));
  const jobs = Number(arg("jobs", "4"));
  const all = await Promise.all(
    Array.from({ length: jobs }, (_, j) =>
      new Promise<Result[]>((resolve, reject) => {
        const child = fork(fileURLToPath(import.meta.url), ["--child", String(from + j), String(from + cases), String(jobs)]);
        child.once("message", (m) => resolve(m as Result[]));
        child.once("exit", (code) => code && reject(new Error(`갈래 ${j}: ${code}`)));
      }),
    ),
  );
  const rs = all.flat();
  const problems = rs.flatMap((r) => r.problems);
  const sum = (k: "waves" | "restores" | "lullStages"): number => rs.reduce((x, r) => x + r[k], 0);
  for (const p of problems.slice(0, 30)) console.log(`✗ ${p}`);
  console.log(`${rs.length}판 · 무리를 건 판 ${sum("lullStages")} · 나온 무리 ${sum("waves")} · 도중 복원 ${sum("restores")} · 문제 ${problems.length}`);
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[2] === "--child") {
  const [start, end, stride] = process.argv.slice(3).map(Number) as [number, number, number];
  const out: Result[] = [];
  for (let n = start; n < end; n += stride) out.push(one(n));
  process.send!(out, () => process.exit(0));
} else await main();
