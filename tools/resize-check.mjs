/**
 * 창 크기를 바꾸는 동안 깨지지 않는지: 화면마다 창을 줄였다 늘리며 캔버스 비율·배율, 창 안에 드는지, 초점, 되돌렸을 때 처음과 같은지 잰다.
 *   npm run build:web && node tools/resize-check.mjs   (문제가 있으면 종료 코드 1)
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = `file://${fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))}`;
const save = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), runs: 20, wins: 5, lang: "ko" };
const HOME = [1280, 720];
const SIZES = [[1920, 1080], [960, 540], [3440, 1440], [1024, 768], [1100, 1000], [2560, 1440], HOME];

const browser = await chromium.launch();
let bad = 0;
const fail = (msg) => (bad++, console.log(`✗ ${msg}`));

const open = async (hash = "") => {
  const p = await (await browser.newContext({ viewport: { width: HOME[0], height: HOME[1] }, locale: "ko-KR" })).newPage();
  p.on("pageerror", (e) => fail(`화면 오류 ${e.message}`));
  await p.addInitScript((s) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify(save));
  await p.goto(html + hash);
  await p.waitForTimeout(600);
  return p;
};
const button = (p, act) => p.locator(`#overlay button[data-act="${act}"]`).first();
const read = (p) => p.evaluate(() => {
  const c = document.querySelector("#game");
  const o = document.querySelector("#overlay");
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const panel = o.hidden ? null : o.querySelector(".panel");
  const a = document.activeElement;
  const hud = document.querySelector("#hud");
  return {
    stretch: Math.abs(c.width / c.height / (c.clientWidth / c.clientHeight) - 1),
    density: c.width / c.clientWidth,
    canvas: box(c),
    panel: panel && box(panel),
    side: Math.max(o.scrollWidth - o.clientWidth, document.documentElement.scrollWidth - innerWidth),
    focus: a && a !== document.body ? a.textContent.trim().slice(0, 24) : "",
    focusBox: a && a !== document.body ? box(a) : null,
    // 판 중 HUD 조각이 창 밖으로 나가지 않는가
    out: hud.hidden || !hud.offsetParent && getComputedStyle(hud).display === "none" ? [] : [...hud.querySelectorAll("*")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden" && (r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2);
    }).map((e) => e.className || e.tagName).slice(0, 4),
    time: __pop.time,
  };
});

const SCREENS = [
  ["제목", "", async () => {}],
  ["고르기", "", async (p) => { await button(p, "start").click(); }],
  ["설정", "", async (p) => { await button(p, "settings").click(); }],
  ["판", "#stage6-cue", async (p) => { await p.waitForTimeout(1500); }],
  ["레벨업", "#stage6-cue", async (p) => { await p.waitForTimeout(1500); await p.evaluate(() => __pop.xp(400)); await p.locator("#overlay .card").first().waitFor({ timeout: 15000 }); }],
  ["일시정지", "#stage6-cue", async (p) => { await p.waitForTimeout(1500); await p.keyboard.press("Escape"); }],
  ["정비 상점", "#stage6-cue", async (p) => { await p.waitForTimeout(1500); await p.evaluate(() => __pop.shop()); }],
  ["결과", "", async (p) => {
    await button(p, "start").click();
    await p.locator(".char:not(.locked)").first().click();
    await p.waitForTimeout(3000);
    await p.keyboard.press("Escape");
    await button(p, "give-up").click();
    await button(p, "quit-yes").click();
    await p.waitForTimeout(2500);
  }],
];
for (const [name, hash, go] of SCREENS) {
  const p = await open(hash);
  await go(p);
  await p.waitForTimeout(500);
  const menu = name !== "판";
  // 키보드로 쓰는 중: 초점이 하나 잡혀 있어야 크기를 바꾼 뒤와 견줄 수 있다
  if (menu) { await p.keyboard.press("Tab"); await p.waitForTimeout(150); }
  const first = await read(p);
  for (const [w, h] of SIZES) {
    // 끌어서 바꾸듯 중간 크기를 거친다
    const now = p.viewportSize();
    for (let k = 1; k <= 4; k++) {
      await p.setViewportSize({ width: Math.round(now.width + ((w - now.width) * k) / 4), height: Math.round(now.height + ((h - now.height) * k) / 4) });
      await p.waitForTimeout(30);
    }
    await p.waitForTimeout(350);
    const m = await read(p);
    const at = `${name} ${w}×${h}:`;
    if (m.stretch > 0.004) fail(`${at} 캔버스가 ${(m.stretch * 100).toFixed(1)}% 찌그러졌다`);
    if (m.density < 0.99 && name !== "판") fail(`${at} 캔버스가 흐리다 (배율 ${m.density.toFixed(2)})`);
    if (m.canvas[3] < h - 1 || m.canvas[1] > 0) fail(`${at} 캔버스가 창을 덜 덮는다 ${m.canvas}`);
    if (m.side > 0) fail(`${at} 옆으로 ${m.side}px 넘친다`);
    if (m.panel && (m.panel[0] < 0 || m.panel[2] > w)) fail(`${at} 떠 있는 창이 창 밖 ${m.panel}`);
    if (m.out.length) fail(`${at} HUD가 창 밖: ${m.out.join(", ")}`);
    if (menu && m.focus !== first.focus) fail(`${at} 초점이 옮겨 갔다: ${first.focus} → ${m.focus || "없음"}`);
    if (menu && m.focusBox && (m.focusBox[3] < 0 || m.focusBox[1] > h)) fail(`${at} 초점 잡힌 단추가 안 보인다 ${m.focusBox}`);
    if (menu && m.time !== first.time) fail(`${at} 멈춰 있어야 할 판이 흘렀다`);
    if (w === HOME[0] && h === HOME[1] && first.panel && m.panel && first.panel.some((v, i) => Math.abs(v - m.panel[i]) > 2)) fail(`${at} 되돌려도 처음과 다르다: ${first.panel} → ${m.panel}`);
  }
  console.log(`✓ ${name} 봄 (초점 ${first.focus || "없음"})`);
  await p.context().close();
}
await browser.close();
console.log(bad ? `문제 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
