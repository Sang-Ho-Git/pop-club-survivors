/**
 * 세이브를 글로 내보내 다른 곳에 가져왔을 때: 기록·해금·언어·이어 할 판이 같은지, 읽을 수 없는 글에는 안내가 나오고 지금 세이브가 그대로인지.
 *   npm run build:web && node tools/save-move-check.mjs [--desktop]
 * --desktop: (리눅스만) 데스크톱 앱에도 가져와 save.json까지 본다 (cd desktop && node copy-game.cjs 뒤, 화면이 없으면 xvfb-run -a로).
 * 소리·키·화면 설정은 세이브에 넣지 않는 기기별 설정이라 옮겨 가지 않는 것이 맞다 (그것도 본다).
 */
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serveGame } from "./to-final.mjs";
const require = createRequire(import.meta.url);
const { chromium, _electron } = require("playwright");

const KEY = "pop-club-survivors-save-v1";
const root = fileURLToPath(new URL("..", import.meta.url));
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !more ? "" : ` · ${more}`}`);
};
const url = await serveGame();
const browser = await chromium.launch();
const errors = [];

/** 빈 브라우저 (seed가 있으면 그 세이브로 시작) */
async function open(seed = null, settings = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript(
    ([key, text, extra]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      if (text) localStorage.setItem(key, text);
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    },
    [KEY, seed, settings],
  );
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  return p;
}
const click = async (p, act) => {
  await p.locator(`#overlay [data-act="${act}"]`).first().click();
  await p.waitForTimeout(500);
};
const toSaves = async (p) => {
  await click(p, "settings");
  await click(p, "saves");
};
const read = async (p, text) => {
  await p.locator("#overlay textarea").fill(text);
  await click(p, "read-save");
  return (await p.locator("#overlay").innerText()).replace(/\s+/g, " ");
};
const data = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
const same = (a, b) => {
  const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v);
  const diff = [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].filter((k) => JSON.stringify(sort(a?.[k])) !== JSON.stringify(sort(b?.[k])));
  return diff;
};

// 옮길 세이브: 완주한 기록에 언어는 영어, 정비 상점에 두고 온 판까지
const base = { ...JSON.parse(readFileSync(join(root, "tools/saves/done.json"), "utf8")), lang: "ko" };
// 업적 받은 날도 옮겨 간다
base.achievedOn = Object.fromEntries(base.achieved.map((id) => [id, "2027-01-02"]));
const a = await open(JSON.stringify(base), { "pop-club-survivors-mute": "1" });
await click(a, "start");
await a.locator('#overlay [data-char="olly"]').click();
await a.waitForTimeout(800);
await a.evaluate(() => window.__pop.win());
for (let i = 0; i < 60 && !(await a.locator('#overlay [data-act="next-stage"]').count()); i++) {
  await a.waitForTimeout(500);
  await a.evaluate(() => {
    const o = document.querySelector("#overlay");
    if (!o.hidden && !o.querySelector('[data-act="next-stage"]')) [...o.querySelectorAll("button")].find((b) => !b.disabled)?.click();
  });
}
await a.reload();
await a.waitForSelector("#overlay button");
await click(a, "settings");
await click(a, "lang");
await click(a, "saves");
const text = await a.locator("#overlay textarea").inputValue();
const origin = await data(a);
check(!!origin.resume && origin.lang === "en" && JSON.parse(text).runs === origin.runs, "내보낸 글에 기록·언어·이어 할 판이 들어 있다");

// 다른 브라우저
const b = await open();
await toSaves(b);
const shown = await read(b, text);
check(/1,284/.test(shown), "가져올 것을 지금 것과 견주어 보인다", shown.slice(0, 200));
await click(b, "replace-save");
await b.reload();
await b.waitForSelector("#overlay button");
const moved = await data(b);
check(same(origin, moved).length === 0, "가져온 세이브가 같다 (기록·해금·언어·이어 할 판)", same(origin, moved).join(", "));
const title = (await b.locator("#overlay").innerText()).replace(/\s+/g, " ");
check(/Continue/.test(title) && /New run/.test(title), "영어 제목 화면에 이어 하기가 있다", title.slice(0, 120));
check(Object.keys(moved.achievedOn ?? {}).length >= base.achieved.length, "업적 받은 날이 함께 온다", `${Object.keys(moved.achievedOn ?? {}).length}/${base.achieved.length}`);
await click(b, "dex");
check((await b.locator("#overlay .new-tag").count()) === 0, "가져온 것에는 도감의 '새로' 딱지가 붙지 않는다", `${await b.locator("#overlay .new-tag").count()}개`);
await click(b, "back");
check((await b.evaluate(() => localStorage.getItem("pop-club-survivors-mute"))) === null, "소리 설정은 옮겨 가지 않는다 (기기별)");
await click(b, "continue");
check((await b.locator('#overlay [data-act="next-stage"]').count()) === 1, "옮긴 판을 정비 상점에서 이어 한다");

// 읽을 수 없는 글·옛 판본·빈 글
const c = await open(text);
await toSaves(c);
const before = JSON.stringify(await data(c));
const cases = [
  ["빈 글", "   ", /비어 있다|empty/i, false],
  ["아무 글", "안녕하세요", /can't|cannot|couldn't|읽을 수 없/i, false],
  ["중간에서 잘린 글", text.slice(0, Math.floor(text.length / 2)), /can't|cannot|couldn't|읽을 수 없/i, false],
  ["빈 객체", "{}", /can't|cannot|couldn't|읽을 수 없/i, false],
  ["배열", "[1,2]", /can't|cannot|couldn't|읽을 수 없/i, false],
  ["더 새 판본", JSON.stringify({ ...origin, version: 99 }), /newer|더 새 버전/i, false],
  ["옛 판본(1)", JSON.stringify({ version: 1, coins: 500, runs: 7, wins: 1, meta: { strength: 3 } }), /./, true],
  ["앞에 BOM이 붙은 글", `\uFEFF${text}`, /./, true],
];
for (const [name, input, want, ok] of cases) {
  const got = await read(c, input);
  const offered = (await c.locator('#overlay [data-act="replace-save"]').count()) === 1;
  const notice = await c.evaluate(() => document.querySelector("#overlay .notice")?.textContent ?? "");
  check(offered === ok && (ok || want.test(notice)) && JSON.stringify(await data(c)) === before, `${name}: ${ok ? "가져올 것으로 보인다" : "안내가 나오고 지금 세이브는 그대로"}`, `${offered} ${notice} ${got.slice(0, 120)}`);
  if (offered) {
    await click(c, "keep-save");
  }
}
// 업적 받은 날이 이상한 세이브: 가져와도 도감의 업적이 열리고, 날짜가 아닌 것은 버린다
for (const [name, on] of [
  ["깨진 날짜", { WIN_RUN: "어제", WIN_HARD: 5, CHAIN_6: null, CHAIN_12: "2027-13-99", LEVEL_40: "<img src=x onerror=alert(1)>" }],
  ["없는 업적 id", { NOT_AN_ACHIEVEMENT: "2027-01-02", constructor: "2027-01-02", toString: "2027-01-02" }],
  ["아주 큰 객체", Object.fromEntries(Array.from({ length: 20000 }, (_, i) => [`X_${i}`, "2027-01-02"]))],
  ["객체가 아님", "2027-01-02"],
  ["배열", ["2027-01-02"]],
]) {
  const d = await open(JSON.stringify({ ...base, lang: "ko", achievedOn: on }));
  await click(d, "dex");
  await d.locator('#overlay [data-dex-tab="achievements"]').click();
  await d.waitForTimeout(400);
  const shownText = await d.locator("#overlay").innerText();
  await click(d, "back");
  await click(d, "settings");
  await click(d, "saves");
  const out = JSON.parse(await d.locator("#overlay textarea").inputValue());
  const kept = Object.values(out.achievedOn ?? {});
  check(!/NaN|undefined|\[object|<img/.test(shownText) && kept.every((v) => /^\d{4}-\d\d-\d\d$/.test(v)), `업적 받은 날 · ${name}: 화면이 멀쩡하고 날짜 꼴만 남는다`, `${shownText.slice(0, 80)} ${JSON.stringify(out.achievedOn)?.slice(0, 120)}`);
  await d.context().close();
}
check(errors.length === 0, "콘솔 오류 없음", errors.join(" | ").slice(0, 300));

// 리눅스에서만: 다른 운영체제는 XDG_CONFIG_HOME으로 세이브 자리를 돌릴 수 없어 진짜 세이브를 덮게 된다
if (process.argv.includes("--desktop") && process.platform === "linux") {
  const exe = createRequire(join(root, "desktop/package.json"))("electron");
  const config = mkdtempSync(join(tmpdir(), "pop-save-move-"));
  const env = { ...process.env, XDG_CONFIG_HOME: config };
  const launch = async () => {
    const app = await _electron.launch({ executablePath: exe, args: [join(root, "desktop"), "--no-sandbox", "--lang=ko"], env });
    const p = await app.firstWindow();
    await p.waitForSelector("#overlay button");
    await p.waitForTimeout(800);
    return { app, p };
  };
  let { app, p } = await launch();
  await toSaves(p);
  await read(p, text);
  await click(p, "replace-save");
  await p.waitForTimeout(800);
  await app.close();
  const file = join(config, "PopClubSurvivors", "save.json");
  const disk = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  check(same(origin, disk).length === 0, "데스크톱: save.json이 같다", same(origin, disk).join(", "));
  ({ app, p } = await launch());
  check(same(origin, await data(p)).length === 0 && (await p.locator('#overlay [data-act="continue"]').count()) === 1, "데스크톱: 다시 켜도 같고 이어 하기가 있다", same(origin, await data(p)).join(", "));
  await app.close();
  rmSync(config, { recursive: true, force: true });
}
await browser.close();
console.log(bad ? `문제 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
