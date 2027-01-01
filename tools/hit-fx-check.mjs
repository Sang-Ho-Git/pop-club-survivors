/**
 * 맞는 순간의 표시(흰 번쩍임·붉은 가장자리)가 쌓이거나 남지 않는지, 움직임 줄이기 × 효과 줄이기 × 화면 흔들림 여덟 가지에서 맞게 나오는지.
 * 캔버스에 칠하는 색을 가로채 프레임마다 센다.
 *   npm run build:web && node tools/hit-fx-check.mjs
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};

async function one({ reduced, low, shake }, stage) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR", reducedMotion: reduced ? "reduce" : "no-preference" });
  await context.addInitScript(([low, shake]) => {
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    localStorage.setItem("pop-club-survivors-effects", low ? "on" : "off");
    localStorage.setItem("pop-club-survivors-shake", shake ? "on" : "off");
    const now = (window.__now = { grad: [], band: 0, white: 0 });
    const stop = CanvasGradient.prototype.addColorStop;
    CanvasGradient.prototype.addColorStop = function (at, color) {
      const m = /^rgba\(255,40,70,([\d.]+)\)$/.exec(color);
      if (m && at === 1) now.grad.push(Number(m[1]));
      return stop.call(this, at, color);
    };
    for (const [prop, see] of [["strokeStyle", (v) => typeof v === "string" && v.startsWith("rgba(255, 50, 80") ? now.band++ : typeof v === "string" && v.startsWith("rgba(255,50,80") && now.band++], ["globalAlpha", (v) => Math.abs(v - 0.92) < 1e-6 && now.white++]]) {
      const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, prop);
      Object.defineProperty(CanvasRenderingContext2D.prototype, prop, { ...d, set(v) { see(v); d.set.call(this, v); } });
    }
    window.__frames = [];
    const loop = () => {
      window.__frames.push({ t: performance.now(), n: now.grad.length, a: Math.max(0, ...now.grad), band: now.band, white: now.white });
      now.grad = [];
      now.band = now.white = 0;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, [low, shake]);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}#stage${stage}`);
  await p.waitForFunction(() => window.__pop?.peek().screen === "play", null, { timeout: 20000 });
  /** sec초 동안의 프레임. 체력을 채우고 레벨업 카드는 넘긴다 */
  let held = null;
  const watch = async (sec, play = true) => {
    await p.evaluate(() => (window.__frames = []));
    for (const end = Date.now() + sec * 1000; Date.now() < end; await p.waitForTimeout(200)) {
      if (!play) continue;
      await p.evaluate(() => window.__pop.heal());
      // 가만히 서 있으면 무기가 다 터뜨려 한 번도 안 맞는 판이 있다: 네 방향으로 돌아다닌다
      const key = "dsaw"[Math.floor(Date.now() / 1500) % 4];
      if (key !== held) {
        if (held) await p.keyboard.up(held);
        await p.keyboard.down((held = key));
      }
      if (await p.evaluate(() => window.__pop.peek().choice)) await p.keyboard.press("Digit1");
    }
    return p.evaluate(() => window.__frames);
  };
  // 방울에 부딪칠 때까지 돌아다닌다
  let f = [];
  const hit = (x) => x.n > 0 || x.band > 0;
  for (let i = 0; i < 15 && f.filter(hit).length < 40; i++) f = f.concat(await watch(3));
  const longest = (test) => {
    let best = 0;
    let from = null;
    for (const x of f) {
      if (!test(x)) from = null;
      else best = Math.max(best, x.t - (from ??= x.t));
    }
    return best;
  };
  const r = {
    at: await p.evaluate(() => { const s = window.__pop.peek(); return `${s.screen} ${s.paused ? "멈춤" : ""} ${s.choice ? "카드" : ""} ${Math.round(s.time ?? 0)}초 프레임`; }) + ` ${f.length}`,
    hits: f.filter(hit).length,
    grad: f.filter((x) => x.n > 0).length,
    band: f.filter((x) => x.band > 0).length,
    stack: Math.max(0, ...f.map((x) => Math.max(x.n, x.band))),
    alpha: Math.max(0, ...f.map((x) => x.a)),
    white: f.filter((x) => x.white > 0).length,
    redMs: Math.round(longest(hit)),
    whiteMs: Math.round(longest((x) => x.white > 0)),
  };
  // 일시정지·창 가림 뒤에 남지 않는다
  if (held) await p.keyboard.up(held);
  held = null;
  await p.keyboard.press("Escape");
  await p.waitForTimeout(600);
  r.paused = (await watch(1.5, false)).filter((x) => hit(x) || x.white > 0).length;
  await p.keyboard.press("Escape");
  await watch(2);
  const hide = (on) => p.evaluate((on) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
    document.dispatchEvent(new Event("visibilitychange"));
  }, on);
  await hide(true);
  await p.waitForTimeout(600);
  r.hidden = (await watch(1.5, false)).filter((x) => hit(x) || x.white > 0).length;
  await hide(false);
  await context.close();
  return r;
}

for (const reduced of [false, true])
  for (const low of [false, true])
    for (const shake of [true, false]) {
      const name = `움직임 ${reduced ? "줄임" : "보통"} · 효과 ${low ? "줄임" : "보통"} · 흔들림 ${shake ? "켬" : "끔"}`;
      // 판에 따라 무기가 다 막아 한 번도 안 맞기도 한다: 그러면 다른 스테이지의 새 판으로 다시 잰다
      let r;
      for (const stage of [9, 4, 12, 9]) {
        r = await one({ reduced, low, shake }, stage);
        if (r.hits >= 10) break;
      }
      const why = [];
      if (r.hits < 10) why.push(`맞은 프레임이 ${r.hits} (${r.at})`);
      if (r.stack > 1) why.push(`한 프레임에 ${r.stack}겹`);
      if (low ? r.grad > 0 || r.band === 0 : r.band > 0 || r.grad === 0) why.push(`띠 ${r.band}·그러데이션 ${r.grad}`);
      if (!low && r.alpha > (reduced ? 0.35 : 0.72) + 1e-3) why.push(`진하기 ${r.alpha}`);
      if (reduced || low ? r.white > 0 : r.white === 0) why.push(`흰 번쩍임 ${r.white}`);
      if (r.whiteMs > 100) why.push(`흰색이 ${r.whiteMs}ms`);
      if (r.paused || r.hidden) why.push(`일시정지 뒤 ${r.paused}·가린 뒤 ${r.hidden}`);
      check(why.length === 0, name, why.join(", ") || `붉음 최장 ${r.redMs}ms, 흼 최장 ${r.whiteMs}ms, 진하기 ${r.alpha || "-"}`);
    }

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
