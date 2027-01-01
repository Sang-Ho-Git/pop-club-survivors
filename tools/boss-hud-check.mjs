/**
 * 위쪽 대장 체력 줄: 둘 가운데 하나가 쓰러질 때, 대장전 도중 닫고 이어 할 때, 대장과 내가 같은 틱에 쓰러질 때,
 * 대장전에서 나가 새 판을 할 때, 창 크기를 바꿀 때 줄이 맞게 남고 사라지는지.
 *   npm run build:web && node tools/boss-hud-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const save = { ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 };
const K = "pop-club-survivors-save-v1";
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};

async function open(hash = "", s = save) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript(([k, s]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, [K, JSON.stringify(s)]);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}${hash}`);
  await p.waitForTimeout(600);
  return p;
}
const hud = (p) =>
  p.evaluate(() => {
    const h = document.getElementById("hud");
    const shown = (e) => !h.hidden && e.getClientRects().length > 0;
    const top = [...h.querySelectorAll(".boss-top .one")].filter(shown);
    return {
      top: top.length,
      bottom: [...h.querySelectorAll(".bottom .bar.boss")].filter(shown).length,
      ghost: [...h.querySelectorAll(".boss-ghost")].filter(shown).length,
      marks: h.querySelectorAll(".bar.boss .mark").length,
      guard: h.querySelectorAll(".bar.boss.guard").length,
      fill: [...h.querySelectorAll(".bar.boss:not(.boss-ghost .bar) .fill")].map((f) => Math.round(parseFloat(f.style.width))),
      trail: [...h.querySelectorAll(".bar.boss .trail")].map((f) => Math.round(parseFloat(f.style.width))),
      text: h.querySelector(".boss-top")?.textContent ?? "",
      // 남은 줄이 틀 안에 자리를 잡았는지
      inside: top.every((o) => { const a = o.getBoundingClientRect(); const b = o.parentElement.getBoundingClientRect(); return a.left >= b.left - 2 && a.right <= b.right + 2 && a.width > b.width * 0.35; }),
    };
  });
const heal = (p, ms) =>
  p.evaluate(async (ms) => {
    for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 50))) {
      window.__pop.heal();
      if (window.__pop.peek().choice) dispatchEvent(new KeyboardEvent("keydown", { code: "Digit1", key: "1" }));
    }
  }, ms);
/** 대장이 나올 때까지 시계를 당긴다 */
async function toBoss(p, at) {
  await p.evaluate((at) => window.__pop.seek(at), at);
  for (let i = 0; i < 40 && (await hud(p)).top === 0; i++) await heal(p, 400);
  await heal(p, 1800);
}
const bossAt = (n) => JSON.parse(readFileSync(new URL(`../data/stages/stage${String(n).padStart(2, "0")}.json`, import.meta.url), "utf8")).boss.at;

// ── 대장 하나: 줄·눈금·창 크기·같은 틱
{
  const p = await open("#stage15");
  await toBoss(p, bossAt(15));
  let h = await hud(p);
  check(h.top === 1 && h.bottom === 0 && h.marks >= 3, "대장전: 위에 줄 하나와 눈금", JSON.stringify(h));
  await p.setViewportSize({ width: 800, height: 900 });
  await heal(p, 600);
  h = await hud(p);
  check(h.top === 0 && h.bottom === 1, "좁은 창으로 바꾸면 줄이 아래로", JSON.stringify([h.top, h.bottom]));
  await p.setViewportSize({ width: 1280, height: 720 });
  await heal(p, 600);
  h = await hud(p);
  check(h.top === 1 && h.bottom === 0 && h.inside, "다시 넓히면 위로", JSON.stringify([h.top, h.bottom]));
  // 일시정지한 채 바꿔도 옮겨진다
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 800, height: 900 });
  await p.waitForTimeout(600);
  h = await hud(p);
  check(h.top === 0 && h.bottom === 1, "일시정지 중에 바꿔도 옮겨진다", JSON.stringify([h.top, h.bottom]));
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.keyboard.press("Escape");
  await heal(p, 600);
  // 대장과 내가 같은 틱에 쓰러진다
  await p.evaluate(() => { window.__pop.slayBoss(0); window.__pop.fall(); });
  await p.waitForTimeout(5000);
  h = await hud(p);
  check(h.top === 0 && h.bottom === 0 && h.ghost === 0, "대장과 함께 쓰러진 뒤: 줄이 남지 않는다", JSON.stringify(h));
  await p.context().close();
}

// ── 대장 둘: 하나가 먼저
for (const stage of [30, 40]) {
  const p = await open(`#auto-olly-s${stage}-endless-god-x1`);
  await p.waitForFunction(() => window.__pop?.peek().screen === "play", null, { timeout: 20000 });
  await p.evaluate(() => window.__pop.seek(-1));
  for (let i = 0; i < 60 && (await hud(p)).top < 2; i++) await heal(p, 500);
  await heal(p, 1500); // 등장 줄이 커지며 들어오는 동안은 폭이 작다
  let h = await hud(p);
  check(h.top === 2 && h.inside, `${stage}: 대장 둘이면 줄 둘`, JSON.stringify([h.top, h.text]));
  if (h.top === 2) {
    await p.evaluate(() => window.__pop.slayBoss(0));
    await heal(p, 150);
    const mid = await hud(p);
    await heal(p, 2000);
    h = await hud(p);
    check(h.top === 1 && h.inside && mid.ghost === 1 && h.ghost === 0, `${stage}: 하나가 쓰러지면 그 줄만 부서지고 남은 줄이 자리를 잡는다`, JSON.stringify([mid.ghost, h.top, h.ghost, h.inside]));
    await p.evaluate(() => window.__pop.slayBoss(0));
    await heal(p, 2000);
    h = await hud(p);
    check(h.top === 0 && h.ghost === 0, `${stage}: 둘 다 쓰러지면 줄이 없다`, JSON.stringify([h.top, h.ghost]));
  }
  await p.context().close();
}

// ── 대장전에서 나가 바로 새 판, 닫고 이어 하기 (진짜 판)
for (const stage of [5, 10, 15]) {
  let p = await open();
  await p.locator("#overlay .btn.start").click();
  await p.locator("#overlay .char:not(.locked)").first().click();
  await p.waitForTimeout(1500);
  for (let i = 0; i < 40 && (await p.evaluate(() => window.__pop.peek().screen)) === "play"; i++) {
    await p.evaluate(() => window.__pop.win());
    await p.waitForTimeout(600);
  }
  const first = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), K));
  delete first.live;
  first.resume.run.stageIndex = stage - 2;
  await p.context().close();
  p = await open("", first);
  await p.locator('#overlay button[data-act="continue"]').click();
  await p.waitForTimeout(500);
  await p.locator('#overlay button[data-act="next-stage"]').click();
  await p.waitForTimeout(800);
  await toBoss(p, bossAt(stage));
  await p.evaluate(() => window.__pop.bossHp(0.4));
  await heal(p, 1500);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  const before = await hud(p);
  await p.evaluate(() => dispatchEvent(new Event("pagehide")));
  const kept = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), K));
  await p.context().close();
  p = await open("", kept);
  await p.locator('#overlay button[data-act="continue"]').click();
  await p.waitForTimeout(2000);
  const after = await hud(p);
  const same = after.top === before.top && after.marks === before.marks && after.guard === before.guard && Math.abs((after.fill[0] ?? -9) - (before.fill[0] ?? 9)) <= 1 && after.trail[0] === after.fill[0];
  check(before.top === 1 && same, `${stage}: 닫고 이어 해도 줄·눈금·빗금이 같다`, JSON.stringify([before, after].map((h) => [h.top, h.marks, h.guard, h.fill[0], h.trail[0]])));
  // 이어 한 대장전에서 그만두고 바로 다시
  await p.locator('#overlay button[data-act="give-up"]').click();
  await p.locator('#overlay button[data-act="quit-yes"]').click();
  await p.waitForSelector(".result-head", { timeout: 20000 });
  await p.waitForTimeout(800);
  // 새 판의 첫 프레임부터 지켜본다
  await p.evaluate(() => {
    window.__stale = 0;
    const look = () => {
      const h = document.getElementById("hud");
      if (window.__pop.peek().screen === "play" && !h.hidden && h.querySelector(".bar.boss, .boss-ghost")) window.__stale++;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.keyboard.press("KeyR");
  await p.waitForTimeout(1500);
  const stale = await p.evaluate(() => window.__stale);
  const h = await hud(p);
  check(h.top === 0 && h.bottom === 0 && stale === 0, `${stage}: 바로 다시 한 새 판에 대장 줄이 한 프레임도 안 남는다`, `${stale}프레임`);
  await p.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
