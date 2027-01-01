/**
 * 한 시간 실시간 한 판 (x1, 쓰러지지 않는 봇, 끝없는 밤, 소리 켬): 1분마다 메모리·DOM·오디오·프레임 간격을 적는다.
 *   npm run build:web && node tools/hour-soak.mjs [--minutes 60] [--char olly] [--out 폴더]
 * 메모리는 쓰레기 수거 뒤의 힙. 결과: <out>/report.md. 오류·멈춤이 있거나 힙·노드가 계속 늘면 종료 코드 1.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const MINUTES = Number(arg("minutes", "60"));
const CHAR = arg("char", "olly");
const OUT = resolve(arg("out", "hour-soak-out"));
mkdirSync(OUT, { recursive: true });
const url = new URL("../dist/pop-club-survivors.html", import.meta.url).href;

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
await ctx.addInitScript(() => {
  window.__made = 0;
  // 살아 있는 오디오 버퍼의 크기: JS 힙에 안 잡힌다. 수거된 것은 뺀다
  window.__buf = 0;
  const gone = new FinalizationRegistry((n) => (window.__buf -= n));
  const cb = BaseAudioContext.prototype.createBuffer;
  BaseAudioContext.prototype.createBuffer = function (ch, len, rate) {
    const b = cb.call(this, ch, len, rate);
    window.__buf += ch * len * 4;
    gone.register(b, ch * len * 4);
    return b;
  };
  for (const f of ["createOscillator", "createBufferSource"]) {
    const real = BaseAudioContext.prototype[f];
    BaseAudioContext.prototype[f] = function (...a) {
      window.__made++;
      return real.apply(this, a);
    };
  }
});
const p = await ctx.newPage();
const problems = [];
p.on("pageerror", (e) => problems.push(`화면 오류: ${e.message}`));
p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && problems.push(`콘솔 ${m.type()}: ${m.text()}`));
// -human: 사람 판처럼 효과음과 연출이 모두 돈다 (-rec를 붙이면 판을 스스로 시작하지 않는다)
await p.goto(`${url}#auto-${CHAR}-endless-god-human-x1`);
await p.waitForTimeout(1500);
await p.keyboard.press("Shift"); // 누름으로 소리를 연다
const cdp = await ctx.newCDPSession(p);
await cdp.send("Performance.enable");

const rows = [];
const began = Date.now();
let lastKey = "";
let since = Date.now();
for (let minute = 1; minute <= MINUTES; minute++) {
  while (Date.now() - began < minute * 60000) {
    await p.waitForTimeout(5000);
    const k = await p.evaluate(() => `${window.__pop.screen}|${window.__pop.stage}|${Math.round(window.__pop.time ?? 0)}|${document.querySelector("#overlay").textContent.slice(0, 60)}`);
    if (k !== lastKey) {
      lastKey = k;
      since = Date.now();
    } else if (Date.now() - since > 60000 && !k.startsWith("result")) {
      // 결과 화면에 머무는 것은 판이 끝난 것이다 (깊은 밤에는 체력을 프레임마다 채워도 쓰러진다)
      problems.push(`60초 멈춤 (${minute}분): ${k}`);
      since = Date.now();
    }
  }
  for (let i = 0; i < 2; i++) await cdp.send("HeapProfiler.collectGarbage");
  const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const s = await p.evaluate(() => {
    const g = [...window.__pop.perf.gaps].sort((a, b) => a - b);
    // 월드를 그리는 데 든 시간의 평균 (프레임 간격은 화면 주사율에 묶여 차이가 안 보인다)
    const draw = +(window.__pop.perf.draw / Math.max(1, window.__pop.perf.frames)).toFixed(2);
    window.__pop.perfReset();
    const at = (q) => +(g[Math.floor((g.length - 1) * q)] ?? 0).toFixed(1);
    return { stage: window.__pop.stage, screen: window.__pop.screen, enemies: window.__pop.enemies ?? 0, f50: at(0.5), f95: at(0.95), f99: at(0.99), over50: g.filter((x) => x > 50).length, frames: g.length, draw, buf: +(window.__buf / 1e6).toFixed(2), made: window.__made };
  });
  rows.push({ minute, heap: +(m.JSHeapUsedSize / 1e6).toFixed(1), dom: m.Nodes, listeners: m.JSEventListeners, audio: m.AudioHandlers, ...s });
  const table = ["| 분 | 스테이지 | 화면 | 방울 | 힙(MB) | DOM | 리스너 | 오디오 처리기 | 오디오 버퍼(MB) | 만든 소리(누적) | 그리기 ms | 프레임 간격 50/95/99%(ms) | 50ms 넘은 프레임 |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|", ...rows.map((r) => `| ${r.minute} | ${r.stage} | ${r.screen} | ${r.enemies} | ${r.heap} | ${r.dom} | ${r.listeners} | ${r.audio} | ${r.buf} | ${r.made} | ${r.draw} | ${r.f50} / ${r.f95} / ${r.f99} | ${r.over50} |`)];
  writeFileSync(`${OUT}/report.md`, `# 한 시간 실시간 (${CHAR}, x1)\n\n${table.join("\n")}\n\n${problems.length ? problems.map((x) => `- ${x}`).join("\n") : "오류·멈춤 없음"}\n`);
  if (minute % 10 === 0) await p.screenshot({ path: `${OUT}/m${minute}.jpg`, type: "jpeg", quality: 60 });
}
// 늘어남: 처음 10분(1분은 빼고)과 마지막 10분의 중앙값을 견준다
const mid = (list, k) => [...list.map((r) => r[k])].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const head = rows.slice(1, 11);
const tail = rows.slice(-10);
const grew = Object.fromEntries(["heap", "dom", "listeners", "audio"].map((k) => [k, [mid(head, k), mid(tail, k)]]));
console.log(JSON.stringify(grew), `문제 ${problems.length}건`);
if (MINUTES >= 30 && (grew.heap[1] - grew.heap[0] > 30 || grew.audio[1] - grew.audio[0] > 100 || grew.dom[1] - grew.dom[0] > 2000)) problems.push("계속 늘어남");
await browser.close();
process.exit(problems.length ? 1 : 0);
