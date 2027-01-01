/**
 * 소리의 값을 수로 남긴다 (소리를 손본 앞뒤를 같은 표로 견준다): 노드 수, 동시 발음, 팡 100개가 한꺼번에일 때,
 * 부르는 데 드는 주 스레드 시간(보통·CPU 4배 감속), 오디오 스레드 부하, 판 안 프레임(소리 켬·끔). 점검이 아니라 재기다.
 *   npm run build:web && node tools/audio-baseline.mjs [--game-repeat 3]
 * --game-repeat N: 판 안 프레임만 소리 켬·끔을 번갈아 N번씩 (봇 판은 판마다 달라 한 번으로는 못 가른다).
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = fileURLToPath(new URL("..", import.meta.url));
const code = (await build({ stdin: { contents: 'export * from "./web/audio.ts";', resolveDir: root }, bundle: true, write: false, format: "iife", globalName: "A" })).outputFiles[0].text;
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const count = () => {
  window.__made = {};
  window.__bytes = 0;
  const cb = BaseAudioContext.prototype.createBuffer;
  BaseAudioContext.prototype.createBuffer = function (ch, len, rate) {
    window.__bytes += ch * len * 4;
    return cb.call(this, ch, len, rate);
  };
  for (const f of Object.getOwnPropertyNames(BaseAudioContext.prototype).filter((n) => n.startsWith("create"))) {
    const real = BaseAudioContext.prototype[f];
    BaseAudioContext.prototype[f] = function (...a) {
      window.__made[f] = (window.__made[f] ?? 0) + 1;
      return real.apply(this, a);
    };
  }
};

async function bench(throttle) {
  const context = await browser.newContext();
  await context.addInitScript(count);
  const p = await context.newPage();
  const cdp = await context.newCDPSession(p);
  const contexts = [];
  cdp.on("WebAudio.contextCreated", (e) => contexts.push(e.context.contextId));
  await cdp.send("WebAudio.enable");
  await p.setContent("<!doctype html><body></body>");
  await p.addScriptTag({ content: code });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  // 소리를 처음 연 뒤 8초: 미리 굽는 소리가 주 스레드를 붙잡는 시간과 버퍼 크기
  const warm = await p.evaluate(async () => {
    const long = [];
    new PerformanceObserver((l) => long.push(...l.getEntries().map((e) => e.duration))).observe({ entryTypes: ["longtask"] });
    const t = performance.now();
    A.unlock();
    const open = performance.now() - t;
    A.setVolume("sfx", 1);
    A.setVolume("music", 0);
    await new Promise((r) => setTimeout(r, 8000));
    return { open: +open.toFixed(0), n: long.length, max: Math.round(Math.max(0, ...long)), sum: Math.round(long.reduce((a, b) => a + b, 0)), mb: +(window.__bytes / 1e6).toFixed(2) };
  });
  const made = () => p.evaluate(() => Object.values(window.__made).reduce((a, b) => a + b, 0));

  const burst = await p.evaluate(async () => {
    const before = Object.values(window.__made).reduce((a, b) => a + b, 0);
    const t = performance.now();
    for (let i = 0; i < 100; i++) A.sfx.pop(3 + (i % 6), i % 12);
    const ms = performance.now() - t;
    return { ms: +ms.toFixed(2), voices: A.voiceCount(), nodes: Object.values(window.__made).reduce((a, b) => a + b, 0) - before };
  });
  await p.waitForTimeout(1000);
  // 팡 한 번을 부르는 데 드는 시간 (간격 제한에 안 걸리게 띄어서)
  const call = await p.evaluate(async () => {
    const all = [];
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 40));
      const t = performance.now();
      A.sfx.pop(3 + (i % 6), i % 12);
      all.push(performance.now() - t);
    }
    all.sort((a, b) => a - b);
    return { p50: +all[30].toFixed(2), p95: +all[57].toFixed(2) };
  });
  await p.waitForTimeout(1000);
  // 몰아치기 10초: 모든 효과음을 쉬지 않고 부른다
  const beforeLoad = await made();
  const loading = p.evaluate(async () => {
    const names = Object.keys(A.sfx);
    let peak = 0;
    let ms = 0;
    const gaps = [];
    let last = 0;
    const end = performance.now() + 10000;
    await new Promise((done) => {
      const loop = (ts) => {
        if (last) gaps.push(ts - last);
        last = ts;
        const t = performance.now();
        for (const n of names) {
          try {
            n === "pop" ? A.sfx.pop(3 + Math.floor(Math.random() * 6), Math.floor(Math.random() * 12)) : A.sfx[n](1, 1);
          } catch { /* 인자가 다른 것 */ }
        }
        ms += performance.now() - t;
        peak = Math.max(peak, A.voiceCount());
        performance.now() < end ? requestAnimationFrame(loop) : done();
      };
      requestAnimationFrame(loop);
    });
    gaps.sort((a, b) => a - b);
    return { names: names.length, peak, perFrame: +(ms / gaps.length).toFixed(2), gap99: +gaps[Math.floor(gaps.length * 0.99)].toFixed(1), over34: gaps.filter((g) => g > 34).length };
  });
  const load = [];
  for (let i = 0; i < 9; i++) {
    await p.waitForTimeout(1000);
    for (const contextId of contexts) load.push((await cdp.send("WebAudio.getRealtimeData", { contextId })).realtimeData.renderCapacity);
  }
  const sustained = await loading;
  sustained.nodesPerSec = Math.round(((await made()) - beforeLoad) / 10);
  sustained.audioLoad = load.length ? +(Math.max(...load) * 100).toFixed(1) : null;
  await context.close();
  return { warm, burst, call, sustained };
}

async function inGame(throttle, mute) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript(count);
  await context.addInitScript((mute) => {
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    if (mute) localStorage.setItem("pop-club-survivors-mute", "1");
  }, mute);
  const p = await context.newPage();
  const cdp = await context.newCDPSession(p);
  await p.goto(`file://${root}dist/pop-club-survivors.html#auto-olly-s15-god-human-x1`);
  await p.waitForTimeout(1500);
  await p.keyboard.press("Shift");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { window.__made = {}; window.__pop.perfReset(); });
  await p.waitForTimeout(30000);
  const r = await p.evaluate(() => {
    const g = [...window.__pop.perf.gaps].sort((a, b) => a - b);
    const q = (f) => +(g[Math.floor((g.length - 1) * f)] ?? 0).toFixed(1);
    return { frames: g.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), over34: g.filter((x) => x > 34).length, nodes: Object.values(window.__made).reduce((a, b) => a + b, 0) };
  });
  await context.close();
  return r;
}

const REPEAT = Number(process.argv[process.argv.indexOf("--game-repeat") + 1] || 0) * (process.argv.includes("--game-repeat") ? 1 : 0);
if (REPEAT) {
  console.log("| 감속 | 소리 | 34ms 넘은 프레임 (판마다) | 가운데 | 그린 프레임 가운데 |\n| --- | --- | --- | --- | --- |");
  const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  for (const t of [1, 2, 4]) {
    const got = { false: [], true: [] };
    for (let i = 0; i < REPEAT; i++) for (const mute of [false, true]) got[mute].push(await inGame(t, mute));
    for (const mute of [false, true]) console.log(`| ${t}배 | ${mute ? "끔" : "켬"} | ${got[mute].map((r) => r.over34).join(", ")} | ${mid(got[mute].map((r) => r.over34))} | ${mid(got[mute].map((r) => r.frames))} |`);
  }
} else {
console.log("| 잰 것 | 보통 | CPU 4배 감속 |\n| --- | --- | --- |");
const [a, b] = [await bench(1), await bench(4)];
const row = (name, f) => console.log(`| ${name} | ${f(a)} | ${f(b)} |`);
row("소리를 처음 열 때: 여는 데 ms / 긴 작업 수 · 최장 ms · 합 ms", (x) => `${x.warm.open} / ${x.warm.n} · ${x.warm.max} · ${x.warm.sum}`);
row("처음 8초에 만든 오디오 버퍼 MB", (x) => x.warm.mb);
row("팡 100번을 한 틱에: 새 노드 / 울리는 소리 / 걸린 ms", (x) => `${x.burst.nodes} / ${x.burst.voices} / ${x.burst.ms}`);
row("팡 한 번 부르는 시간 ms (중앙 / 95%)", (x) => `${x.call.p50} / ${x.call.p95}`);
row("몰아치기: 동시 발음 최고 (상한 32)", (x) => x.sustained.peak);
row("몰아치기: 초당 새 노드", (x) => x.sustained.nodesPerSec);
row("몰아치기: 프레임마다 소리 부르는 ms", (x) => x.sustained.perFrame);
row("몰아치기: 프레임 간격 99% ms / 34ms 넘음", (x) => `${x.sustained.gap99} / ${x.sustained.over34}`);
row("몰아치기: 오디오 스레드 부하 최고 %", (x) => x.sustained.audioLoad ?? "못 잼");
const games = [];
for (const t of [1, 2, 3, 4]) for (const mute of [false, true]) games.push([t, mute, await inGame(t, mute)]);
console.log("\n| 15스테이지 30초 (봇, x1) | 프레임 | 간격 50/95/99% ms | 34ms 넘음 | 새 오디오 노드 |\n| --- | --- | --- | --- | --- |");
for (const [t, mute, r] of games) console.log(`| ${t > 1 ? `${t}배 감속` : "보통"} · 소리 ${mute ? "끔" : "켬"} | ${r.frames} | ${r.p50} / ${r.p95} / ${r.p99} | ${r.over34} | ${r.nodes} |`);
}
await browser.close();
