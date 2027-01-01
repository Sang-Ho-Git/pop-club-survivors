/**
 * 메뉴에서 초점을 2,000번 옮긴 뒤 오디오 노드와 힙이 쌓이지 않는지: 보통, 음소거, 효과음 0, 모두 0, 탭이 뒤로.
 *   npm run build:web && node tools/sound-nodes-check.mjs
 * 만든 노드 수는 AudioContext의 만들기 함수를 감싸 세고, 남은 것은 쓰레기 수거 뒤 브라우저의 AudioHandlers·힙으로 본다.
 */
import { createRequire } from "node:module";
import { serveGame } from "./to-final.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = await serveGame();
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
let bad = 0;
const CASES = [
  ["보통", {}, false],
  ["음소거", { "pop-club-survivors-mute": "1" }, false],
  ["효과음 0", { "pop-club-survivors-volume": JSON.stringify({ sfx: 0, music: 0.5 }) }, false],
  ["효과음·음악 0", { "pop-club-survivors-volume": JSON.stringify({ sfx: 0, music: 0 }) }, false],
  ["탭이 뒤로", {}, true],
];

async function one([name, store, hidden]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
    window.__made = {};
    for (const f of ["createOscillator", "createBufferSource", "createGain", "createBiquadFilter", "createBuffer", "createStereoPanner", "createConvolver"]) {
      const real = BaseAudioContext.prototype[f];
      BaseAudioContext.prototype[f] = function (...a) {
        window.__made[f] = (window.__made[f] ?? 0) + 1;
        return real.apply(this, a);
      };
    }
  }, store);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector("#overlay button");
  await p.locator('#overlay [data-act="settings"]').click(); // 누름으로 소리를 연다
  await p.waitForTimeout(500);
  if (hidden)
    await p.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Performance.enable");
  const read = async () => {
    // 끝난 소리의 노드가 풀릴 시간을 주고 수거한다
    await p.waitForTimeout(3000);
    for (let i = 0; i < 3; i++) await cdp.send("HeapProfiler.collectGarbage");
    const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
    const made = await p.evaluate(() => Object.values(window.__made).reduce((a, b) => a + b, 0));
    return { audio: m.AudioHandlers, heap: m.JSHeapUsedSize / 1e6, dom: m.Nodes, made };
  };
  /** 초점을 n번 옮긴다 (소리 '이동'의 최소 간격 35ms보다 띄운다) */
  // 숨은 탭에는 키 입력이 오지 않는다(오면 소리를 다시 깨운다): 그때는 패드의 방향 패드로
  const walk = (n) =>
    p.evaluate(
      async ([count, pad]) => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
        for (let i = 0; i < count; i++) {
          const code = i % 2 ? "ArrowUp" : "ArrowDown";
          if (pad) {
            const b = window.__pad.buttons[i % 2 ? 12 : 13];
            b.pressed = true;
            await frame();
            await frame();
            b.pressed = false;
            await frame();
          } else {
            dispatchEvent(new KeyboardEvent("keydown", { code, key: code }));
            dispatchEvent(new KeyboardEvent("keyup", { code, key: code }));
          }
          await new Promise((r) => setTimeout(r, 40));
        }
      },
      [n, hidden],
    );
  await walk(200);
  const a = await read();
  await walk(2000);
  const b = await read();
  await ctx.close();
  // 음악이 도는 동안에는 예약된 음의 노드가 몇십 개 살아 있다
  const piled = b.audio - a.audio > 60 || b.heap - a.heap > 3 || b.dom - a.dom > 200;
  const silent = name === "음소거" || name === "효과음·음악 0" || name === "탭이 뒤로";
  const ok = !piled && errors.length === 0 && (!silent || b.made === a.made) && (name !== "보통" || b.made - a.made > 4000);
  if (!ok) bad++;
  return `${ok ? "✓" : "✗"} ${name}: 2,000번 동안 만든 노드 ${b.made - a.made} · 남은 오디오 처리기 ${a.audio} → ${b.audio} · 힙 ${a.heap.toFixed(1)} → ${b.heap.toFixed(1)}MB · DOM ${a.dom} → ${b.dom}${errors.length ? ` · ${errors[0]}` : ""}`;
}

for (const line of await Promise.all(CASES.map(one))) console.log(line);
await browser.close();
console.log(bad ? `문제 ${bad}건` : "모두 통과");
process.exit(bad ? 1 : 0);
