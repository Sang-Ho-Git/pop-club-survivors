/**
 * 배경 음악이 상태가 바뀔 때 끊기거나 겹치거나 앞 상태가 남지 않는지, 끄면 만들지 않는지.
 * 효과음 크기를 0으로 두면 새로 시작하는 소리는 모두 음악이다. 먹먹함은 저역 통과의 높이로, 심장 소리는 빠르기 0.62인 북으로 본다.
 *   npm run build:web && node tools/music-check.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 10 });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};

async function open({ hash = "", sfx = 0, music = 0.5, mute = false, desktop = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript(([save, vol, mute, desktop]) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", save);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    localStorage.setItem("pop-club-survivors-volume", vol);
    if (mute) localStorage.setItem("pop-club-survivors-mute", "1");
    if (desktop) window.popDesktop = { initialSave: null, saveWritten() {}, achieve() {}, quit() {}, backupBroken() {}, toggleFullscreen() {}, isFullscreen: () => false, onFocus: (f) => (window.__focus = f), onMinimize() {}, onFullscreen() {} };
    window.__starts = [];
    window.__nodes = 0;
    window.__lows = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      window.__starts.push({ at: performance.now(), rate: this.playbackRate.value });
      window.__ac = this.context;
      return start.apply(this, a);
    };
    for (const f of ["createBufferSource", "createOscillator"]) {
      const real = BaseAudioContext.prototype[f];
      BaseAudioContext.prototype[f] = function (...a) { window.__nodes++; return real.apply(this, a); };
    }
    const biquad = BaseAudioContext.prototype.createBiquadFilter;
    BaseAudioContext.prototype.createBiquadFilter = function (...a) {
      const f = biquad.apply(this, a);
      window.__lows.push(f);
      return f;
    };
  }, [save, JSON.stringify({ sfx, music }), mute, desktop]);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}${hash}`);
  await p.waitForTimeout(500);
  await p.keyboard.press("Shift");
  await p.waitForTimeout(1500);
  return p;
}
/** ms 동안 새로 시작한 음악 소리 수, 심장 소리 수, 그 끝의 먹먹함(저역 통과 Hz) */
const listen = (p, ms = 2500) =>
  p.evaluate(async (ms) => {
    window.__starts = [];
    for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 100))) window.__pop?.heal && window.__keep && window.__pop.heal();
    return { n: window.__starts.length, heart: window.__starts.filter((s) => Math.abs(s.rate - 0.62) < 1e-3).length, low: Math.round(window.__lows[0]?.frequency.value ?? 0) };
  }, ms);
const show = (r) => `소리 ${r.n}, 심장 ${r.heart}, ${r.low}Hz`;
/** 결과 창이 뜰 때까지 쓰러뜨린다 (부활이 남아 있으면 한 번으로 안 끝난다) */
async function die(p) {
  for (let i = 0; i < 20 && !(await p.locator(".result-head").count()); i++) {
    await p.evaluate(() => window.__pop.fall());
    await p.waitForTimeout(1000);
  }
  await p.waitForSelector(".result-head", { timeout: 20000 });
}

// ── 상태 전환
const p = await open({ hash: "#stage1" });
await p.evaluate(() => (window.__keep = true));
let r = await listen(p);
const base = r.n;
check(r.n > 5 && r.low > 10000, "판에서 음악이 난다", show(r));
await p.keyboard.press("Escape");
await p.waitForTimeout(1500);
r = await listen(p);
check(r.n > 0 && r.low < 3000, "일시정지: 먹먹하게 이어진다", show(r));
await p.keyboard.press("Escape");
await p.waitForTimeout(2500);
r = await listen(p);
check(r.n > 5 && r.low > 10000, "재개: 다시 또렷하다", show(r));
await p.evaluate(() => window.__pop.xp(900));
await p.waitForSelector("#overlay .card", { timeout: 9000 });
r = await listen(p);
check(r.n > 0 && r.n < base * 2, "레벨업 카드: 끊기지도 겹치지도 않는다", show(r));
for (let i = 0; i < 60 && (await p.evaluate(() => window.__pop.peek().choice)); i++) {
  await p.keyboard.press("Digit1");
  await p.waitForTimeout(700);
}

// 가리기(브라우저 탭): 멈추고, 돌아오면 밀린 것이 몰리지 않고 이어진다
const hide = (on) => p.evaluate((on) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
  document.dispatchEvent(new Event("visibilitychange"));
}, on);
await hide(true);
await p.waitForTimeout(500);
r = await listen(p, 2000);
check(r.n === 0, "창을 가리면 새 소리가 없다", show(r));
await hide(false);
r = await listen(p, 600);
check(r.n < base, "돌아온 순간 밀린 소리가 몰리지 않는다", show(r));
if (await p.evaluate(() => window.__pop.peek().paused)) await p.keyboard.press("Escape");
await p.waitForTimeout(2000);
r = await listen(p);
check(r.n > 5 && r.n < base * 2, "돌아오면 이어진다 (한 겹)", show(r));

// 상점 → 다음 스테이지
await p.evaluate(() => (window.__keep = false));
await p.evaluate(() => window.__pop.win(true));
await p.waitForFunction(() => window.__pop.peek().screen === "shop", null, { timeout: 30000 });
await p.waitForTimeout(2500);
r = await listen(p);
check(r.n > 0 && r.heart === 0 && r.low > 10000, "상점: 곡이 나고 판의 형편이 남지 않는다", show(r));
await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((b) => b.dataset.act === "next-stage")?.click());
await p.waitForTimeout(2500);
await p.evaluate(() => (window.__keep = true));
r = await listen(p);
check(r.n > 5, "다음 스테이지: 음악이 난다", show(r));

// 체력이 없는 채로 쓰러지면 결과의 곡에 심장 소리가 남지 않는다
await p.evaluate(() => (window.__keep = false));
await die(p);
await p.waitForTimeout(3000);
r = await listen(p, 4000);
check(r.n > 0 && r.heart === 0 && r.low > 10000, "결과(쓰러짐): 곡이 나고 심장 소리·먹먹함이 남지 않는다", show(r));
await p.context().close();

// 징글이 끝나기 전에 바로 다시 해도 새 판의 음악이 곧 난다
const q = await open({ hash: "#stage1" });
await die(q);
await q.waitForTimeout(700);
await q.locator('#overlay button[data-act="select"]').click();
await q.locator("#overlay .char:not(.locked)").first().click();
if (await q.locator('#overlay button[data-act="discard"]').count()) await q.locator('#overlay button[data-act="discard"]').click();
await q.waitForFunction(() => window.__pop.peek().screen === "play", null, { timeout: 5000 });
r = await listen(q, 900);
check(r.n > 0, "결과에서 바로 다시: 1초 안에 음악이 난다", show(r));
await q.context().close();

// 데스크톱: 다른 창으로 갔다 오기
const d = await open({ hash: "#stage1", desktop: true });
await d.evaluate(() => window.__focus(false));
await d.waitForTimeout(500);
r = await listen(d, 1500);
check(r.n === 0, "데스크톱에서 다른 창으로 가면 멈춘다", show(r));
await d.evaluate(() => window.__focus(true));
await d.waitForTimeout(1500);
r = await listen(d);
check(r.n > 0 && r.n < base * 2, "돌아오면 이어진다", show(r));
await d.context().close();

// ── 대장·엘리트 스테이지: 등장부터 격파까지 끊기지도 겹치지도 않는다
for (const stage of [5, 10]) {
  const s = await open({ hash: `#stage${stage}` });
  await s.evaluate(() => (window.__keep = true));
  await s.waitForTimeout(6000);
  r = await listen(s);
  check(r.n > 5 && r.n < base * 2.5, `${stage}스테이지: 음악이 난다`, show(r));
  await s.evaluate(() => (window.__keep = false));
  // 대장 스테이지는 상자·진화 창이 먼저 뜬다: 상점이 될 때까지 넘긴다
  for (let i = 0; i < 40 && (await s.evaluate(() => window.__pop.peek().screen)) === "play"; i++) {
    await s.evaluate(() => {
      const b = document.querySelector("#overlay:not([hidden]) button:not(:disabled):not(.later)");
      b ? b.click() : window.__pop.win(true);
    });
    await s.waitForTimeout(1000);
  }
  const at = await s.evaluate(() => window.__pop.peek().screen);
  check(at !== "play", `${stage}스테이지를 넘겼다`, at);
  await s.waitForTimeout(3000);
  r = await listen(s);
  check(r.n > 0 && r.heart === 0 && r.low > 10000, `${stage}스테이지를 넘긴 뒤: 상점 곡`, show(r));
  await s.context().close();
}

// ── 끄면 만들지 않는다
for (const [name, opt] of [["소리 끔", { sfx: 0.7, mute: true }], ["음량 0", { sfx: 0, music: 0 }], ["음악만 끔 (타이틀)", { sfx: 0.7, music: 0 }]]) {
  const m = await open(opt);
  await m.evaluate(() => (window.__nodes = 0));
  await m.waitForTimeout(3000);
  const n = await m.evaluate(() => window.__nodes);
  check(n === 0, `${name}: 3초 동안 소리 노드를 안 만든다`, `${n}`);
  await m.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
