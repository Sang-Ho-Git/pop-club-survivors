/**
 * 극단 상황: 탭을 10분 숨겼다 돌아오기, 시계를 뒤로·앞으로 돌리기(오늘의·주간 도전), 저장이 막히거나 가득 찬 브라우저.
 *   npm run build:web && node tools/extreme-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 });
const K = "pop-club-survivors-save-v1";
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` · ${more}` : ""}`));

async function open({ time, storage = "ok" } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript(([k, s, storage]) => {
    if (storage === "blocked") {
      // 쿠키·저장을 막은 브라우저: localStorage를 꺼내기만 해도 던진다
      Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("막힘", "SecurityError"); } });
      return;
    }
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem(k, s);
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
      sessionStorage.setItem("seeded", "1");
    }
    if (storage === "full") Storage.prototype.setItem = function () { if (this === localStorage) throw new DOMException("가득", "QuotaExceededError"); };
  }, [K, save, storage]);
  const p = await context.newPage();
  if (time) await p.clock.install({ time });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`file://${html}`);
  await p.waitForSelector("#overlay button");
  return { p, errors };
}
const run = async (p, ms) => (p.__fake ? p.clock.runFor(ms) : p.waitForTimeout(ms));
const click = async (p, sel) => {
  await p.locator(sel).first().click();
  await run(p, 500);
};
const start = async (p) => {
  await click(p, "#overlay .btn.start");
  await click(p, "#overlay .char:not(.locked)");
  await run(p, 1500);
};
const peek = (p) => p.evaluate(() => window.__pop.peek());
const die = async (p) => {
  for (let i = 0; i < 15 && !(await p.locator(".result-head").count()); i++) {
    await p.evaluate(() => window.__pop.fall());
    await run(p, 1000);
  }
  await run(p, 800);
};

// ── 10분 숨겼다 돌아오기
{
  const { p, errors } = await open({ time: new Date("2027-03-10T12:00:00") });
  p.__fake = true;
  await start(p);
  const hide = (on) => p.evaluate((on) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => on }); document.dispatchEvent(new Event("visibilitychange")); }, on);
  const before = await peek(p);
  await hide(true);
  await p.clock.fastForward("10:00");
  await run(p, 500);
  await hide(false);
  await run(p, 500);
  const back = await peek(p);
  check(back.paused === true && back.time - before.time < 0.5, "10분 숨겼다 돌아오면 일시정지이고 판 시각이 그대로", `${before.time.toFixed(1)} → ${back.time.toFixed(1)}`);
  await p.keyboard.press("Escape");
  await run(p, 1000);
  const after = await peek(p);
  check(after.time > back.time && after.time - back.time < 1.5 && errors.length === 0, "이어 하면 밀린 만큼 건너뛰지 않고 흐른다", `${back.time.toFixed(1)} → ${after.time.toFixed(1)}${errors[0] ?? ""}`);
  await p.context().close();
}

// ── 시계를 뒤로·앞으로: 오늘의·주간 도전
{
  const { p, errors } = await open({ time: new Date("2027-03-10T12:00:00") });
  p.__fake = true;
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), K);
  const challenge = async (act) => {
    await click(p, `#overlay button[data-act="${act}"]`);
    await click(p, '#overlay button[data-act="daily-start"]');
    await run(p, 1500);
    await die(p);
    await click(p, '#overlay button[data-act="back"]');
  };
  const dates = [];
  for (const t of ["2027-03-10T12:00:00", "2027-03-01T12:00:00", "2027-04-20T12:00:00", "2027-03-10T13:00:00", "2026-12-01T12:00:00"]) {
    await p.clock.setSystemTime(new Date(t));
    // 제목을 다시 그린다 (날이 바뀐 것을 알아본다)
    await run(p, 1200);
    await challenge("daily");
    await challenge("weekly");
    const s = await read();
    dates.push(`${t.slice(5, 10)}:${s.daily.history.length}/${s.daily.days}/${s.weekly.history.length}`);
  }
  const s = await read();
  const unique = (list) => new Set(list.map((r) => r.date)).size === list.length;
  check(errors.length === 0 && unique(s.daily.history) && unique(s.weekly.history), "시계를 뒤로·앞으로 돌려도 도전 기록이 날짜마다 하나이고 오류가 없다", `${dates.join(" ")}${errors[0] ? ` ${errors[0]}` : ""}`);
  await p.context().close();
}

// ── 저장이 막힌 브라우저, 가득 찬 저장소
for (const [storage, label] of [["blocked", "저장이 막힌 브라우저"], ["full", "저장소가 가득"]]) {
  const { p, errors } = await open({ storage });
  await start(p);
  await run(p, 2000);
  await die(p);
  const ok = (await p.locator(".result-head").count()) === 1;
  const warned = await p.evaluate(() => /저장/.test(document.body.textContent));
  await p.locator('#overlay button[data-act="meta"]').first().click().catch(() => {});
  await run(p, 500);
  check(ok && errors.length === 0, `${label}: 켜지고 한 판을 끝낸다`, errors.slice(0, 2).join(" "));
  check(warned, `${label}: 저장이 안 된다고 알린다`);
  await p.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
