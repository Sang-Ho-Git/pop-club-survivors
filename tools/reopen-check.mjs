/**
 * 쓰러진 직후·깬 직후의 여러 순간에 닫았다 다시 열어도 코인·판 수·해금이 두 번 들어가거나 빠지지 않는지 (실제 브라우저, 20가지).
 *   npm run build:web && node tools/reopen-check.mjs
 * 두 세이브: 새 세이브(첫 판 선물), 넘긴 스테이지 합이 11인 세이브(1스테이지를 넘기고 쓰러지면 새 친구).
 * 닫지 않은 판을 먼저 돌려 그 결과와 견준다.
 */
import { createRequire } from "node:module";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const KEY = "pop-club-survivors-save-v1";
const url = await serveGame();
const browser = await chromium.launch();
let bad = 0;
const SAVES = {
  "첫 판": null,
  "새 친구": { version: 2, coins: 10, meta: {}, runs: 3, wins: 0, unlocked: ["olly"], totals: { reached: 11 }, bestStage: 3, lang: "ko" },
};
/** 끊는 때: [이름, 어디서, 그 뒤 몇 ms] */
const CUTS = [
  ["깬 직후", "win", 0],
  ["클리어 연출", "win", 500],
  ["정비 상점", "shop", 200],
  ["쓰러진 직후", "fall", 0],
  ["쓰러지는 연출 초반", "fall", 250],
  ["쓰러지는 연출 끝", "fall", 650],
  ["결과 창이 뜬 순간", "result", 0],
  ["카드 뒤집히는 중", "result", 350],
  ["코인을 세는 중", "result", 800],
  ["결과 창을 다 본 뒤", "result", 2500],
];

async function one(kind, cut, clear = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript(
    ([k, s]) => {
      if (!sessionStorage.getItem("put")) {
        sessionStorage.setItem("put", "1");
        if (s) localStorage.setItem(k, s);
      }
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
    },
    [KEY, SAVES[kind] ? JSON.stringify(SAVES[kind]) : null],
  );
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  const data = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
  const where = () =>
    p.evaluate(() => {
      const o = document.querySelector("#overlay");
      const screen = window.__pop.peek().screen;
      if (screen === "result" && !o.hidden) return "result";
      if (o.hidden) return "play";
      if (o.querySelector('[data-act="next-stage"]')) return "shop";
      if (screen === "title") return o.querySelector('[data-act="continue"]') ? "resume" : "title";
      return "other";
    });
  let done = false;
  const reload = async () => {
    done = true;
    await p.reload();
    await p.waitForSelector("#overlay button");
    await p.waitForTimeout(500);
  };
  const click = (sel) => p.evaluate((s) => document.querySelector(s)?.click(), sel);
  await click('#overlay [data-act="start"]');
  await p.waitForTimeout(400);
  await click('#overlay [data-char="olly"]');
  await p.waitForTimeout(1200);
  // 새 친구 판은 1스테이지를 넘기고, 첫 판은 거기서 끊을 때만 넘긴다
  let cleared = kind === "첫 판" && !clear && cut?.[1] !== "win" && cut?.[1] !== "shop";
  let ended = "";
  for (let i = 0; i < 120 && !ended; i++) {
    const w = await where();
    if (w === "result") {
      if (cut?.[1] === "result" && !done) {
        await p.waitForTimeout(cut[2]);
        await reload();
        continue;
      }
      ended = "결과";
    } else if (w === "play") {
      if (!cleared) {
        cleared = true;
        await p.evaluate(() => window.__pop.win());
        // win()은 목표만 채운다: 다음 프레임에 정말 깬 것이 된 뒤에 닫는다 (바쁜 컴퓨터에서는 깨기 전에 닫혀 그 스테이지를 세지 않은 것이 맞았다)
        await p.waitForFunction(() => window.__pop.peek().phase === "cleared" || !document.querySelector("#overlay").hidden, null, { timeout: 20000, polling: 16 });
        if (cut?.[1] === "win" && !done) {
          await p.waitForTimeout(cut[2]);
          await reload();
        }
      } else if (await p.evaluate(() => (window.__pop.peek().time ?? 0) > 1)) {
        await p.evaluate(() => window.__pop.fall());
        if (cut?.[1] === "fall" && !done) {
          await p.waitForTimeout(cut[2]);
          await reload();
        } else await p.waitForSelector("#overlay .stat-row", { timeout: 20000 }).catch(() => {});
      }
    } else if (w === "shop") {
      if (cut?.[1] === "shop" && !done) {
        await p.waitForTimeout(cut[2]);
        await reload();
      } else await click('#overlay [data-act="next-stage"]');
    } else if (w === "resume") await click('#overlay [data-act="continue"]');
    else if (w === "title") ended = done ? "제목" : (await click('#overlay [data-act="start"]'), "");
    else await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((b) => !b.disabled)?.click());
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1500);
  const end = await data();
  await reload();
  const again = await data();
  await ctx.close();
  if (process.env.TRACE) console.log(kind, cut?.[0], ended || "못 감");
  return { ended, reached: done, end, again, errors };
}

const sum = (s) => ({ coins: s.coins, runs: s.runs, unlocked: [...s.unlocked].sort().join(","), reached: s.totals.reached, resume: !!s.resume });
const jobs = Object.keys(SAVES).flatMap((kind) => CUTS.map((cut) => [kind, cut]));
const whole = {};
// 닫지 않은 판: '첫 판'은 1스테이지를 넘긴 것과 넘기지 않은 것이 따로 있다
for (const kind of Object.keys(SAVES)) {
  whole[kind] = sum((await one(kind, null)).end);
  whole[`${kind} 넘김`] = kind === "첫 판" ? sum((await one(kind, null, true)).end) : whole[kind];
}
console.log(`${new Date().toISOString().slice(11, 19)} 닫지 않은 판: ${JSON.stringify(whole)}`);
const results = [];
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const [kind, cut] = j;
      const r = await one(kind, cut);
      const want = whole[cut[1] === "win" || cut[1] === "shop" ? `${kind} 넘김` : kind];
      const got = sum(r.end);
      const after = sum(r.again);
      const problems = [
        ...(r.ended ? [] : ["끝까지 못 감"]),
        ...(got.runs === want.runs ? [] : [`판 수 ${got.runs} (닫지 않으면 ${want.runs})`]),
        // 남은 골드는 판마다 조금 달라 몇 코인의 차이는 둔다. 두 번 들어가면 수십 코인이 어긋난다
        ...(Math.abs(got.coins - want.coins) <= 4 ? [] : [`코인 ${got.coins} (닫지 않으면 ${want.coins})`]),
        ...(got.unlocked === want.unlocked ? [] : [`해금 ${got.unlocked} (${want.unlocked})`]),
        ...(got.reached === want.reached ? [] : [`넘긴 스테이지 합 ${got.reached} (${want.reached})`]),
        ...(got.resume ? ["이어 할 판이 남음"] : []),
        ...(JSON.stringify(got) === JSON.stringify(after) ? [] : [`다시 열니 바뀜 ${JSON.stringify(after)}`]),
        ...r.errors,
      ];
      console.log(`  · ${kind} ${cut[0]} 끝 (${problems.length})`);
      results.push({ name: `${kind} · ${cut[0]}`, order: `${Object.keys(SAVES).indexOf(kind)}${CUTS.indexOf(cut)}`, got, problems });
    }
  }),
);
for (const r of results.sort((a, b) => a.order.localeCompare(b.order))) {
  if (r.problems.length) bad++;
  console.log(`${r.problems.length ? "✗" : "✓"} ${r.name} 코인 ${r.got.coins} · 판 ${r.got.runs} · ${r.got.unlocked}${r.problems.length ? ` · ${r.problems.join(" / ")}` : ""}`);
}
await browser.close();
console.log(bad ? `문제 ${bad}건 / ${results.length}` : `모두 통과 (${results.length}가지)`);
process.exit(bad ? 1 : 0);
