/**
 * 되돌릴 수 없는 것을 묻는 창의 초점이 어느 길로 와도 안전한 쪽인지: '하던 판을 버릴까'(이어 하기), 세이브 가져오기의 덮어쓰기
 * (바꾸기 단추가 아니어야 한다). Enter·패드 A를 거푸 눌러 버려지거나 바뀌지 않는지. 그만두기 확인은 quit-check가 본다.
 *   npm run build:web && node tools/safe-focus-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = await serveGame();
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 });
const browser = await chromium.launch();
let bad = 0;

// 이어 할 판(정비 상점)이 있는 세이브를 한 번 만든다
const ctx0 = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
await ctx0.addInitScript((s) => sessionStorage.getItem("put") || (localStorage.setItem("pop-club-survivors-save-v1", s), sessionStorage.setItem("put", "1")), save);
const p0 = await ctx0.newPage();
await p0.goto(url);
await p0.waitForSelector("#overlay button");
await p0.locator('#overlay [data-act="start"]').click();
await p0.locator('#overlay [data-char="olly"]').click();
await p0.waitForTimeout(800);
await p0.evaluate(() => window.__pop.win());
for (let i = 0; i < 60 && !(await p0.locator('#overlay [data-act="next-stage"]').count()); i++) {
  await p0.waitForTimeout(400);
  await p0.evaluate(() => {
    const o = document.querySelector("#overlay");
    if (!o.hidden && !o.querySelector('[data-act="next-stage"]')) [...o.querySelectorAll("button")].find((b) => !b.disabled)?.click();
  });
}
const resumable = await p0.evaluate(() => localStorage.getItem("pop-club-survivors-save-v1"));
if (!JSON.parse(resumable).resume) throw new Error("이어 할 판을 만들지 못했다");
await ctx0.close();

/** 새 판을 여는 길: [이름, 그 단추까지 가는 누름들, 마지막에 누를 단추] */
const WAYS = [
  ...[0, 1, 2, 3, 5].map((n) => [`캐릭터 고르기 ${n + 1}번째 카드`, ['[data-act="start"]', ".start-new"], `#overlay .char:not(.locked) >> nth=${n}`]),
  ["영구 강화의 '○○로 시작'", ['[data-act="meta"]'], "#overlay .meta-foot .quick"],
  ["끝없는 밤 고르기", ['[data-act="endless"]'], "#overlay .char:not(.locked) >> nth=1"],
  ["오늘의 도전 시작", ['[data-act="daily"]'], '#overlay [data-act="daily-start"]'],
  ["주간 도전 시작", ['[data-act="weekly"]'], '#overlay [data-act="daily-start"]'],
];
for (const [name, steps, last] of WAYS) {
  for (const how of ["Enter", "패드"]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
    await ctx.addInitScript((s) => {
      if (!sessionStorage.getItem("put")) localStorage.setItem("pop-club-survivors-save-v1", s);
      sessionStorage.setItem("put", "1");
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
      window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      navigator.getGamepads = () => [window.__pad];
    }, resumable);
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await p.waitForSelector("#overlay button");
    let skip = "";
    for (const s of steps) {
      const at = p.locator(`#overlay ${s}`).first();
      if (!(await at.count())) {
        if (s === ".start-new") continue;
        skip = `단추 없음 ${s}`;
        break;
      }
      await at.click();
      await p.waitForTimeout(500);
    }
    if (!skip && !(await p.locator(last).count())) skip = "마지막 단추 없음";
    if (skip) {
      bad++;
      console.log(`✗ ${name} (${how}): ${skip}`);
      await ctx.close();
      continue;
    }
    const press = async () => {
      if (how === "Enter") await p.keyboard.press("Enter");
      else {
        await p.evaluate(() => (window.__pad.buttons[0] = { pressed: true, value: 1 }));
        await p.waitForTimeout(100);
        await p.evaluate(() => (window.__pad.buttons[0] = { pressed: false, value: 0 }));
      }
      await p.waitForTimeout(500);
    };
    await p.locator(last).focus();
    await press();
    const state = () => p.evaluate(() => ({ panel: document.querySelector("#overlay").hidden ? "" : document.querySelector("#overlay").firstElementChild.className, focus: document.activeElement?.dataset?.act ?? "", left: !!JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).resume }));
    const asked = await state();
    await press();
    const after = await state();
    const ok = asked.panel.includes("discard") && asked.focus === "continue" && after.left && errors.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? "✓" : "✗"} ${name} (${how})${ok ? "" : ` · ${JSON.stringify({ asked, after })} ${errors.join(" ")}`}`);
    await ctx.close();
  }
}
// 세이브 가져오기: 읽은 뒤의 초점이 '이 세이브로 바꾸기'에 가지 않는다
const other = JSON.stringify({ ...JSON.parse(save), runs: 7 });
for (const [name, go] of [
  ["붙여넣은 글 읽기 (Enter)", async (p) => { await p.locator("#overlay textarea").fill(other); await p.locator('#overlay [data-act="read-save"]').focus(); await p.keyboard.press("Enter"); }],
  ["파일 불러오기", async (p) => { const [c] = await Promise.all([p.waitForEvent("filechooser"), p.locator('#overlay [data-act="load-file"]').click()]); await c.setFiles({ name: "save.json", mimeType: "application/json", buffer: Buffer.from(other) }); }],
  ["글 상자에 붙여넣고 Tab으로", async (p) => { await p.locator("#overlay textarea").fill(other); await p.locator("#overlay textarea").focus(); for (let i = 0; i < 4; i++) await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); }],
]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript((s) => sessionStorage.getItem("put") || (localStorage.setItem("pop-club-survivors-save-v1", s), sessionStorage.setItem("put", "1")), save);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  await p.locator('#overlay [data-act="settings"]').click();
  await p.locator('#overlay [data-act="saves"]').click();
  await p.waitForTimeout(300);
  await go(p);
  await p.waitForTimeout(500);
  const state = () => p.evaluate(() => ({ asked: !!document.querySelector('#overlay [data-act="replace-save"]'), focus: document.activeElement?.dataset?.act ?? document.activeElement?.textContent?.slice(0, 20), runs: JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).runs }));
  const asked = await state();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  const after = await state();
  const ok = asked.asked && asked.focus !== "replace-save" && after.runs === 20 && errors.length === 0;
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} 세이브 가져오기 · ${name} (초점 ${asked.focus})${ok ? "" : ` · ${JSON.stringify({ asked, after })} ${errors.join(" ")}`}`);
  await ctx.close();
}
// 첫 판들의 영구 강화에서 '모으라'(다음 목표)일 때: 처음 초점의 Enter가 코인을 쓰지 않는다
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript((s) => sessionStorage.getItem("put") || (localStorage.setItem("pop-club-survivors-save-v1", s), sessionStorage.setItem("put", "1")), JSON.stringify({ version: 2, lang: "ko", runs: 1, coins: 60, meta: {} }));
  const p = await ctx.newPage();
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  await p.locator('#overlay [data-act="meta"]').click();
  await p.waitForTimeout(600);
  const spent = () => p.evaluate(() => 60 - JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).coins);
  const tag = await p.evaluate(() => document.querySelector("#overlay .node.pick .near-tag")?.textContent);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  const ok = tag === "다음 목표" && (await spent()) === 0;
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} 강화의 '다음 목표'에서 Enter가 코인을 쓰지 않는다${ok ? "" : ` · ${tag} ${await spent()}`}`);
  await ctx.close();
}
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
