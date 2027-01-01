/** 촬영용 페이지를 연다 (찾기·찍기가 함께 쓴다) */
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildGame, GAME } from "./build.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const base = JSON.parse(read("../saves/meta2500.json"));
const everyone = Object.keys(JSON.parse(read("../../data/characters.json")));
/** 판 장면의 세이브: 영구 강화가 없어 방울이 쌓인다 */
export const PLAIN = { ...base, meta: {}, coins: 0 };
/** 메뉴 장면의 세이브: 친구 스무 명이 모두 열려 있다 */
export const FULL = { ...base, unlocked: everyone, wins: Math.max(4, base.wins ?? 0), bestStage: 15, guides: everyone };

export const launch = () => chromium.launch({ args: ["--disable-lcd-text", "--force-color-profile=srgb"] });
export async function open(browser, { lang = "ko", save = PLAIN, dpr = 1, rebuild = false } = {}) {
  if (rebuild || !existsSync(GAME)) await buildGame();
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dpr, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript((s) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    localStorage.setItem("pop-club-survivors-effects", "off");
  }, JSON.stringify(save));
  await ctx.addInitScript({ path: fileURLToPath(new URL("./page.js", import.meta.url)) });
  const p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  await p.goto(`file://${GAME}`);
  // 그림이 다 풀릴 때까지 (진짜 시간)
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { polling: 100 }).catch(() => {});
  if (p.errors.length) throw new Error(p.errors.join("\n"));
  await p.evaluate(async () => { await window.__pop.art?.(); await document.fonts.ready; });
  return p;
}
/** n프레임 넘긴다. blind면 그리지 않는다 */
export const go = (p, n, blind = false) => p.evaluate(([n, blind]) => { window.__blind = blind; for (let i = 0; i < n; i++) window.__go(1000 / 60, !blind || i === n - 1); }, [n, blind]);
