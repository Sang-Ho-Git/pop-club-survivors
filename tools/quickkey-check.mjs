/**
 * R·패드 Y 단축키(레벨업 '다시 뽑기', 결과 '바로 다시', 강화 '○○로 시작')가 잘못 눌리지 않는지.
 *   npm run build:web && node tools/quickkey-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = await serveGame();
const save = { ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 };
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !more ? "" : ` · ${more}`}`);
};

async function open(extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript(([s, more]) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    for (const [k, v] of Object.entries(more)) localStorage.setItem(k, v);
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  }, [JSON.stringify(save), extra]);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  return { ctx, p };
}
const screen = (p) => p.evaluate(() => window.__pop.peek().screen);
const runs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).runs);
const click = async (p, act) => {
  await p.locator(`#overlay [data-act="${act}"]`).first().click();
  await p.waitForTimeout(400);
};
const play = async (p) => {
  await click(p, "start");
  await p.locator('#overlay [data-char="olly"]').click();
  await p.waitForTimeout(1200);
};
const fall = (p) => p.evaluate(() => window.__pop.fall());
const result = (p) => p.waitForSelector("#overlay .quick", { timeout: 20000 });
const padY = async (p, down) => p.evaluate((d) => (window.__pad.buttons[3] = { pressed: d, value: d ? 1 : 0 }), down);

// 1. 누르고 있던 R: 반복 입력은 먹지 않는다
{
  const { ctx, p } = await open();
  await play(p);
  await p.keyboard.down("KeyR");
  await fall(p);
  await result(p);
  for (let i = 0; i < 20; i++) {
    await p.keyboard.down("KeyR"); // 두 번째부터는 반복(repeat)으로 간다
    await p.waitForTimeout(80);
  }
  check((await screen(p)) === "result" && (await runs(p)) === 21, "R을 누른 채 결과 창이 떠도 새 판이 열리지 않는다", `${await screen(p)} ${await runs(p)}`);
  await p.keyboard.up("KeyR");
  await p.keyboard.press("KeyR");
  await p.waitForTimeout(800);
  check((await screen(p)) === "play", "뗐다가 다시 누르면 바로 다시");
  await ctx.close();
}
// 2. 레벨업 카드에서 R을 연달아 누르다 쓰러진 직후
for (const way of ["키보드", "패드"]) {
  const { ctx, p } = await open();
  await play(p);
  await p.evaluate(() => {
    window.__pop.xp(90);
    window.__pop.chainScene("chain");
    window.__pop.thaw();
  });
  await p.waitForSelector("#overlay .card[data-kind]", { timeout: 20000 });
  const tap = async () => {
    if (way === "키보드") await p.keyboard.press("KeyR");
    else {
      await padY(p, true);
      await p.waitForTimeout(60);
      await padY(p, false);
    }
    await p.waitForTimeout(90);
  };
  await p.waitForTimeout(500);
  for (let i = 0; i < 4; i++) await tap();
  await p.locator("#overlay .card[data-kind]").first().click();
  await fall(p);
  // 결과 창이 뜨는 순간부터 계속 누른다 (0.45초 동안)
  await p.waitForFunction(() => !!document.querySelector("#overlay .quick"), null, { timeout: 20000, polling: "raf" });
  for (let i = 0; i < 3; i++) await tap();
  check((await screen(p)) === "result", `${way}: 연타하다 쓰러져도 결과 창이 남는다`, await screen(p));
  await p.waitForTimeout(700);
  await tap();
  await p.waitForTimeout(600);
  check((await screen(p)) === "play", `${way}: 잠시 뒤의 누름은 바로 다시`, await screen(p));
  await ctx.close();
}
// 3. 강화 화면: 누르고 있어도 한 번만, Ctrl+R은 아니다
{
  const { ctx, p } = await open();
  await click(p, "meta");
  await p.waitForTimeout(500);
  await p.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR", key: "r", ctrlKey: true })));
  await p.waitForTimeout(300);
  check((await screen(p)) === "meta", "Ctrl+R은 판을 시작하지 않는다", await screen(p));
  await p.keyboard.down("KeyR");
  await p.waitForTimeout(600);
  for (let i = 0; i < 10; i++) await p.keyboard.down("KeyR");
  await p.keyboard.up("KeyR");
  check((await screen(p)) === "play" && (await p.evaluate(() => window.__pop.peek().time)) > 0.3 && (await runs(p)) === 20, "강화 화면의 R은 판 하나를 시작하고 누르고 있어도 다시 시작하지 않는다", `${await screen(p)} ${await runs(p)}`);
  await ctx.close();
}
// 4. 세이브 붙여넣기 칸에 r
{
  const { ctx, p } = await open();
  await click(p, "settings");
  await click(p, "saves");
  await p.locator("#overlay textarea").fill("");
  await p.locator("#overlay textarea").focus();
  await p.keyboard.type("rrr R");
  check((await p.locator("#overlay textarea").inputValue()) === "rrr R" && (await screen(p)) === "meta", "글자 칸의 r은 글자일 뿐이다");
  await ctx.close();
}
// 5. R을 조작 키로 바꿔 둔 사람: 바로 시작은 R로 눌리지 않고(패드 Y는 된다) 다시 뽑기는 R이 그대로
{
  const { ctx, p } = await open({ "pop-club-survivors-keys": JSON.stringify({ swap: "KeyR" }) });
  await play(p);
  await fall(p);
  await result(p);
  await p.waitForTimeout(900);
  await p.keyboard.press("KeyR");
  await p.waitForTimeout(500);
  check((await screen(p)) === "result" && (await p.locator("#overlay .quick kbd.by-key").count()) === 0, "R을 조작 키로 쓰면 결과의 R은 눌리지 않고 표시도 없다", await screen(p));
  await padY(p, true);
  await p.waitForTimeout(100);
  await padY(p, false);
  await p.waitForTimeout(600);
  check((await screen(p)) === "play", "패드 Y는 그대로 바로 다시", await screen(p));
  await ctx.close();
}
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
