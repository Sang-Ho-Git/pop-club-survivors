/**
 * 저장 사고 점검: 같은 게임을 두 창에 열었을 때, 저장 공간이 가득 찼을 때 게임이 멈추지 않고 기록을 잃지 않는가.
 * (데스크톱의 세이브 파일 쓰기 실패는 tests/save-accident.test.ts)
 *   npm run build:web && node tools/save-safety.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const KEY = "pop-club-survivors-save-v1";
const base = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), coins: 3000 });
const url = await serveGame();
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` ${more}`}`));
const errs = [];
const fresh = async () => {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([k, s]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, [KEY, base]);
  return ctx;
};
const open = async (ctx) => {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(500);
  return p;
};
const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const click = async (p, sel) => {
  await p.locator(sel).first().click();
  await p.waitForTimeout(300);
};
/** 판 하나를 바로 쓰러져 끝낸다 */
const playOnce = async (p) => {
  await click(p, '#overlay button[data-act="start"]');
  await click(p, "#overlay .char:not(.locked)");
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__pop.fall());
  await p.locator("#overlay .result-in").waitFor({ timeout: 30000 });
  await p.waitForTimeout(500);
};
const buy = async (p) => {
  await click(p, '#overlay button[data-act="meta"]');
  await click(p, "#overlay [data-node]:not(:disabled)");
};

// 두 창: 한 창에서 받은 업적의 날짜가 다른 창의 저장으로 덮이거나 바뀌지 않는다
{
  const ctx = await fresh();
  const a = await open(ctx);
  // 예전에 받은 것 하나를 옛 날짜로 둔다
  await a.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.achieved = ["WIN_RUN"];
    s.achievedOn = { WIN_RUN: "2020-01-01" };
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await a.reload();
  await a.waitForTimeout(500);
  // 다른 창이 업적을 받아 적는다 (옛 창 a는 그 전의 세이브를 들고 있다)
  const b = await open(ctx);
  await b.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.achieved = [...s.achieved, "CHAIN_6"];
    s.achievedOn = { ...s.achievedOn, CHAIN_6: "2027-01-02" };
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await a.waitForTimeout(300);
  await buy(a);
  const got = (await read(a)).achievedOn ?? {};
  check(got.WIN_RUN === "2020-01-01" && got.CHAIN_6 === "2027-01-02", "업적 받은 날이 두 창에서 그대로다", JSON.stringify(got));
  await ctx.close();
}

// 두 창: 옛 창이 새 창의 진행을 덮어쓰지 않는다
{
  const ctx = await fresh();
  const a = await open(ctx);
  const b = await open(ctx);
  const s0 = await read(a);
  await playOnce(b);
  const s1 = await read(a);
  check(s1.runs === s0.runs + 1, "새 창의 판이 적힌다", `${s0.runs}→${s1.runs}`);
  await buy(a);
  const s2 = await read(a);
  check(s2.runs === s1.runs && s2.coins < s1.coins && s2.coins > s1.coins - 500, "옛 창(제목)에서 강화를 사도 새 창의 판·코인이 남는다", `판 ${s1.runs}→${s2.runs} 코인 ${s1.coins}→${s2.coins}`);
  // 옛 창이 판 중일 때 새 창에서 산 것: 옛 창의 판이 끝나도 남는다
  await click(a, '#overlay button[data-act="back"]');
  await click(a, '#overlay button[data-act="back"]').catch(() => {});
  await a.reload();
  await a.waitForTimeout(500);
  await click(a, '#overlay button[data-act="start"]');
  await click(a, "#overlay .char:not(.locked)");
  await a.waitForTimeout(500);
  await b.reload();
  await b.waitForTimeout(500);
  await buy(b);
  const s3 = await read(b);
  await a.evaluate(() => window.__pop.fall());
  await a.locator("#overlay .result-in").waitFor({ timeout: 30000 });
  await a.waitForTimeout(500);
  const s4 = await read(a);
  const bought = (s) => JSON.stringify(s.meta);
  check(s4.runs === s3.runs + 1 && bought(s4) === bought(s3) && s4.coins >= s3.coins, "판 중이던 옛 창이 끝나도 새 창에서 산 강화가 남는다", `판 ${s3.runs}→${s4.runs} 코인 ${s3.coins}→${s4.coins}`);
  await ctx.close();
}

// 저장 공간이 가득: 게임이 멈추지 않고 알리며, 큰 '하던 자리'를 빼고라도 기록을 남긴다
for (const [name, limit] of [["하던 자리만 못 넣는 만큼", "live"], ["아무것도 못 씀", "none"]]) {
  const ctx = await fresh();
  const p = await open(ctx);
  const s0 = await read(p);
  await p.evaluate(([k, limit]) => {
    const real = Storage.prototype.setItem;
    const room = localStorage.getItem(k).length + 3000;
    Storage.prototype.setItem = function (key, v) {
      if (limit === "none" || (key.startsWith(k.replace(/-v1$/, "")) && v.length > room)) throw new DOMException("full", "QuotaExceededError");
      return real.call(this, key, v);
    };
  }, [KEY, limit]);
  await playOnce(p);
  const s1 = await read(p);
  const warned = (await p.locator(".save-failed").count()) === 1;
  if (limit === "live") check(s1.runs === s0.runs + 1, `${name}: 판 기록이 남는다`, `${s0.runs}→${s1.runs}`);
  else check(warned && s1.runs === s0.runs, `${name}: 저장 못 함을 알린다`, `알림 ${warned}`);
  await click(p, "#overlay .result-in button.btn").catch(() => {});
  check(errs.length === 0, `${name}: 화면 오류 없음`, errs.join(" "));
  await ctx.close();
}
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
