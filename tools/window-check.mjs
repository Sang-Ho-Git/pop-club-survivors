/**
 * 큰 화면과 판 도중의 창 크기 바꿈:
 * 1) 창 크기마다 캔버스 해상도·바닥 그림 크기·프레임 간격(GPU 없이), 주인공이 화면의 어디에 있는지
 * 2) 판 도중에 창 크기를 빠르게 40번 바꿀 때 가장 긴 프레임과 그 뒤의 상태
 *   npm run build:web && node tools/window-check.mjs
 * 오류가 나거나, 바꾼 뒤 캔버스가 창을 채우지 않거나 판이 멈추면 종료 코드 1.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = new URL("../dist/pop-club-survivors.html", import.meta.url).href;
const browser = await chromium.launch();
let bad = 0;
const errors = [];

async function open(w, h, dpr = 1, stage = 13) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: "ko-KR" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // 바닥을 새로 칠하는 일(큰 캔버스를 만든다)을 센다
  await p.addInitScript(() => {
    window.__floors = [];
    const make = document.createElement.bind(document);
    document.createElement = (tag, ...a) => {
      const e = make(tag, ...a);
      if (String(tag).toLowerCase() === "canvas")
        queueMicrotask(() => e.width * e.height > 1e6 && e.id !== "game" && window.__floors.push(`${e.width}x${e.height}`));
      return e;
    };
  });
  await p.goto(`${url}#auto-olly-s${stage}-god-x1-nonews`);
  await p.waitForFunction(() => window.__pop.screen === "play");
  await p.waitForTimeout(5000);
  return { ctx, p };
}
const frames = (p, ms) =>
  p.evaluate(
    (span) =>
      new Promise((done) => {
        const d = [];
        let last = 0;
        let t0 = 0;
        const f = (t) => {
          if (!t0) t0 = t;
          if (last) d.push(t - last);
          last = t;
          if (t - t0 < span) requestAnimationFrame(f);
          else {
            d.sort((a, b) => a - b);
            done({ mid: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: Math.round(d.at(-1)), stall: Math.round(d.reduce((a, x) => a + Math.max(0, x - 1000 / 60), 0)) });
          }
        };
        requestAnimationFrame(f);
      }),
    ms,
  );

console.log("| 창(CSS)·배율 | 캔버스 | 프레임 중앙/95%(ms) | 바닥 그림 | 주인공 자리(화면 비율) |\n|---|---|---|---|---|");
for (const [w, h, dpr] of [[1280, 720, 1], [1280, 800, 1], [2560, 1440, 1], [3840, 2160, 1], [2560, 1440, 1.5], [3440, 1440, 1], [960, 1080, 1]]) {
  const { ctx, p } = await open(w, h, dpr);
  await p.waitForTimeout(6000); // 해상도를 낮추는 기계라면 그 뒤의 값
  const f = await frames(p, 6000);
  const s = await p.evaluate(() => ({ cw: document.querySelector("#game").width, ch: document.querySelector("#game").height, floors: window.__floors, hx: window.__pop.shot?.hx, hy: window.__pop.shot?.hy }));
  console.log(`| ${w}×${h} ×${dpr} | ${s.cw}×${s.ch} | ${f.mid} / ${f.p95} | ${s.floors.join(", ")} | ${s.hx?.toFixed(2)}, ${s.hy?.toFixed(2)} |`);
  await ctx.close();
}

console.log("\n판 도중 창 크기 40번 (80ms 간격)");
for (const [name, sizes] of [
  ["끌어 키우기(1280→3200)", Array.from({ length: 40 }, (_, i) => [1280 + i * 48, 720 + i * 27])],
  ["오락가락", Array.from({ length: 40 }, (_, i) => (i % 2 ? [2560, 1440] : [960, 540]))],
]) {
  const { ctx, p } = await open(1280, 720);
  await p.evaluate(() => (window.__floors.length = 0));
  const t0 = await p.evaluate(() => window.__pop.time);
  const watching = frames(p, 8000);
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(80);
  }
  const f = await watching;
  await p.waitForTimeout(1500);
  const s = await p.evaluate(() => {
    const c = document.querySelector("#game");
    return { fills: Math.abs(c.clientWidth - innerWidth) <= 1 && Math.abs(c.clientHeight - innerHeight) <= 1, ratio: c.width / c.clientWidth, floors: window.__floors.length, time: window.__pop.time };
  });
  const ok = s.fills && s.time > t0 + 3;
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}: 늦어진 시간 합 ${f.stall}ms/8초 · 가장 긴 프레임 ${f.max}ms (95% ${f.p95}ms) · 새로 칠한 바닥 ${s.floors}번 · 창을 채움 ${s.fills} · 판 시각 ${t0.toFixed(1)}→${s.time.toFixed(1)}`);
  await ctx.close();
}
if (errors.length) (bad++, console.log(`오류: ${errors.slice(0, 3).join(" | ")}`));
await browser.close();
process.exit(bad ? 1 : 0);
