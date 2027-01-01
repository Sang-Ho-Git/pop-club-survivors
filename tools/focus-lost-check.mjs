/**
 * 메뉴의 단추를 눌러 값이 끝에 닿거나 단추가 꺼져도 키보드 초점이 사라지지 않는지: 단추마다 초점을 주고 Enter를 열네 번.
 * 설정(탭 넷)·키 설정·일시정지의 설정·세이브 옮기기·영구 강화·꾸미기·상점.
 *   npm run build:web && node tools/focus-lost-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5, coins: 900 });
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` · ${more}` : ""}`));

async function open(hash = "") {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, save);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}${hash}`);
  await p.waitForSelector("#overlay button, #game");
  await p.waitForTimeout(400);
  return p;
}
const act = (p, a) => p.locator(`#overlay button[data-act="${a}"]`).first().click();
/** 지금 화면에서 보이는 단추의 이름표들 */
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#overlay button:not(:disabled)")].filter((b) => b.getClientRects().length).map((b, i) => i));
const lost = (p) => p.evaluate(() => { const o = document.getElementById("overlay"); const a = document.activeElement; return !o.hidden && (a === document.body || !a.getClientRects().length || !!a.disabled); });
const title = (p) => p.evaluate(() => document.querySelector("#overlay h2")?.textContent ?? "");
/** 다시 열 수 있는 화면(enter)에서 단추마다: 초점을 주고 Enter를 되풀이. 다른 화면으로 가는 단추는 한 번만 본다 */
async function sweep(name, enter, skip = /^(back|later|quit|next-stage|continue|resume|give-up|select|quick|replace-save|replay|quit-yes|settings-back)$/) {
  let p = await enter();
  const n = (await names(p)).length;
  const failed = [];
  let pressed = 0;
  for (let i = 0; i < n; i++) {
    const info = await p.evaluate((i) => {
      const b = [...document.querySelectorAll("#overlay button:not(:disabled)")].filter((x) => x.getClientRects().length)[i];
      if (!b) return null;
      b.focus();
      return { act: b.dataset.act ?? "", label: b.getAttribute("aria-label") ?? b.textContent.trim().slice(0, 16) };
    }, i);
    if (!info || skip.test(info.act) || /처음으로|뒤로|닫기|시작$|종료|새 판|세이브 위치|기록 위치|전체 화면/.test(info.label)) continue;
    const at = await title(p);
    for (let k = 0; k < 14; k++) {
      await p.keyboard.press("Enter");
      await p.waitForTimeout(60);
      pressed++;
      if (await lost(p)) {
        failed.push(`${info.label} (${k + 1}번째)`);
        break;
      }
      if ((await title(p)) !== at) break;
    }
    await p.context().close();
    p = await enter();
  }
  await p.context().close();
  check(failed.length === 0, `${name}: 단추 ${n}개, Enter ${pressed}번에도 초점이 남는다`, failed.join(" / "));
}
const settings = async (tab) => {
  const p = await open();
  await act(p, "settings");
  await p.locator(`#overlay .set-tab[data-set-tab="${tab}"]`).click();
  await p.waitForTimeout(200);
  return p;
};
{
  const p = await open();
  await act(p, "settings");
  var tabs = await p.evaluate(() => [...document.querySelectorAll("#overlay .set-tab")].map((b) => b.dataset.setTab));
  await p.context().close();
}
check(tabs.length >= 3, "설정 탭", tabs.join());
for (const tab of tabs) await sweep(`설정 ${tab}`, () => settings(tab));
await sweep("키 설정", async () => {
  const p = await settings("조작");
  await act(p, "keys");
  return p;
});
await sweep("일시정지의 설정", async () => {
  const p = await open("#stage3");
  await p.waitForTimeout(800);
  await p.keyboard.press("Escape");
  await act(p, "settings");
  await p.waitForTimeout(200);
  return p;
});
await sweep("내보내기·가져오기", async () => {
  const p = await settings(tabs.at(-1));
  await act(p, "saves");
  return p;
});
await sweep("영구 강화", async () => {
  const p = await open();
  await act(p, "meta");
  await p.waitForTimeout(300);
  return p;
});
await sweep("꾸미기", async () => {
  const p = await open();
  await act(p, "decor");
  await p.waitForTimeout(300);
  return p;
});
await sweep("상점", async () => {
  const p = await open("#stage2");
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__pop.shop());
  await p.waitForTimeout(300);
  return p;
});
await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
