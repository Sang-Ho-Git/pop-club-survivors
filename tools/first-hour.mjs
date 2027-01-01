/**
 * 첫 한 시간 점검: 새 세이브로 제목 → 첫 판 → 결과 → 영구 강화 구매 → 둘째 판 → … 첫 완주까지 이어서 돈다.
 * 판 안(카드·상점·갈림길)은 봇이, 메뉴는 실제 단추를 눌러 넘긴다 (처음 켠 사람처럼 첫 안내·알림·연출이 모두 나온다).
 * 화면이 바뀔 때마다 캡처하고, 콘솔 오류·경고·페이지 오류와 멈춤(화면과 판 시각이 45초 그대로)을 적는다.
 *   npm run build:web && node tools/first-hour.mjs [--speed 2] [--runs 15] [--minutes 110] [--clumsy] [--a11y] [--recommend] [--out 폴더]
 * --recommend: 강화는 추천 칸("이것부터")만 따라 사고, 다음 판은 R(결과의 "바로 다시", 강화의 "○○로 시작")로 연다.
 *   판 사이에 누른 수(사는 것은 빼고)를 표에 적는다.
 * --clumsy: 서툰 사람 봇(늦고 빗나가며 아무거나 고른다). 보통 봇은 첫 판에 깨기도 해서 강화 → 다음 판의 길은 이쪽이 밟는다.
 * 결과: <out>/report.md (판마다 표), events.jsonl, shots/*.jpg. 완주하지 못하고 끝나거나 오류·멈춤이 있으면 종료 코드 1.
 */
import { createRequire } from "node:module";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const SPEED = Number(arg("speed", "2"));
const RECOMMEND = process.argv.includes("--recommend");
const MAX_RUNS = Number(arg("runs", "15"));
const LIMIT = Number(arg("minutes", "110")) * 60000;
const OUT = resolve(arg("out", "first-hour-out"));
mkdirSync(`${OUT}/shots`, { recursive: true });
writeFileSync(`${OUT}/events.jsonl`, "");

const url = await serveGame();
const browser = await chromium.launch();
// --a11y: 움직임 줄이기(운영체제), 효과 줄이기, 색약 보조, 화면 흔들림 끔, 글자·메뉴 150%를 다 켠 채로
const A11Y = process.argv.includes("--a11y");
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR", ...(A11Y ? { reducedMotion: "reduce" } : {}) });
if (A11Y)
  await ctx.addInitScript(() => {
    for (const [k, v] of [["effects", "on"], ["color-assist", "on"], ["shake", "off"], ["ui-scale", "1.5"]]) localStorage.setItem(`pop-club-survivors-${k}`, v);
  });
const p = await ctx.newPage();
const began = Date.now();
const mins = () => +((Date.now() - began) / 60000).toFixed(1);
const problems = [];
let run = 0;
let shots = 0;
const note = (kind, data) => appendFileSync(`${OUT}/events.jsonl`, `${JSON.stringify({ t: mins(), run, kind, ...data })}\n`);
const shot = async (name) => {
  const file = `shots/${String(++shots).padStart(4, "0")}-r${run}-${name.replace(/[^0-9A-Za-z가-힣_-]+/g, "_").slice(0, 40)}.jpg`;
  await p.screenshot({ path: `${OUT}/${file}`, type: "jpeg", quality: 60 }).catch(() => {});
  return file;
};
const problem = async (kind, message) => {
  const file = await shot(kind);
  problems.push({ t: mins(), run, kind, message, file });
  note(kind, { message, file });
  console.log(`✗ ${mins()}분 ${run}판 ${kind}: ${message.slice(0, 200)}`);
};
p.on("pageerror", (e) => void problem("화면오류", e.message));
p.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") void problem(m.type() === "error" ? "콘솔오류" : "콘솔경고", m.text());
});
await p.goto(`${url}#auto-rec-human-x${SPEED}${process.argv.includes("--clumsy") ? "-clumsy" : ""}`);
await p.waitForTimeout(1500);

const state = () =>
  p.evaluate(() => {
    const o = document.querySelector("#overlay");
    const k = window.__pop.peek();
    const panel = o.hidden ? "" : (o.firstElementChild?.className ?? "");
    return { screen: k.screen, time: Math.round(k.time ?? 0), paused: k.paused, panel, title: o.hidden ? "" : (o.querySelector("h1, h2")?.textContent.trim() ?? ""), text: o.hidden ? "" : o.innerText.replace(/\s+/g, " ").slice(0, 400), stage: document.querySelector("#hud .stage-tag")?.textContent ?? "" };
  });
const save = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1") ?? "null"));
const press = async (sel) => {
  const ok = await p.evaluate((s) => {
    const b = document.querySelector(s);
    b?.click();
    return !!b;
  }, sel);
  if (ok) await p.waitForTimeout(700);
  return ok;
};

/** 판마다 한 줄 */
const rows = [];
let row = null;
let last = "";
let since = Date.now();
let lastKey = "";
const startRow = () => {
  run++;
  row = { run, at: mins(), stage: 0, result: "", minutes: 0, coins: 0, bought: 0, unlocked: [] };
};
const report = () => {
  const lines = [`# 첫 한 시간 점검 (x${SPEED}${process.argv.includes("--clumsy") ? ", 서툰 사람" : ""}${process.argv.includes("--a11y") ? ", 접근성 설정 다 켬" : ""})`, "", `걸린 시간 ${mins()}분 · 판 ${rows.length} · 문제 ${problems.length}건`, "", "| 판 | 시작(분) | 판 길이(분) | 닿은 스테이지 | 결과 | 마지막 한 대 | 공격/전체 피해 | 끝난 뒤 코인 | 산 강화 | 새로 열린 친구 | 판 사이 누름 |", "|---|---|---|---|---|---|---|---|---|---|---|", ...rows.map((r) => `| ${r.run} | ${r.at} | ${r.minutes} | ${r.stage} | ${r.result} | ${r.death ?? "?"} | ${r.attack ?? "?"} | ${r.coins} | ${r.items?.join(", ") || r.bought} | ${r.unlocked.join(", ") || "-"} | ${r.taps === undefined ? "-" : `${r.taps}${r.direct === false ? " (바로 못 감)" : ""}`} |`), "", "## 문제", "", ...(problems.length ? problems.map((x) => `- ${x.t}분 ${x.run}판 ${x.kind}: ${x.message.slice(0, 300)} (${x.file})`) : ["없음"])];
  writeFileSync(`${OUT}/report.md`, `${lines.join("\n")}\n`);
};

let won = false;
/** 처음부터 열려 있는 친구는 '새로 열림'이 아니다 */
let known = ["olly", "fizzy"];
while (Date.now() - began < LIMIT && !won && rows.length < MAX_RUNS) {
  await p.waitForTimeout(1000);
  const s = await state();
  const key = `${s.screen}|${s.panel}|${s.title}|${s.stage}`;
  if (key !== lastKey) {
    lastKey = key;
    const file = await shot(`${s.screen}-${s.title || s.stage}`);
    note("화면", { screen: s.screen, title: s.title, stage: s.stage, text: s.text, file });
  }
  const n = Number(/STAGE (\d+)/.exec(s.stage)?.[1] ?? 0);
  if (row && n > row.stage) row.stage = n;
  // 멈춤: 화면·글·판 시각이 45초 그대로
  const now = `${key}|${s.text}|${s.time}`;
  if (now !== last) {
    last = now;
    since = Date.now();
  } else if (Date.now() - since > 45000) {
    await problem("멈춤", `${s.screen} ${s.title} ${s.stage} 시각 ${s.time}: ${s.text.slice(0, 150)}`);
    await p.evaluate(() => (document.querySelector('#overlay button[data-act="resume"]') ?? document.querySelector("#overlay button:not(:disabled)"))?.click());
    since = Date.now();
    if (problems.filter((x) => x.kind === "멈춤").length > 5) break;
  }

  if (s.screen === "title") {
    if (!row) startRow();
    await press('#overlay button[data-act="start"]');
  } else if (s.screen === "select") {
    if (!(await press('#overlay button[data-act="discard"]'))) await press("#overlay .char:not(.locked)");
  } else if (s.screen === "play" && s.paused && s.panel) await press('#overlay button[data-act="resume"]');
  else if (s.screen === "result") {
    if (!s.panel) {
      // 완주 장면: 다 보고 넘긴다
      await p.waitForTimeout(1500);
      await shot("ending");
      await p.waitForTimeout(3500);
      // 장면은 몇 초 뒤 저절로 끝난다: 아직일 때만 누른다 (결과 창의 단추를 누르지 않게)
      if (!(await state()).panel) await p.keyboard.press("Enter");
      await p.waitForTimeout(1500);
    }
    await p.waitForTimeout(2500);
    const end = await state();
    const data = await save();
    await shot("result");
    row ??= (startRow(), row);
    row.minutes = +(mins() - row.at).toFixed(1);
    won = data.wins > 0;
    const log = await p.evaluate(() => window.__pop.log.filter((l) => l.startsWith("사망")).at(-1) ?? "");
    const why = log.split(" · ")[1] ?? "?";
    row.death = won ? "-" : why.replace("attack:", "공격 ").replace("contact:boss", "접촉 대장").replace("contact:elite", "접촉 엘리트").replace("contact:normal", "접촉 방울");
    row.attack = won ? "-" : (/공격피해 (\d+\/\d+)/.exec(log)?.[1] ?? "?");
    row.items = [];
    row.result = won ? "완주" : /GAME OVER/.test(end.text) ? "쓰러짐" : end.title;
    row.unlocked = data.unlocked.filter((x) => !known.includes(x));
    known = data.unlocked;
    note("결과", { text: end.text, runs: data.runs, wins: data.wins, coins: data.coins });
    // 영구 강화를 살 수 있는 만큼 산다
    if (!won && (await press('#overlay button[data-act="meta"]'))) {
      await shot("meta");
      row.taps = 1;
      const metaBefore = (await save()).meta ?? {};
      for (let i = 0; i < 40; i++) {
        const before = (await save()).coins;
        if (!(await press(RECOMMEND ? "#overlay .node.pick.buy" : "#overlay [data-node].buy"))) break;
        if ((await save()).coins >= before) break;
        row.bought++;
      }
      await shot("meta-after");
      // 산 강화: 친구별로 단계가 오른 것
      for (const [who, tree] of Object.entries((await save()).meta ?? {}))
        for (const [id, lv] of Object.entries(tree)) {
          const up = lv - (metaBefore[who]?.[id] ?? 0);
          if (up > 0) row.items.push(`${who}.${id}+${up}`);
        }
      if (!RECOMMEND) await press('#overlay button[data-act="back"]');
    }
    row.coins = (await save()).coins;
    rows.push(row);
    console.log(`${mins()}분 ${row.run}판: STAGE ${row.stage} ${row.result} · 코인 ${row.coins} · 강화 ${row.bought}`);
    report();
    row = null;
    if (!won) {
      startRow();
      // 결과 창이면 바로 다시, 제목으로 돌아왔으면 위에서 시작을 누른다
      if (RECOMMEND) {
        // 사람처럼 R: 결과에 있으면 바로 다시, 강화 화면이면 '○○로 시작'
        await p.keyboard.press("KeyR");
        const prev = rows.at(-1);
        prev.taps = (prev.taps ?? 0) + 1;
        await p.waitForTimeout(700);
        prev.direct = (await state()).screen === "play";
      } else {
        await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((b) => /바로 다시/.test(b.textContent))?.click());
        await p.waitForTimeout(700);
      }
    }
  }
}
if (!won) await problem("미완주", `${rows.length}판·${mins()}분에서 끝냄(한도 ${MAX_RUNS}판·${LIMIT / 60000}분), 완주하지 못함`);
report();
await browser.close();
process.exit(problems.length ? 1 : 0);
