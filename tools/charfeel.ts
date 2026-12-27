/**
 * 캐릭터의 개성 재기: 봇이 2500코인 프로필로 판을 돌리며 전용(시작) 무기가 판에서 얼마나 일하는지 센다.
 *   node tools/charfeel.ts [--chars a,b] [--seeds 24] [--seed-start 11] [--coins 2500] [--hard] [--commotion] [--json 파일]
 *
 * 발동 = 무기가 움직인 횟수(fires), 대상 = 무기가 맞히거나 옮기거나 묶은 방울 수(hits, 뜻은 무기마다 다르다),
 * 기여 = 터뜨린 방울 가운데 그 무기가 일으킨 팝의 몫(팝 기록의 by).
 * 손댐 = 터뜨린 방울 가운데 그 무기가 한 번이라도 옮기거나 느리게 하거나 맞힌(cause) 것의 몫. 공이 마무리한 팝도 센다.
 * 사건 = 화면에 내는 사건 수(판당).
 */
import { writeFileSync } from "node:fs";
import { CAMPAIGN } from "../src/data/index.ts";
import { profileForCoins } from "../src/progression/meta.ts";
import { botInput } from "../src/sim/bot.ts";
import { runCampaign, startWeapon } from "../src/sim/campaign.ts";
import type { Game } from "../src/core/types.ts";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? (process.argv[i + 1] as string) : fallback;
}

const chars = arg("chars", "shepherd,cue,olly,pale,frost,boomer,breeze,spark,sprout,yoyo,twinkle,prank,gulp,echo,stack,thump,string,wave,clap,sand").split(",");
const seeds = Number(arg("seeds", "24"));
const seedStart = Number(arg("seed-start", "11"));
const coins = Number(arg("coins", "2500"));
const hard = process.argv.includes("--hard");
const commotion = process.argv.includes("--commotion");

const out: Record<string, unknown>[] = [];
for (const c of chars) {
  const id = startWeapon(c);
  const sum = { won: 0, minutes: 0, popped: 0, own: 0, touched: 0, fires: 0, hits: 0, level: 0 };
  const events: Record<string, number> = {};
  for (let s = seedStart; s < seedStart + seeds; s++) {
    // 스테이지마다 새 판(Game)이 생긴다: 입력 함수로 판을 붙잡아 끝난 뒤의 기록을 읽는다
    const games = new Set<Game>();
    let marked = new Set<number>();
    let cur: Game | undefined;
    const r = runCampaign(s, c, CAMPAIGN, {
      ballMode: true,
      commotion,
      hard,
      meta: profileForCoins(coins, c),
      input: (g) => {
        games.add(g);
        if (g !== cur) {
          cur = g;
          marked = new Set();
        }
        for (const e of g.events) {
          events[e.type] = (events[e.type] ?? 0) + 1;
          if (e.type === "pop") sum.touched += e.ids.filter((x) => marked.has(x)).length;
        }
        for (const e of g.enemies) if (e.cause === id) marked.add(e.id);
        return botInput(g);
      },
    });
    sum.won += r.won ? 1 : 0;
    sum.popped += r.poppedEnemies;
    for (const g of games) {
      sum.minutes += g.time / 60;
      sum.own += g.stats.popsBy[id] ?? 0;
      const w = g.weapons.find((x) => x.def.id === id);
      sum.fires += w?.fires ?? 0;
      sum.hits += w?.hits ?? 0;
    }
    const last = [...games].at(-1)?.weapons.find((x) => x.def.id === id)?.level.lv;
    sum.level += last === "evo" ? 8 : (last ?? 0);
  }
  const row = {
    char: c,
    weapon: id,
    won: sum.won / seeds,
    share: sum.own / Math.max(1, sum.popped),
    ownPerRun: sum.own / seeds,
    touched: sum.touched / Math.max(1, sum.popped),
    firesPerMin: sum.fires / sum.minutes,
    hitsPerMin: sum.hits / sum.minutes,
    hitsPerFire: sum.hits / Math.max(1, sum.fires),
    lastLevel: sum.level / seeds,
    events: Object.fromEntries(Object.entries(events).map(([k, v]) => [k, +(v / seeds).toFixed(1)])),
  };
  out.push(row);
  console.log(
    `${c.padEnd(9)} ${id.padEnd(13)} 완주 ${(row.won * 100).toFixed(0)}% · 기여 ${(row.share * 100).toFixed(1)}% (${row.ownPerRun.toFixed(0)}마리/판) · 손댐 ${(row.touched * 100).toFixed(1)}% · 발동 ${row.firesPerMin.toFixed(1)}/분 · 대상 ${row.hitsPerMin.toFixed(1)}/분 · 마지막 Lv${row.lastLevel.toFixed(1)}`,
  );
}
const json = arg("json", "");
if (json) writeFileSync(json, JSON.stringify(out, null, 1));
