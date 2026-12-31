/**
 * 오늘의 도전·주간 도전이 날짜가 넘어가는 순간에도 어긋나지 않는지 (시간대 셋, 브라우저의 시계를 바꿔 가며).
 *   npm run build:web && node tools/daily-check.mjs
 * 보는 것: 자정·월요일을 넘긴 채 '도전 시작'을 누름, 판 도중에 날짜가 넘어감, 정비 상점에서 껐다가 다음 날 이어 함,
 * 다시 도전. 기록·도장·코인 덤은 판을 시작한 날(주)에 적혀야 하고, 같은 날짜는 어느 시간대에서나 같은 도전이어야 한다.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

// file://로 열면 새로고침 뒤에 옛 저장소 값이 보일 때가 있어 로컬 서버로 연다
const url = await serveGame();
const base = JSON.parse(readFileSync(new URL("saves/done.json", import.meta.url), "utf8"));
const save = JSON.stringify({ ...base, lang: "ko", weekly: { history: [], stamps: [0, 0, 0] }, daily: { history: [], days: 0, bonusDate: "" } });
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !more ? "" : ` · ${more}`}`);
};

const browser = await chromium.launch();
const rules = {};
for (const tz of ["UTC", "Asia/Seoul", "America/Los_Angeles"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR", timezoneId: tz });
  await ctx.addInitScript((text) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("pop-club-survivors-save-v1", text);
    }
    // 시계만 옮긴다 (타이머와 프레임은 그대로)
    const Real = Date;
    const off = () => Number(sessionStorage.getItem("clock") ?? 0);
    window.Date = class extends Real {
      constructor(...a) {
        if (a.length) super(...a);
        else super(Real.now() + off());
      }
      static now() {
        return Real.now() + off();
      }
    };
    window.__clock = (y, m, d, h, min, s) => sessionStorage.setItem("clock", String(new Real(y, m - 1, d, h, min, s).getTime() - Real.now()));
  }, save);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  const at = (...t) => p.evaluate((a) => window.__clock(...a), t);
  const wait = (ms) => p.waitForTimeout(ms);
  const click = async (sel) => {
    await p.locator(`#overlay ${sel}`).first().click();
    await wait(600);
  };
  const act = (a) => click(`[data-act="${a}"]`);
  const text = () => p.evaluate(() => document.querySelector("#overlay").textContent.replace(/\s+/g, " "));
  const data = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  const playing = () => p.evaluate(() => document.querySelector("#overlay").hidden && window.__pop.peek().screen !== "title");
  const title = async (...t) => {
    await p.goto(url);
    await wait(500);
    await at(...t);
    await p.reload();
    await wait(1200);
  };
  /** 첫 스테이지를 깨고 정비 상점까지 */
  const toShop = async () => {
    await p.evaluate(() => window.__pop.win());
    for (let i = 0; i < 60; i++) {
      await wait(500);
      const s = await p.evaluate(() => {
        if (document.querySelector('#overlay [data-act="next-stage"]')) return true;
        const o = document.querySelector("#overlay");
        if (!o.hidden) [...o.querySelectorAll("button")].find((b) => !b.disabled)?.click();
        return false;
      });
      if (s) return true;
    }
    return false;
  };
  /** 쓰러져 결과 창까지 */
  const fall = async () => {
    await p.evaluate(() => window.__pop.fall());
    await p.waitForSelector("#overlay .coins-count, #overlay .stat-row", { timeout: 30000 });
    await wait(1500);
  };
  const where = (label) => `${tz} ${label}`;

  // 1. 일요일 23:59: 그날(01-03)과 그 주(12-28)
  await title(2027, 1, 3, 23, 59, 30);
  await act("daily");
  const sunday = await text();
  check(sunday.includes("오늘의 도전 · 2027-01-03"), where("자정 전의 오늘의 도전은 01-03"), sunday.slice(0, 80));
  // 2. 창을 띄운 채 자정을 넘겨 시작을 누른다
  await at(2027, 1, 4, 0, 0, 30);
  await act("daily-start");
  const turned = await text();
  check(turned.includes("날짜가 바뀌었다") && turned.includes("2027-01-04") && !(await playing()), where("자정을 넘겨 누르면 시작하지 않고 새 조건을 보여 준다"), turned.slice(0, 120));
  rules[tz] = (await p.evaluate(() => [...document.querySelectorAll("#overlay h2, #overlay .daily-rules p")].map((e) => e.textContent))).join(" / ");
  await act("back");
  await at(2027, 1, 3, 23, 59, 30);
  await act("weekly");
  const week = await text();
  check(week.includes("주간 도전 · 2026-12-28"), where("일요일 밤의 주간 도전은 12-28 주"), week.slice(0, 80));
  await at(2027, 1, 4, 0, 0, 30);
  await act("daily-start");
  const newWeek = await text();
  check(newWeek.includes("새 주가 시작됐다") && newWeek.includes("2027-01-04") && !(await playing()), where("월요일이 되어 누르면 새 주를 보여 준다"), newWeek.slice(0, 120));
  await act("back");

  // 3. 판 도중에 날짜가 넘어간다
  await at(2027, 1, 4, 23, 59, 50);
  await act("daily");
  await act("daily-start");
  await wait(800);
  await at(2027, 1, 5, 0, 5, 0);
  check(await toShop(), where("날짜를 넘긴 판이 정비 상점까지 간다"));
  const resumed = await data();
  check(resumed.resume?.run?.daily?.date === "2027-01-04", where("이어 할 판에 시작한 날이 남는다"), resumed.resume?.run?.daily?.date);
  // 4. 껐다가 다음 날 켜서 이어 한다
  await at(2027, 1, 6, 10, 0, 0);
  await p.reload();
  await wait(1200);
  await act("continue");
  await click('[data-act="next-stage"]');
  await wait(800);
  await fall();
  const done = await text();
  const s1 = await data();
  const rec = s1.daily.history[0];
  check(done.includes("2027-01-04") && rec?.date === "2027-01-04" && rec.reached === 1, where("결과와 기록은 시작한 날(01-04)에 적힌다"), `${done.slice(0, 80)} ${JSON.stringify(rec)}`);
  check(s1.daily.bonusDate === "2027-01-04" && s1.daily.days === 1 && s1.coins > base.coins, where("코인 덤도 그날 몫으로 한 번"), JSON.stringify({ bonusDate: s1.daily.bonusDate, days: s1.daily.days }));
  await click("button >> text=다시 도전");
  const again = await text();
  check(again.includes("날짜가 바뀌었다") && again.includes("2027-01-06"), where("지난 날의 결과에서 '다시 도전'은 오늘의 조건을 보여 준다"), again.slice(0, 100));
  await act("back");

  // 5. 주간: 판 도중에 주가 바뀐다
  await at(2027, 1, 10, 23, 59, 50);
  await act("weekly");
  await act("daily-start");
  await wait(800);
  await at(2027, 1, 11, 0, 5, 0);
  await toShop();
  await click('[data-act="next-stage"]');
  await wait(800);
  await fall();
  const s2 = await data();
  check(s2.weekly.history[0]?.date === "2027-01-04" && s2.weekly.history[0]?.reached === 1, where("주간 기록은 시작한 주(01-04)에 적힌다"), JSON.stringify(s2.weekly));
  check(JSON.stringify(s2.weekly.stamps) === "[0,0,0]" && s2.daily.history.length === 1, where("도장과 오늘의 도전 기록은 그대로"), JSON.stringify(s2.weekly.stamps));
  check(errors.length === 0, where("콘솔 오류 없음"), errors.join(" | ").slice(0, 300));
  await ctx.close();
}
check(new Set(Object.values(rules)).size === 1, "같은 날짜의 도전은 시간대가 달라도 같다", JSON.stringify(rules));
await browser.close();
console.log(bad ? `문제 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
