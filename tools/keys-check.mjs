/**
 * 마우스를 한 번도 쓰지 않고 한 바퀴 도는지: 제목 → 고르기 → 판(던지기·카드) → 일시정지 → 결과 → 강화 사기 → 도감 → 설정 → 키 바꾸기 → 바꾼 키로 던지기.
 * 화면마다 모든 단추에 닿는지는 focus-check가 본다. 여기서는 눌러서 넘어가는지를 본다.
 *   npm run build:web && node tools/keys-check.mjs   (막히면 종료 코드 1)
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { onEnding, serveGame, toPrep } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const save = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), runs: 20, wins: 5, coins: 3000, lang: "ko" };
const browser = await chromium.launch();
const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" })).newPage();
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more && ` (${more})`}`));
p.on("pageerror", (e) => check(false, "화면 오류", e.message));
await p.addInitScript((s) => {
  if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
}, JSON.stringify(save));
await p.goto(`file://${fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))}`);
await p.waitForTimeout(700);

const key = async (k, wait = 120) => { await p.keyboard.press(k); await p.waitForTimeout(wait); };
const focus = () => p.evaluate(() => (document.activeElement === document.body ? "" : document.activeElement.textContent.trim()));
const heading = () => p.evaluate(() => (document.querySelector("#overlay").hidden ? "판" : document.querySelector("#overlay h1, #overlay h2")?.textContent.trim() ?? ""));
const act = () => p.evaluate(() => document.activeElement?.dataset?.act ?? "");
/** 방향키로 단추까지 가서 Enter. 화면에 놓인 자리를 보고 가까운 쪽으로 누른다. want: 고르기 식(글을 고쳐도 안 깨지게), 정규식은 바꾼 키 이름처럼 글 자체를 볼 때만 */
const go = async (want, wait = 500) => {
  const name = want.source ?? want;
  let steps = 0;
  for (; steps < 60; steps++) {
    const at = await p.evaluate(([css, src]) => {
      const list = [...document.querySelectorAll("#overlay button:not(:disabled), #overlay summary")].filter((b) => b.getClientRects().length && (css ? b.matches(css) : new RegExp(src).test(b.textContent.trim())));
      const t = list[0];
      if (!t) return "없음";
      if (document.activeElement === t) return "여기";
      const a = (document.activeElement === document.body ? document.querySelector("#overlay button") : document.activeElement).getBoundingClientRect();
      const b = t.getBoundingClientRect();
      const [dx, dy] = [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2];
      return Math.abs(dy) > a.height / 2 ? (dy > 0 ? "ArrowDown" : "ArrowUp") : dx > 0 ? "ArrowRight" : "ArrowLeft";
    }, typeof want === "string" ? [want] : ["", want.source]);
    if (at === "없음") return check(false, `단추 ${name}`, "이 화면에 없다"), false;
    if (at === "여기") break;
    await key(at, 60);
  }
  check(steps < 60, `방향키로 ${name}`, steps < 60 ? `${steps}번` : `못 감, 지금 ${await focus()}`);
  await key("Enter", wait);
  return steps < 60;
};

await go('[data-act="start"]');
check(/누구로/.test(await heading()), "고르기 화면");
// 잠긴 카드에서 Enter: 시작하지 않고 고르기 화면에 남는다
if ((await p.locator("#overlay .char.locked").count()) > 0) {
  await p.locator("#overlay .char.locked").first().focus();
  await key("Enter", 500);
  check(/누구로/.test(await heading()) && (await p.locator("#overlay .char.locked.nope").count()) === 1, "잠긴 카드의 Enter는 시작하지 않는다");
  await p.locator('#overlay .char[data-char="olly"]').focus();
} else check(false, "잠긴 카드", "이 세이브에는 없다");
await key("ArrowRight");
check((await p.evaluate(() => document.activeElement.dataset.char)) === "fizzy", "오른쪽 키로 옆 캐릭터");
await key("Enter", 900);
check((await heading()) === "판", "판 시작");
await p.keyboard.down("KeyD");
await p.keyboard.down("KeyF");
await p.waitForTimeout(1500);
check(await p.evaluate(() => __pop.throws > 0), "F로 던지기", "마우스가 없으면 걷는 쪽으로");
await p.evaluate(() => __pop.xp(60));
// 넣은 경험치는 다음에 방울이 터질 때 셈에 들어간다: 첫 팝이 늦는 판도 있어 넉넉히 기다린다
await p.locator("#overlay .card").first().waitFor({ timeout: 60000 });
// 판에서 누르고 있던 D가 새로 뜬 카드를 옮기지 않아야 한다
const held = await p.evaluate(() => document.activeElement.textContent);
for (let i = 0; i < 6; i++) { await p.keyboard.down("KeyD"); await p.waitForTimeout(40); }
check(held === (await p.evaluate(() => document.activeElement.textContent)), "누르고 있던 이동 키는 카드를 옮기지 않는다");
await p.keyboard.up("KeyD");
await p.keyboard.up("KeyF");
for (let i = 0; i < 12 && (await heading()) !== "판"; i++) { if (i === 0) await key("ArrowRight"); await key("Enter", 700); }
check((await heading()) === "판", "카드를 고르고 판으로");
await key("Escape", 400);
await go('[data-act="give-up"]', 500);
check(/이 판을 끝낼까/.test(await heading()), "포기는 한 번 더 묻는다");
await key("Escape", 400);
check(/PAUSE/.test(await heading()), "확인 창에서 Esc는 일시정지로 (판이 끝나지 않는다)");
await go('[data-act="give-up"]', 500);
await go('[data-act="quit-yes"]', 2500);
check(/GAME OVER/.test(await heading()), "결과 화면");
await go('[data-act="meta"]', 700);
check(/영구 강화/.test(await heading()), "강화 화면");
const coins = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).coins);
const had = await coins();
await go('[data-node]', 500);
check((await coins()) < had, "강화 사기", `${had} → ${await coins()}`);
await key("Escape", 500);
for (let i = 0; i < 3 && !(await p.locator("#overlay h1").count()); i++) await key("Escape", 500);
await go('[data-act="dex"]');
await go('[data-dex-tab="weapons"]', 300);
await key("ArrowDown", 60);
for (let i = 0; i < 40 && (await act()) !== "back"; i++) await key("ArrowDown", 40);
check((await act()) === "back", "긴 도감을 아래 키로 끝까지");
await key("Enter", 500);
await go('[data-act="settings"]');
await go('[data-set-tab="조작"]');
await go('[data-act="keys"]');
await go(/^F$/, 200);
await key("KeyG", 300);
await go('[data-act="back"]');
await go('[data-act="back"]');
await go('[data-act="start"]');
await key("Enter", 900);
const before = await p.evaluate(() => __pop.throws);
await p.keyboard.down("KeyG");
await p.waitForTimeout(1200);
await p.keyboard.up("KeyG");
check((await p.evaluate(() => __pop.throws)) > before, "바꾼 키 G로 던지기");
// 마지막 준비 → 15스테이지 → 완주 장면 → 결과를 키보드로만
const q = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" })).newPage();
q.on("pageerror", (e) => check(false, "화면 오류", e.message));
await q.addInitScript((s) => {
  if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
  localStorage.setItem("pop-club-survivors-hints-seen", "3");
}, JSON.stringify({ ...save, wins: 0 }));
await q.goto(await serveGame());
await q.waitForTimeout(700);
await toPrep(q);
const focused = () => q.evaluate(() => document.activeElement?.dataset?.prep ?? document.activeElement?.dataset?.act ?? document.activeElement?.tagName);
check((await focused()) === "lunch", "마지막 준비: 첫 카드에 초점");
await q.waitForTimeout(500);
await q.keyboard.press("Escape");
await q.waitForTimeout(300);
check((await q.locator("#overlay [data-prep]").count()) === 3, "마지막 준비: Esc로 건너뛰지 않는다");
await q.keyboard.press("ArrowRight");
await q.keyboard.press("ArrowRight");
check((await focused()) === "crown", "마지막 준비: 방향키로 세 번째 카드", await focused());
await q.keyboard.press("Enter");
await q.waitForTimeout(700);
// 정비 상점 → 다음 스테이지 → 깨기 → 상자가 있으면 Enter로 넘긴다
for (let i = 0; i < 60 && !(await q.evaluate(() => window.__pop.peek().screen === "play" && document.querySelector("#overlay").hidden)); i++) {
  await q.evaluate(() => (document.querySelector('#overlay button[data-act="next-stage"]') ?? document.querySelector("#overlay button:not(:disabled)"))?.focus());
  await q.keyboard.press("Enter");
  await q.waitForTimeout(400);
}
await q.waitForTimeout(600);
await q.evaluate(() => window.__pop.win());
for (let i = 0; i < 60 && !(await q.evaluate(() => window.__pop.peek().screen === "result")); i++) {
  if (await q.evaluate(() => !document.querySelector("#overlay").hidden)) await q.keyboard.press("Enter");
  await q.waitForTimeout(400);
}
check(await q.evaluate(onEnding), "완주 장면이 뜬다", await q.evaluate(() => `${window.__pop.peek().screen} ${window.__pop.stage} ${document.querySelector("#overlay").innerText.slice(0, 80)}`));
await q.keyboard.press("Space");
await q.waitForTimeout(100);
check(await q.evaluate(onEnding), "완주 장면: 0.6초 안의 누름은 넘기지 않는다");
await q.waitForTimeout(800);
await q.keyboard.press("Space");
await q.waitForTimeout(900);
const after = await q.evaluate(() => ({ result: !!document.querySelector("#overlay .result-in"), tag: document.activeElement?.tagName }));
check(after.result && after.tag === "BUTTON", "완주 장면: 누르면 결과 창이 열리고 단추에 초점 (그 누름이 단추를 누르지 않는다)", JSON.stringify(after));
await q.keyboard.press("Escape");
await q.waitForTimeout(500);
check((await q.locator('#overlay button[data-act="start"]').count()) + (await q.locator("#overlay h1").count()) > 0 || (await q.locator("#overlay .result-in").count()) === 1, "결과에서 Esc가 막다른 곳을 만들지 않는다");
await browser.close();
console.log(bad ? `막힘 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
