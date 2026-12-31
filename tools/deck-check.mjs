/**
 * 스팀 덱(1280×800, 패드만): 새 세이브로 제목 → 첫 판(일시정지·카드) → 결과 → 영구 강화 구매 → 둘째 판까지 패드로만.
 * 화면마다 키보드 표시가 보이지 않는지, 글자가 9px 아래가 아닌지, 초점 표시가 있는지도 본다.
 *   npm run build:web && node tools/deck-check.mjs [--shots 폴더]
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const at = process.argv.indexOf("--shots");
const shots = at >= 0 ? process.argv[at + 1] : "";
if (shots) mkdirSync(shots, { recursive: true });

const url = await serveGame();
const browser = await chromium.launch();
let bad = 0;
for (const locale of ["ko-KR", "en-US"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale });
  await ctx.addInitScript(() => {
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  const check = (ok, name, more = "") => {
    if (!ok) bad++;
    console.log(`${ok ? "✓" : "✗"} ${locale.slice(0, 2)} ${name}${ok || !more ? "" : ` · ${more}`}`);
  };
  const press = async (b) => {
    await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: true, value: 1 }), b);
    await p.waitForTimeout(100);
    await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: false, value: 0 }), b);
    await p.waitForTimeout(450);
  };
  const [A, B, Y, START, UP, DOWN, LEFT, RIGHT] = [0, 1, 3, 9, 12, 13, 14, 15];
  const state = () =>
    p.evaluate(() => {
      const o = document.querySelector("#overlay");
      const k = window.__pop.peek();
      return { screen: k.screen, paused: k.paused, x: k.x ?? 0, panel: o.hidden ? "" : o.firstElementChild.className.replace("panel ", "").split(" ")[0], focus: document.activeElement?.dataset?.act ?? document.activeElement?.dataset?.char ?? document.activeElement?.dataset?.node ?? "" };
    });
  let n = 0;
  /** 지금 화면: 키보드 표시, 작은 글, 초점 */
  const look = async (name) => {
    const m = await p.evaluate(() => {
      const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
      const keys = [...document.querySelectorAll(".by-key, kbd.by-key")].filter(shown).map((e) => e.textContent.trim()).filter(Boolean);
      const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui")) || 1;
      let small = 99;
      for (const root of [document.querySelector("#overlay"), document.querySelector("#hud")]) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent.trim() && shown(t.parentElement)) small = Math.min(small, parseFloat(getComputedStyle(t.parentElement).fontSize) * ui);
      }
      const o = document.querySelector("#overlay");
      const s = document.activeElement && document.activeElement !== document.body ? getComputedStyle(document.activeElement) : null;
      return { keys, small: Math.round(small * 10) / 10, menu: !o.hidden, ring: !!s && s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 };
    });
    if (shots) await p.screenshot({ path: `${shots}/${locale.slice(0, 2)}-${String(++n).padStart(2, "0")}-${name}.png` });
    check(m.keys.length === 0 && m.small >= 9, `${name}: 키보드 표시 없음·글자 ${m.small}px`, m.keys.join(" "));
    return m;
  };
  // 처음 패드를 쥔다
  await press(DOWN);
  await look("제목");
  await p.locator('#overlay [data-act="start"]').focus();
  await press(A);
  await look("고르기");
  check((await state()).screen === "select", "A로 고르기 화면");
  await press(A);
  await p.waitForTimeout(800);
  let s = await state();
  check(s.screen === "play" && s.panel === "", "A로 첫 판 시작", JSON.stringify(s));
  const x0 = s.x;
  await p.evaluate(() => (window.__pad.axes[0] = 1));
  await p.waitForTimeout(700);
  await p.evaluate(() => (window.__pad.axes[0] = 0));
  check((await state()).x > x0 + 20, "왼쪽 스틱으로 걷는다");
  await look("판");
  await press(START);
  check((await state()).paused === true, "Start로 일시정지");
  await look("일시정지");
  await press(B);
  check((await state()).paused === false, "B로 이어 하기");
  // 레벨업 카드
  await p.evaluate(() => {
    window.__pop.xp(90);
    window.__pop.chainScene("chain");
    window.__pop.thaw();
  });
  await p.waitForSelector("#overlay .card[data-kind]", { timeout: 20000 });
  await p.waitForTimeout(600);
  await look("카드");
  await press(RIGHT);
  await press(A);
  check((await state()).panel === "", "패드로 카드를 고르고 판으로", JSON.stringify(await state()));
  await p.evaluate(() => window.__pop.fall());
  await p.waitForSelector("#overlay .stat-row", { timeout: 20000 });
  await p.waitForTimeout(2500);
  await look("결과");
  s = await state();
  check(s.screen === "result" && s.focus === "meta", "결과의 첫 초점은 강화", JSON.stringify(s));
  await press(A);
  await look("강화");
  const coins = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).coins);
  const had = await coins();
  s = await state();
  if (!s.focus) await press(DOWN);
  await press(A);
  check((await coins()) < had, "추천 칸을 A로 산다", `${had} → ${await coins()} 초점 ${s.focus}`);
  await press(Y);
  await p.waitForTimeout(800);
  s = await state();
  check(s.screen === "play" && s.panel === "", "Y로 둘째 판", JSON.stringify(s));
  // 설정까지 다녀오기: 일시정지 → 설정 → B → B
  await press(START);
  await p.locator('#overlay [data-act="settings"]').focus();
  await press(A);
  await look("설정");
  await press(B);
  await press(B);
  s = await state();
  check(s.screen === "play" && !s.paused, "설정에서 B 두 번으로 판에", JSON.stringify(s));
  check(errors.length === 0, "콘솔 오류 없음", errors.join(" | "));
  await ctx.close();
}
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
