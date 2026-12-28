/**
 * 레벨업 카드의 완주율 기여: 스무 명 × N시드를 '그 카드를 먼저 고른 판'과 '안 고른 판'으로 돌려 견준다
 * (카드·상자·상점 모두. 같은 시드라 난수 흔들림이 줄지만 판은 첫 선택부터 갈라진다).
 * --add: 그 카드를 고르는 값(다른 카드를 놓치는 것)을 뺀다. 판 시작에 Lv3을 칸 하나를 늘려 공짜로 얹은 판과 안 받은 판을 견준다.
 *   node tools/card-value.ts [--add] [--seeds 3] [--coins 2500] [--cards chain_amp,kick] [--jobs 4] [--json 파일]
 * --json에 한 판씩 덧붙여 적고, 다시 돌리면 이미 잰 판은 건너뛴다.
 */
import { fork } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/core/rules.ts";
import { CHARACTERS, PASSIVES, WEAPONS } from "../src/data/index.ts";
import { addPassive, recomputeStats } from "../src/progression/passives.ts";
import { BOT_WEAPON_TARGET } from "../src/progression/levelup.ts";
import { botSpend, newSave, profileOf } from "../src/progression/save.ts";
import { runCampaign } from "../src/sim/campaign.ts";
import { makeWeapon } from "../src/weapons/weapons.ts";

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};
interface Job {
  card: string;
  mode: "first" | "never";
  character: string;
  seed: number;
}
type Row = Job & { won: boolean; reached: number; got: number };
const coins = Number(arg("coins", "2500"));

const add = process.argv.includes("--add");
const GRANT_LEVEL = 3;
const slots = { passive: RULES.cards.passiveSlots, weapon: RULES.cards.weaponSlots };

const run = (j: Job): Row => {
  const meta = profileOf(botSpend({ ...newSave(), coins }, j.character), j.character);
  // --add: 'first'는 공짜로 받은 판. 두 쪽 다 그 카드를 카드로는 고르지 않는다
  const give = add && j.mode === "first";
  const passive = !!PASSIVES[j.card];
  (RULES.cards as { passiveSlots: number }).passiveSlots = slots.passive + (give && passive ? 1 : 0);
  (RULES.cards as { weaponSlots: number }).weaponSlots = slots.weapon + (give && !passive ? 1 : 0);
  const r = runCampaign(j.seed * 37 + 3, j.character, undefined, {
    meta,
    ballMode: true,
    // 공짜로 준 무기는 봇의 무기 목표 수(4)에 세지 않는다: 세면 받은 판의 봇이 다른 무기를 하나 덜 골라, 어떤 무기를 줘도 손해로 나왔다
    cardBias: (c, g) => ("id" in c && c.id === j.card ? (j.mode === "first" && !add ? 1000 : -1000) : give && !passive && c.kind === "newWeapon" && g.weapons.length === BOT_WEAPON_TARGET ? 50 : 0),
    grant: give
      ? (g) => {
          if (passive) for (let k = 0; k < GRANT_LEVEL; k++) addPassive(g, j.card);
          else if (!g.weapons.some((w) => w.def.id === j.card)) {
            g.weapons.push(makeWeapon(WEAPONS[j.card]!, GRANT_LEVEL));
            recomputeStats(g);
          }
        }
      : undefined,
  });
  // 마지막 스테이지에 든 그 카드의 레벨 (안 들었으면 0)
  const last = r.stages.at(-1)!;
  const held = new RegExp(`(?:^| )${j.card}(\\d+|evo)`).exec(PASSIVES[j.card] ? last.passives : last.weapons);
  return { ...j, won: r.won, reached: r.reached, got: held ? (held[1] === "evo" ? 8 : Number(held[1])) : 0 };
};

if (process.argv.includes("--worker")) process.on("message", (j) => process.send!(run(j as Job)));
else {
  const cards = arg("cards", [...Object.keys(PASSIVES), ...Object.values(WEAPONS).filter((w) => !w.chars && w.implemented).map((w) => w.id)].join(",")).split(",");
  const file = arg("json", "");
  const out: Row[] = file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row) : [];
  const key = (j: Job): string => `${j.card}|${j.mode}|${j.character}|${j.seed}`;
  const done = new Set(out.map(key));
  const jobs: Job[] = [];
  // 시드를 바깥에 두어, 도중에 끊겨도 모든 카드가 같은 시드 수를 갖게 한다
  for (let seed = 1; seed <= Number(arg("seeds", "3")); seed++)
    for (const card of cards)
      // --add로 무기를 얹을 때는 그 무기가 카드로 나오는 캐릭터만
      for (const character of PASSIVES[card]?.chars ?? Object.keys(CHARACTERS).filter((c) => !add || PASSIVES[card] || (CHARACTERS[c]!.weaponPool?.includes(card) ?? true)))
        for (const mode of ["first", "never"] as const) if (!done.has(key({ card, mode, character, seed }))) jobs.push({ card, mode, character, seed });
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(Number(arg("jobs", String(availableParallelism()))), jobs.length) }, () => {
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
  const pct = (list: Row[]): number => (100 * list.filter((r) => r.won).length) / (list.length || 1);
  const avg = (list: Row[], f: (r: Row) => number): number => list.reduce((a, r) => a + f(r), 0) / (list.length || 1);
  console.log(`강화 ${coins}코인 · 카드        판(한쪽)  먼저 완주%  안고름 완주%  차이   먼저 도달  안고름 도달  끝에 든 레벨`);
  for (const card of cards) {
    const a = out.filter((r) => r.card === card && r.mode === "first");
    const b = out.filter((r) => r.card === card && r.mode === "never");
    console.log(`${card.padEnd(16)} ${String(a.length).padStart(4)}  ${pct(a).toFixed(1).padStart(6)}  ${pct(b).toFixed(1).padStart(6)}  ${(pct(a) - pct(b)).toFixed(1).padStart(6)}  ${avg(a, (r) => r.reached).toFixed(2)}  ${avg(b, (r) => r.reached).toFixed(2)}  ${avg(a, (r) => r.got).toFixed(1)}`);
  }
}
