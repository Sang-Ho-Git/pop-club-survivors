/**
 * 일시정지의 '그만두기 확인' 창 15가지: 판이 멈춰 있는지, Enter·패드 A를 두 번 눌러 판이 끝나지 않는지,
 * Esc·패드 B·창 포커스·크기 바꿈에서 상태가 꼬이지 않는지, 확인 창에서 닫았다 열면 어디로 오는지.
 *   npm run build:web && node tools/quit-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = await serveGame();
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 });
const browser = await chromium.launch();
let bad = 0;
let count = 0;

async function game() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript((s) => {
    if (!sessionStorage.getItem("put")) localStorage.setItem("pop-club-survivors-save-v1", s);
    sessionStorage.setItem("put", "1");
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  }, save);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  await p.locator('#overlay [data-act="start"]').click();
  await p.locator('#overlay [data-char="olly"]').click();
  await p.waitForTimeout(1200);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  return { ctx, p, errors };
}
const state = (p) =>
  p.evaluate(() => {
    const k = window.__pop.peek();
    const o = document.querySelector("#overlay");
    return { screen: k.screen, paused: k.paused, time: k.time ?? 0, panel: o.hidden ? "" : o.firstElementChild.className.replace("panel ", "").split(" ")[0], focus: document.activeElement?.dataset?.act ?? "" };
  });
const pad = async (p, b) => {
  await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: true, value: 1 }), b);
  await p.waitForTimeout(100);
  await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: false, value: 0 }), b);
  await p.waitForTimeout(400);
};
const click = async (p, act) => {
  await p.locator(`#overlay [data-act="${act}"]`).click();
  await p.waitForTimeout(400);
};
/** 일시정지에서 방향키로 그 단추까지 가서 Enter */
const enterOn = async (p, act) => {
  await p.locator(`#overlay [data-act="${act}"]`).focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(400);
};
const at = (s, panel) => s.panel === panel && s.paused === true && s.screen === "play";

async function scenario(name, fn) {
  const g = await game();
  count++;
  let ok = false;
  let more = "";
  try {
    const r = await fn(g.p);
    ok = r.ok && g.errors.length === 0;
    more = `${r.more ?? ""} ${g.errors.join(" | ")}`;
  } catch (e) {
    more = String(e.message).slice(0, 200);
  }
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` · ${more}`}`);
  await g.ctx.close();
}

for (const [act, label] of [["give-up", "포기"], ["restart", "접고 다시"]]) {
  await scenario(`${label}: Enter로 연 확인 창의 초점은 '돌아가기', Enter 한 번 더는 일시정지로`, async (p) => {
    await enterOn(p, act);
    const a = await state(p);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(500);
    const b = await state(p);
    return { ok: at(a, "quit") && a.focus === "back" && at(b, "pause"), more: JSON.stringify({ a, b }) };
  });
  await scenario(`${label}: 패드 A 두 번으로 판이 끝나지 않는다`, async (p) => {
    await p.locator(`#overlay [data-act="${act}"]`).focus();
    await p.waitForTimeout(500); // 판에서 막 넘어온 창의 첫 A는 잠깐 받지 않는다
    await pad(p, 0);
    const a = await state(p);
    await pad(p, 0);
    const b = await state(p);
    return { ok: at(a, "quit") && at(b, "pause"), more: JSON.stringify({ a, b }) };
  });
}
await scenario("확인 창이 떠 있는 동안 판이 멈춰 있다", async (p) => {
  await click(p, "give-up");
  const a = await state(p);
  await p.waitForTimeout(2000);
  const b = await state(p);
  return { ok: at(b, "quit") && a.time === b.time, more: JSON.stringify({ a, b }) };
});
await scenario("Esc는 일시정지로, 한 번 더 누르면 판으로", async (p) => {
  await click(p, "give-up");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  const a = await state(p);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(600);
  const b = await state(p);
  return { ok: at(a, "pause") && b.panel === "" && !b.paused && b.time > a.time, more: JSON.stringify({ a, b }) };
});
await scenario("패드 B는 일시정지로", async (p) => {
  await click(p, "restart");
  await pad(p, 1);
  const a = await state(p);
  return { ok: at(a, "pause"), more: JSON.stringify(a) };
});
await scenario("패드 Start는 판을 이어 하고 확인 창이 남지 않는다", async (p) => {
  await click(p, "give-up");
  await pad(p, 9);
  await p.waitForTimeout(500);
  const a = await state(p);
  return { ok: a.screen === "play" && !a.paused && a.panel === "", more: JSON.stringify(a) };
});
await scenario("창 포커스를 잃었다 돌아와도 그대로", async (p) => {
  await click(p, "give-up");
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await p.waitForTimeout(400);
  await p.evaluate(() => dispatchEvent(new Event("focus")));
  await p.waitForTimeout(400);
  const a = await state(p);
  return { ok: at(a, "quit"), more: JSON.stringify(a) };
});
await scenario("탭이 뒤로 갔다 와도 그대로", async (p) => {
  await click(p, "give-up");
  await p.evaluate(() => {
    let hidden = true;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForTimeout(400);
  const a = await state(p);
  return { ok: at(a, "quit"), more: JSON.stringify(a) };
});
await scenario("창 크기를 바꿔도 그대로, 단추가 화면 안", async (p) => {
  await click(p, "give-up");
  await p.setViewportSize({ width: 960, height: 540 });
  await p.waitForTimeout(500);
  const inside = await p.evaluate(() => [...document.querySelectorAll("#overlay button")].every((b) => b.getBoundingClientRect().bottom <= innerHeight && b.getBoundingClientRect().right <= innerWidth));
  const a = await state(p);
  return { ok: at(a, "quit") && inside, more: JSON.stringify({ a, inside }) };
});
await scenario("확인 창에서 닫았다 열면 제목의 이어 하기로 같은 판", async (p) => {
  await click(p, "give-up");
  const a = await state(p);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  await p.reload();
  await p.waitForSelector("#overlay button");
  await p.locator('#overlay [data-act="continue"]').click();
  await p.waitForTimeout(800);
  const b = await state(p);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  return { ok: b.screen === "play" && Math.abs(b.time - a.time) < 1.5 && after.runs === before.runs && after.coins === before.coins, more: JSON.stringify({ a, b, runs: [before.runs, after.runs] }) };
});
await scenario("'포기하고 결과로'를 고르면 결과, 판 수 1", async (p) => {
  await click(p, "give-up");
  await click(p, "quit-yes");
  await p.waitForTimeout(1500);
  const a = await state(p);
  const runs = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).runs);
  return { ok: a.screen === "result" && runs === 21, more: JSON.stringify({ a, runs }) };
});
await scenario("'접고 다시 하기'를 고르면 새 판이 0초부터, 판 수 1", async (p) => {
  await click(p, "restart");
  await click(p, "quit-yes");
  await p.waitForTimeout(800);
  const a = await state(p);
  const runs = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).runs);
  return { ok: a.screen === "play" && !a.paused && a.time < 3 && runs === 21, more: JSON.stringify({ a, runs }) };
});
await scenario("확인 창에서 R·숫자 키는 아무것도 하지 않는다", async (p) => {
  await click(p, "give-up");
  for (const k of ["KeyR", "Digit1", "Digit2"]) await p.keyboard.press(k);
  await p.waitForTimeout(500);
  const a = await state(p);
  return { ok: at(a, "quit"), more: JSON.stringify(a) };
});
await browser.close();
console.log(bad ? `문제 ${bad}건 / ${count}` : `모두 통과 (${count}가지)`);
process.exit(bad ? 1 : 0);
