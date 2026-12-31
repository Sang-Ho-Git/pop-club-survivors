/**
 * 마지막 준비와 코인 정산: 준비 3가지 × 이김/쓰러짐 × 다시 읽는 때를 끝까지 돌려,
 * 코인이 한 번만 들어오고(화면 값과 같게), 왕관 코인은 이긴 판에만, 판 수는 1만 늘고, 이어 할 판이 남지 않는지 본다.
 *   npm run build:web && node tools/crown-check.mjs [--workers 3]
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame, toPrep } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const at = process.argv.indexOf("--workers");
const WORKERS = at >= 0 ? Number(process.argv[at + 1]) : 3;
const KEY = "pop-club-survivors-save-v1";
const rules = JSON.parse(JSON.stringify({ crown: Number(/crown: \{[^}]*coins: (\d+)/.exec(readFileSync(new URL("../src/core/rules.ts", import.meta.url), "utf8"))[1]) }));
const base = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), wins: 3 };
const url = await serveGame();
const browser = await chromium.launch();
let bad = 0;

async function one(prep, win, cut) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript((s) => {
    if (!sessionStorage.getItem("put")) localStorage.setItem("pop-club-survivors-save-v1", s);
    sessionStorage.setItem("put", "1");
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify(base));
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const start = await read();
  const done = new Set();
  /** 지금 어디인지 */
  const where = () =>
    p.evaluate(() => {
      const o = document.querySelector("#overlay");
      const screen = window.__pop.peek().screen;
      if (screen === "result") return o.hidden ? "ending" : "result";
      if (o.hidden) return document.querySelector("#hud .stage-tag")?.textContent.includes("STAGE 15") ? "boss" : "stage";
      if (o.querySelector("[data-prep]")) return "prep";
      if (o.querySelector(".panel.shop .later")) return "shop";
      if (o.querySelector('button[data-act="continue"]')) return "title";
      return "other";
    });
  const reload = async () => {
    await p.reload();
    await p.waitForTimeout(600);
  };
  const click = (sel) => p.evaluate((s) => document.querySelector(s)?.click(), sel);
  let text = "";
  /** 결과 창 없이 제목으로 왔다: 정산이 끝난 뒤에 닫은 판 (끊지 않은 판의 코인과 견준다) */
  let settled = false;
  try {
    await toPrep(p);
    for (let i = 0; i < 150; i++) {
      const w = await where();
      if (w === cut && !done.has(w)) {
        done.add(w);
        await p.waitForTimeout(w === "boss" ? 1500 : 200);
        await reload();
        continue;
      }
      if (w === "result") break;
      if (done.size && (cut === "ending" || cut === "fallen") && (await p.locator('#overlay button[data-act="start"]').count()) && !(await p.locator('#overlay button[data-act="continue"]').count())) {
        settled = true;
        break;
      }
      if (w === "prep") {
        await p.waitForTimeout(500);
        await click(`#overlay [data-prep="${prep}"]`);
      } else if (w === "shop") await click('#overlay button[data-act="next-stage"]');
      else if (w === "title") await click('#overlay button[data-act="continue"]');
      else if (w === "ending") {
        await p.waitForTimeout(800);
        await p.keyboard.press("Enter");
      } else if (w === "boss") {
        await p.waitForTimeout(500);
        await p.evaluate((ok) => (ok ? window.__pop.win() : window.__pop.fall()), win);
        // 쓰러진 바로 뒤에 닫는다: 결과 정산이 한 번만 되는지
        if (cut === "fallen" && !win && !done.has("fallen")) {
          done.add("fallen");
          await p.waitForTimeout(150);
          await reload();
        }
      } else if (w === "stage") {
        // 다시 읽어 14스테이지로 돌아온 경우
        await p.evaluate(() => window.__pop.win());
      } else await p.evaluate(() => (document.querySelector('#overlay button[data-act="resume"]') ?? document.querySelector("#overlay button:not(:disabled)"))?.click());
      await p.waitForTimeout(400);
    }
    await p.waitForTimeout(1500);
    text = await p.locator("#overlay").innerText();
  } catch (e) {
    errs.push(String(e.message).slice(0, 200));
  }
  const end = await read();
  await reload();
  const again = await read();
  const num = (s) => Number(s.replace(/,/g, ""));
  const lines = [...text.matchAll(/(?:친구 미션(?: \d+개)? 완료|첫걸음 완료):[^\n]*\+([\d,]+) 코인/g)].reduce((a, m) => a + num(m[1]), 0);
  const main = /코인 \+([\d,]+)/.exec(text);
  const shown = main ? num(main[1]) + lines : -1;
  const got = end.coins - start.coins;
  const crownShown = text.includes(`왕관 내기 +${rules.crown}`);
  const problems = [
    ...(cut !== "none" && !done.has(cut) ? ["끊는 때에 못 감"] : []),
    ...(end.runs === start.runs + 1 ? [] : [`판 수 ${start.runs}→${end.runs}`]),
    ...(end.wins === start.wins + (win ? 1 : 0) ? [] : [`완주 ${start.wins}→${end.wins}`]),
    ...(end.resume === undefined && end.live === undefined ? [] : ["이어 할 판이 남음"]),
    ...(again.coins === end.coins && again.runs === end.runs ? [] : [`다시 읽으니 코인 ${end.coins}→${again.coins}`]),
    ...(settled || shown === got ? [] : [`화면 +${shown}, 세이브 +${got}`]),
    ...(settled || crownShown === (win && prep === "crown") ? [] : [`왕관 줄 ${crownShown}`]),
    ...(settled && got !== whole.get(`${prep} ${win}`) ? [`끊지 않은 판은 +${whole.get(`${prep} ${win}`)}`] : []),
    ...errs,
  ];
  if (problems.length) bad++;
  console.log(`${problems.length ? "✗" : "✓"} ${prep} ${win ? "이김" : "쓰러짐"} 끊는 때=${cut} 코인 +${got}${problems.length ? `: ${problems.join(" / ")}` : ""}`);
  await ctx.close();
  if (cut === "none") whole.set(`${prep} ${win}`, got);
}

/** 끊지 않은 판의 코인 */
const whole = new Map();
const jobs = [];
for (const prep of ["lunch", "bombs", "crown"])
  for (const win of [true, false])
    for (const cut of ["prep", "shop", "boss", win ? "ending" : "fallen"]) jobs.push([prep, win, cut]);
// 견줄 끊지 않은 판을 먼저 모두 돈다
for (const prep of ["lunch", "bombs", "crown"]) for (const win of [true, false]) await one(prep, win, "none");
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) await one(...j);
  }),
);
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
