/**
 * 상점 골드가 불어나는 0.45초와 메뉴가 떠오르는 0.2초 사이에 누른 것:
 * 골드가 어긋나지 않는지, 이어 하기로 돌아온 상점에서 셈이 다시 돌지 않는지, 패드·키보드 연타가 씹히거나 두 번 먹지 않는지.
 *   npm run build:web && node tools/menu-input-check.mjs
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
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};
async function open(s = save) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript(([k, s]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
    window.__clicks = [];
    new MutationObserver(() => { if (document.querySelector("#overlay .purse .counting")) window.__counted = true; }).observe(document, { subtree: true, childList: true, attributes: true });
    addEventListener("click", (e) => { const b = e.target.closest?.("button"); if (b) window.__clicks.push(b.dataset.act ?? b.textContent.slice(0, 10)); }, true);
  }, [K, s]);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}`);
  await p.waitForTimeout(600);
  return p;
}
// 패드는 프레임마다 읽으므로 시간이 아니라 프레임으로 누른다 (바쁜 기계에서 30ms 누름이 한 프레임 사이에 끝나 빠졌다)
const press = (p, i) =>
  p.evaluate(async (i) => {
    const frames = async () => { for (let k = 0; k < 2; k++) await new Promise((r) => requestAnimationFrame(r)); };
    window.__pad.buttons[i] = { pressed: true, value: 1 };
    await frames();
    window.__pad.buttons[i] = { pressed: false, value: 0 };
    await frames();
  }, i);
const shop = (p) =>
  p.evaluate(() => ({
    screen: window.__pop.peek().screen,
    gold: Math.floor(window.__pop.peek().gold ?? -1),
    shown: Number(/([\d,]+)/.exec(document.querySelector("#overlay .purse .coin-pill")?.textContent ?? "")?.[1]?.replace(/,/g, "") ?? -1),
    counting: !!document.querySelector("#overlay .purse .counting"),
  }));
/** 이번 스테이지에서 골드를 번 뒤 넘겨, 골드가 불어나는 중인 상점에 선다 */
async function toShop(p) {
  await p.evaluate(() => window.__pop.addGold(120));
  await p.waitForTimeout(200);
  await p.evaluate(() => window.__pop.win(true));
  for (let i = 0; i < 300 && !(await p.locator("#overlay .purse").count()); i++) {
    await p.evaluate(() => {
      if (document.querySelector("#overlay:not([hidden]) .purse")) return;
      document.querySelector("#overlay:not([hidden]) button:not(:disabled):not(.later)")?.click();
    });
    await p.waitForTimeout(40);
  }
}

// ── 상점 골드
{
  const p = await open();
  await p.locator("#overlay .btn.start").click();
  await p.locator("#overlay .char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await toShop(p);
  let s = await shop(p);
  const startCounting = await p.evaluate(() => !!window.__counted);
  // 불어나는 중에 사고 다시 뽑는다
  for (const k of ["1", "2", "3"]) await p.keyboard.press(`Digit${k}`);
  if (await p.locator("#overlay [data-back]").count()) await p.keyboard.press("Escape");
  await p.evaluate(() => document.querySelector('#overlay button[data-act="reroll"]:not(:disabled)')?.click());
  await p.waitForTimeout(700);
  // 갈래 고르기 창이 떴으면 돌아온다
  for (let i = 0; i < 3 && !(await p.locator("#overlay .purse").count()); i++) { await p.keyboard.press("Digit1"); await p.waitForTimeout(600); }
  s = await shop(p);
  check(startCounting, "상점에 들어서면 골드가 불어난다", `${startCounting}`);
  check(s.gold >= 0 && s.shown === s.gold && !s.counting, "불어나는 중에 사고 다시 뽑아도 골드 글이 맞다", `글 ${s.shown} · 실제 ${s.gold}`);
  // 닫고 이어 하기로 돌아온 상점
  const kept = await p.evaluate((k) => localStorage.getItem(k), K);
  await p.context().close();
  const q = await open(kept);
  await q.locator('#overlay button[data-act="continue"]').click();
  await q.waitForTimeout(30);
  const back = await shop(q);
  check(!back.counting && back.shown === s.shown, "이어 하기로 돌아온 상점: 셈이 다시 돌지 않고 같은 골드", `글 ${back.shown} · 전 ${s.shown} · 셈 ${back.counting}`);
  // 불어나는 중에 다음 스테이지로
  await q.locator('#overlay button[data-act="next-stage"]').click();
  await q.waitForTimeout(800);
  await toShop(q);
  const gold = (await shop(q)).gold;
  await q.locator('#overlay button[data-act="next-stage"]').click();
  await q.waitForTimeout(900);
  const after = await q.evaluate(() => ({ screen: window.__pop.peek().screen, gold: Math.floor(window.__pop.peek().gold), hud: document.querySelector("#hud .gold")?.textContent ?? "", overlay: !document.getElementById("overlay").hidden }));
  check(after.screen === "play" && !after.overlay && after.gold >= gold && after.hud.includes(String(after.gold)), "불어나는 중에 다음 스테이지로 넘겨도 골드가 그대로", `전 ${gold} · 뒤 ${after.gold} · ${after.hud}`);
  await q.context().close();
}

// ── 떠오르는 동안의 연타: 설정의 음량 +를 누른 채 끝까지. 한 번 누르면 한 번, 초점은 사라지지 않는다
for (const [name, go] of [["패드 A", (p) => press(p, 0)], ["Enter", async (p) => { await p.keyboard.press("Enter"); await p.waitForTimeout(80); }]]) {
  const p = await open();
  await p.locator('#overlay button[data-act="settings"]').focus();
  await p.evaluate(() => (window.__clicks = []));
  await go(p); // 설정이 떠오르는 중에 초점을 옮겨 바로 누른다
  await p.locator('#overlay [aria-label="효과음 키우기"]').focus();
  const n = 12;
  let lost = 0;
  for (let i = 0; i < n; i++) {
    await go(p);
    if (await p.evaluate(() => document.activeElement === document.body || !document.activeElement.getClientRects().length)) lost++;
  }
  await p.waitForTimeout(500);
  const got = await p.evaluate(() => window.__clicks);
  check(got.length === n + 1 && lost === 0, `${name} 연타: 누른 만큼 먹고 초점이 안 사라진다`, `${got.length}/${n + 1}, 초점 잃음 ${lost}`);
  await p.context().close();
}
// 뒤로(B)와 바로 누르기(A): 화면을 오갈 때마다 떠오른다
{
  const p = await open();
  await p.evaluate(() => (window.__clicks = []));
  for (let i = 0; i < 6; i++) {
    await p.locator('#overlay button[data-act="meta"]').focus({ timeout: 3000 });
    await press(p, 0);
    await press(p, 1);
    await p.waitForSelector('#overlay button[data-act="meta"]', { timeout: 3000 }).catch(() => {});
  }
  const got = await p.evaluate(() => window.__clicks);
  const meta = got.filter((a) => a === "meta").length;
  const back = got.filter((a) => a === "back").length;
  check(meta === 6 && back === 6, "A로 들어가고 B로 나오기를 두 프레임 간격으로 여섯 번", `들어감 ${meta} · 나옴 ${back}`);
  await p.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
