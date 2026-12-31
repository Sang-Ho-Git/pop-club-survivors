/**
 * 메뉴 조작마다 소리가 나는지: 화면 전환·단추·카드 고르기·사기·일시정지·결과의 코인 셈.
 * 누른 뒤 0.7초 동안 새로 난 소리(발진기와 잡음)의 수를 세어 표로 낸다. 음악은 0으로 두고 잰다.
 *   npm run build:web && node tools/menu-sounds.mjs [빌드 html]      소리 없는 조작이 있으면 종료 코드 1
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const full = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), runs: 10, coins: 3000 };

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
await context.addInitScript(() => {
  window.__n = 0;
  for (const C of [OscillatorNode, AudioBufferSourceNode]) {
    const start = C.prototype.start;
    C.prototype.start = function (...a) {
      window.__n++;
      return start.apply(this, a);
    };
  }
});
const p = await context.newPage();
await p.goto(`file://${html}`);
await p.evaluate((s) => {
  localStorage.setItem("pop-club-survivors-hints-seen", "3");
  localStorage.setItem("pop-club-survivors-volume", '{"sfx":0.7,"music":0}');
  localStorage.setItem("pop-club-survivors-save-v1", s);
}, JSON.stringify(full));
await p.reload();
await p.waitForTimeout(500);
await p.mouse.click(5, 5); // 첫 누름 뒤에야 소리가 난다
await p.waitForTimeout(300);

const rows = [];
const act = (id) => p.locator(`#overlay [data-act="${id}"]`).first();
const hear = async (name, press, ms = 700) => {
  await p.evaluate(() => (window.__n = 0));
  await press();
  await p.waitForTimeout(ms);
  rows.push([name, await p.evaluate(() => window.__n)]);
};
/** 뜬 창을 첫 단추로 넘기며 sel이 뜰 때까지 */
const until = async (sel) => {
  for (let i = 0; i < 60 && !(await p.$(sel)); i++) {
    await p.evaluate(() => {
      const o = document.querySelector("#overlay");
      if (!o.hidden) [...o.querySelectorAll("button")].find((b) => !b.disabled && !b.classList.contains("later"))?.click();
    });
    await p.waitForTimeout(300);
  }
};

await hear("제목 → 영구 강화", () => act("meta").click());
await hear("강화 사기", () => p.locator(".node.buy").first().click());
await hear("다른 친구 탭", () => p.locator(".ctab:not(.on):not(:disabled)").first().click());
await hear("처음으로", () => act("back").click());
await hear("제목 → 도감", () => act("dex").click());
await hear("도감 탭", () => p.locator(".dex-tabs .ctab").nth(1).click());
await hear("도감에서 뒤로", () => act("back").click());
await hear("제목 → 설정", () => act("settings").click());
await hear("설정에서 뒤로", () => act("back").click());
await hear("방향키로 초점 옮기기", () => p.keyboard.press("ArrowDown"));
await hear("제목 → 고르기", () => p.locator(".btn.start").click());
await hear("잠긴 카드", () => p.locator(".char.locked").first().click({ force: true }));
await hear("고르기에서 뒤로", () => act("back").click());
await p.locator(".btn.start").click();
await hear("친구 골라 시작", () => p.locator(".char:not(.locked)").first().click());
await p.waitForTimeout(1500);
await p.evaluate(() => __pop.keep(0)); // 무기 소리가 섞이지 않게
await p.waitForTimeout(500);
await hear("일시정지", () => p.keyboard.press("Escape"));
await hear("계속하기", () => act("resume").click());
await p.evaluate(() => __pop.xp(150));
await p.waitForSelector("#overlay .card", { timeout: 9000 });
await p.waitForTimeout(700);
await hear("레벨업 카드 고르기", () => p.locator("#overlay .card").nth(1).click());
for (let i = 0; i < 30 && (await p.evaluate(() => !document.querySelector("#overlay").hidden)); i++) {
  await p.evaluate(() => document.querySelector("#overlay button:not(:disabled)")?.click());
  await p.waitForTimeout(250);
}
await p.evaluate(() => __pop.win());
await until('#overlay [data-act="next-stage"]');
await p.evaluate(() => __pop.shop()); // 골드를 채운 상점
await p.waitForTimeout(700);
await hear("상점에서 사기", () => p.locator("#overlay .card:not(:disabled)").first().click());
await hear("상점 새로고침", () => act("reroll").click());
await hear("다음 스테이지로", () => act("next-stage").click());
await p.waitForTimeout(800);
await p.evaluate(() => {
  __pop.keep(0);
  __pop.fall();
});
await p.waitForSelector(".result-head", { timeout: 9000 });
await hear("결과의 코인 셈", async () => {}, 1500);
await hear("결과에서 고르기로", () => p.locator("#overlay .result-foot .btn").last().click());
await browser.close();
for (const [name, n] of rows) console.log(`${n ? "✓" : "✗"} ${name}: ${n}`);
const mute = rows.filter(([, n]) => !n).length;
console.log(mute ? `소리 없는 조작 ${mute}` : `모두 소리가 난다 (${rows.length}가지)`);
process.exit(mute ? 1 : 0);
