/**
 * 판 안 표시가 '첫 그림'부터 맞는지: 폭·높이를 너무 일찍 재서 접는 버그는 가끔만 나고, 잠시 뒤에 재면 안 보인다.
 * 무기 1·3·6개로 새 판 시작·상점에서 다음 스테이지·이어 하기 직후의 첫 0.6초를 프레임마다 보고,
 * 창 크기 신호로 다시 재게 한 것과 무기 이름·빽빽한 배치가 같은지 견준다. 무기 셋까지는 이름이 꼭 있어야 한다.
 * 결과 창도 처음 접힌 모양과 다시 잰 모양이 같은지 본다.
 *   npm run build:web && node tools/hud-check.mjs [빌드 html] [--times 5] [--sizes 1280x720,1280x800] [--langs ko,en]
 * 다른 것이 하나라도 있으면 종료 코드 1.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2);
const take = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : fallback;
};
const times = Number(take("times", "5"));
const sizes = take("sizes", "1280x720").split(",").map((s) => s.split("x").map(Number));
const langs = take("langs", "ko,en").split(",");
const html = args[0] ? resolve(args[0]) : fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const save = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), runs: 10 };
const KEY = "pop-club-survivors-save-v1";
const MORE = ["kick", "lasso", "magnet_totem", "reflect_wall", "whirlwind"];

const browser = await chromium.launch();
let bad = 0;
let seen = 0;
const count = {};
const fail = (text) => (bad++, console.log(`✗ ${text}`));

/** sel을 누르고 첫 0.6초 동안 보인 무기 줄의 모양들 (누르기 전에 있던 줄은 지우고 본다) */
const firstLook = (p, sel) =>
  p.evaluate(async (sel) => {
    document.querySelector("#hud .weapons")?.remove();
    document.querySelector(sel).click();
    const out = new Set();
    let from = 0;
    // 판이 보이기 시작한 때부터 0.6초 (기다리는 것은 5초까지)
    for (const t0 = performance.now(); performance.now() - t0 < 5000 && (!from || performance.now() - from < 600); await new Promise((r) => requestAnimationFrame(r))) {
      const ws = document.querySelector("#hud .weapons");
      if (document.querySelector("#hud").hidden || !ws) continue;
      from ||= performance.now();
      out.add(`${ws.classList.contains("tight") ? "[빽빽] " : ""}${[...ws.querySelectorAll(".wname")].map((e) => e.textContent || "·").join(", ")}`);
    }
    return [...out];
  }, sel);
const again = async (p) => {
  await p.evaluate(() => dispatchEvent(new Event("resize")));
  await p.waitForTimeout(250);
  return p.evaluate(() => {
    const ws = document.querySelector("#hud .weapons");
    return ws ? `${ws.classList.contains("tight") ? "[빽빽] " : ""}${[...ws.querySelectorAll(".wname")].map((e) => e.textContent || "·").join(", ")}` : "";
  });
};
const compare = async (p, where, n, look) => {
  const ref = await again(p);
  seen++;
  count[where] = (count[where] ?? 0) + 1;
  const names = ref.split(", ");
  if (!look.length || look.some((x) => x !== ref)) fail(`${where} · 무기 ${n}: 처음 "${look.join('" → "') || "안 보임"}", 다시 재면 "${ref}"`);
  else if (names.length !== n) fail(`${where} · 무기 ${n}개여야 하는데 ${names.length}개: "${ref}"`);
  else if (n <= 3 && ref.includes("·")) fail(`${where} · 무기 ${n}: 이름이 빠졌다 "${ref}"`);
};
/** 판이면 이기고 메뉴면 첫 단추를 눌러 상점까지 */
const toShop = async (p) => {
  for (let i = 0; i < 60; i++) {
    const at = await p.evaluate(() => {
      const o = document.querySelector("#overlay");
      if (o.querySelector('[data-act="next-stage"]')) return "shop";
      if (o.hidden) __pop.win();
      else [...o.querySelectorAll("button")].find((x) => !x.disabled && !x.classList.contains("later"))?.click();
      return "";
    });
    if (at) return true;
    await p.waitForTimeout(250);
  }
  return false;
};

async function run([lang, [width, height], n]) {
  const tag = `${lang} ${width}×${height}`;
  for (let k = 0; k < times; k++) {
    const context = await browser.newContext({ viewport: { width, height }, locale: lang === "ko" ? "ko-KR" : "en-US" });
    const p = await context.newPage();
    p.on("pageerror", (e) => fail(`${tag} 오류: ${e}`));
    // 세이브는 한 번만 심고 다시 연다 (열 때마다 비었는지 보고 심으면 새로고침이 하던 판을 덮을 수 있다)
    await p.goto(`file://${html}`);
    await p.evaluate(([key, s]) => {
      localStorage.setItem(key, s);
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
    }, [KEY, JSON.stringify({ ...save, lang })]);
    await p.reload();
    await p.locator(".btn.start").click();
    await p.waitForSelector(".char:not(.locked)");
    const look = await firstLook(p, ".char:not(.locked)");
    if (n === 1) await compare(p, `${tag} 새 판`, 1, look);
    await p.evaluate((ids) => ids.forEach((id) => __pop.give(id, 3, "A")), MORE.slice(0, n - 1));
    await p.waitForTimeout(200);
    if (!(await toShop(p))) {
      fail(`${tag} 상점이 뜨지 않았다`);
      await context.close();
      continue;
    }
    await compare(p, `${tag} 상점에서 다음 스테이지`, n, await firstLook(p, '#overlay [data-act="next-stage"]'));
    // 멈춘 판에서 창을 닫았다 열어 이어 하기 (판 도중 저장이 없으면 상점으로 돌아간다)
    await p.keyboard.press("Escape");
    await p.waitForTimeout(150);
    await p.reload();
    if (!(await p.waitForSelector("#overlay .resume", { timeout: 5000 }).catch(() => null))) {
      fail(`${tag} · 무기 ${n}: 이어 하기가 뜨지 않았다 (${await p.evaluate(() => document.querySelector("#overlay").innerText.slice(0, 200).replaceAll("\n", " / "))}) 저장: ${await p.evaluate((k) => JSON.stringify(JSON.parse(localStorage.getItem(k)).resume ?? null).slice(0, 80), KEY)}`);
      await context.close();
      continue;
    }
    let resumed = await firstLook(p, "#overlay .resume");
    if (!resumed.length && (await p.$('#overlay [data-act="next-stage"]'))) resumed = await firstLook(p, '#overlay [data-act="next-stage"]');
    await compare(p, `${tag} 이어 하기`, n, resumed);
    // 쓰러진 판의 결과 창: 처음 접힌 모양 = 다시 잰 모양
    if (k === 0) {
      await p.evaluate(() => {
        for (const b of [document.querySelector('#overlay [data-act="resume"]')]) b?.click();
        __pop.fall();
      });
      await p.waitForSelector(".result-head", { timeout: 8000 }).catch(() => {});
      const shape = () => p.evaluate(() => {
        const q = document.querySelector("#overlay .panel");
        return q?.querySelector(".result-head") ? [...q.classList].filter((c) => c.startsWith("fit-")).join(" ") + ` 배율 ${q.style.zoom || 1}` : "결과 창 없음";
      });
      const a = await shape();
      await p.evaluate(() => dispatchEvent(new Event("resize")));
      await p.waitForTimeout(300);
      const b = await shape();
      seen++;
      if (a !== b || a === "결과 창 없음") fail(`${tag} 결과 창: 처음 "${a}", 다시 재면 "${b}"`);
    }
    await context.close();
  }
}
const jobs = langs.flatMap((l) => sizes.flatMap((s) => [1, 3, 6].map((n) => [l, s, n])));
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(run));
await browser.close();
for (const [k, v] of Object.entries(count)) console.log(`${k}: ${v}번`);
console.log(bad ? `어긋난 곳 ${bad} / ${seen}` : `모두 맞음 (${seen}번)`);
process.exit(bad ? 1 : 0);
