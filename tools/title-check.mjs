/**
 * 제목 화면: 창 크기 여섯(좁은 창 포함)과 글자 200%에서 넘치지 않는지, 키보드·패드로 모든 단추에 가는지,
 * '새 친구 N명'·도전의 마침 표시가 세이브 가져오기와 날짜 넘김 뒤 맞는지.
 *   npm run build:web && node tools/title-check.mjs [--shots 폴더]
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const full = JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8"));
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};
/** 단추가 가장 많은 제목: 모든 모드가 열리고 이어 할 판이 없는 세이브 */
const rich = (more) => ({ ...full, runs: 30, wins: 12, unlocked: ["olly", "fizzy", "cue"], characters: { olly: { runs: 9 } }, ...more });

async function open(save, { w = 1280, h = 720, lang = "ko", ui = "0", desktop = false, time } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await context.addInitScript(([s, ui, desktop]) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    if (ui !== "0") localStorage.setItem("pop-club-survivors-ui-scale", ui);
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
    if (desktop) window.popDesktop = { initialSave: null, saveWritten() {}, achieve() {}, quit() {}, backupBroken() {}, toggleFullscreen() {}, isFullscreen: () => false, onFocus() {}, onMinimize() {}, onFullscreen() {} };
  }, [JSON.stringify({ ...save, lang }), ui, desktop]);
  const p = await context.newPage();
  if (time) await p.clock.install({ time });
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}`);
  await p.waitForSelector("#overlay h1.logo");
  await p.waitForTimeout(500);
  return p;
}
const acts = (p) => p.evaluate(() => [...document.querySelectorAll("#overlay button:not(:disabled)")].filter((b) => b.getClientRects().length).map((b) => b.dataset.act ?? b.textContent.slice(0, 10)));
const focused = (p) => p.evaluate(() => document.activeElement?.dataset?.act ?? document.activeElement?.textContent.slice(0, 10) ?? "");

// ── 크기
for (const [w, h] of [[1280, 720], [1920, 1080], [2560, 1440], [3840, 1080], [1024, 768], [800, 900]]) {
  for (const lang of ["ko", "en"]) for (const ui of ["0", "2"]) {
    const p = await open(rich({}), { w, h, lang, ui, desktop: true });
    const m = await p.evaluate(() => {
      const o = document.getElementById("overlay");
      const els = [...o.querySelectorAll("button, h1, p")].filter((e) => e.getClientRects().length);
      const side = els.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((e) => e.textContent.slice(0, 14));
      const cut = [...o.querySelectorAll("button")].filter((b) => b.getClientRects().length && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== "visible").map((b) => b.textContent.slice(0, 14));
      const low = Math.max(...els.map((e) => e.getBoundingClientRect().bottom));
      return { side, cut, below: Math.round(low - innerHeight), scrolls: getComputedStyle(document.body).overflowY === "auto" && scrollY + low <= document.body.scrollHeight + 2 };
    });
    // 아래로 넘치면 내려서 닿아야 한다
    const reach = m.below <= 0 || m.scrolls;
    check(m.side.length === 0 && m.cut.length === 0 && reach, `${w}×${h} ${lang} 글자 ${ui === "0" ? "자동" : "200%"}`, m.side.length || m.cut.length || !reach ? JSON.stringify(m) : m.below > 0 ? `아래로 ${m.below}px 내려 본다` : "");
    if (shots) await p.screenshot({ path: `${shots}/${lang}-${w}x${h}-${ui}.png` });
    await p.context().close();
  }
}

// ── 초점: 키보드(Tab·방향키)와 패드(십자키)로 모든 단추에 간다
{
  const p = await open(rich({}), { desktop: true });
  const all = await acts(p);
  const first = await focused(p);
  check(first === "start", "처음 초점은 시작", first);
  const walk = async (step) => {
    const seen = new Set([await focused(p)]);
    for (let i = 0; i < 60; i++) {
      await step(i);
      seen.add(await focused(p));
    }
    return all.filter((a) => !seen.has(a));
  };
  let miss = await walk(() => p.keyboard.press("Tab"));
  check(miss.length === 0, "Tab으로 모든 단추", miss.join());
  const dirs = ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowDown"];
  await p.locator('#overlay button[data-act="start"]').focus();
  miss = await walk((i) => p.keyboard.press(dirs[i % dirs.length]));
  check(miss.length === 0, "방향키로 모든 단추", miss.join());
  await p.locator('#overlay button[data-act="start"]').focus();
  miss = await walk(async (i) => {
    const b = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 }[dirs[i % dirs.length]];
    await p.evaluate((b) => (window.__pad.buttons[b] = { pressed: true, value: 1 }), b);
    await p.waitForTimeout(50);
    await p.evaluate((b) => (window.__pad.buttons[b] = { pressed: false, value: 0 }), b);
    await p.waitForTimeout(50);
  });
  check(miss.length === 0, "패드 십자키로 모든 단추", miss.join());
  await p.context().close();
}

// ── 새 친구 배지·도전 표시
const badge = (p) => p.evaluate(() => document.querySelector("#overlay .new-tag.friends")?.textContent ?? "");
const marks = (p) => p.evaluate(() => ["daily", "weekly"].map((a) => { const m = document.querySelector(`#overlay button[data-act="${a}"] .today`); return m ? (m.classList.contains("done") ? "마침" : "안 함") : "-"; }).join("·"));
{
  const day = "2027-03-10";
  const done = { daily: { history: [{ date: day, reached: 5, won: false, stamps: 1 }], days: 1, best: {} }, weekly: { history: [], stamps: [1] } };
  const p = await open(rich(done), { time: new Date(`${day}T23:59:00`) });
  check(/^새 친구/.test(await badge(p)), "새 친구 배지", await badge(p));
  const before = await marks(p);
  check(before.startsWith("마침"), "오늘의 도전을 마친 날의 표시", before);
  await p.locator('#overlay button[data-act="settings"]').focus();
  await p.clock.fastForward("02:00");
  await p.clock.runFor(1000);
  const after = await marks(p);
  check(after.startsWith("안 함"), "날이 바뀌면 켜 둔 제목의 표시도 바뀐다", after);
  check((await focused(p)) === "settings", "다시 그려도 초점은 그 자리", await focused(p));

  // 세이브 가져오기: 다른 진행의 배지·표시로 바뀐다
  const ids = Object.keys(JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8")));
  const other = { ...rich({ characters: Object.fromEntries(ids.map((id) => [id, { runs: 1, wins: 0, bestStage: 3 }])) }), lang: "ko" };
  await p.locator('#overlay button[data-act="settings"]').click();
  await p.locator('#overlay button[data-act="saves"]').click();
  await p.locator("#overlay textarea").fill(JSON.stringify(other));
  await p.locator('#overlay button[data-act="read-save"]').click();
  await p.locator('#overlay button[data-act="replace-save"]').click();
  await p.clock.runFor(1000);
  for (let i = 0; i < 4 && !(await p.locator("#overlay h1.logo").count()); i++) {
    await p.keyboard.press("Escape");
    await p.clock.runFor(500);
  }
  check((await badge(p)) === "", "다 해 본 세이브를 가져오면 새 친구 배지가 없다", await badge(p));
  await p.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
