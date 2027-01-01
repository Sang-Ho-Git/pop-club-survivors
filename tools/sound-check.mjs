/**
 * 소리를 귀 대신 수로 잰다: 볼륨·전체 끄기가 실제 출력에 걸리는지, 효과음이 몰릴 때와 실제 후반 판에서 최고값이 1.0을 넘어 깨지지 않는지,
 * 탭을 숨기면 멈추는지, 일시정지·판 끝에 무엇이 남는지.
 *   npm run build:web && node tools/sound-check.mjs   (문제가 있으면 종료 코드 1)
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = `file://${fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))}`;
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), lang: "ko" });
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more && ` · ${more}`}`));

/** 스피커로 가는 소리를 곁에서 함께 듣는다: 최고값(peak)과 크기(rms) */
const tap = () => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !this.__tap) {
      const ctx = this.context;
      if (!window.__ear) {
        const sum = ctx.createGain();
        const ear = ctx.createScriptProcessor(1024, 1, 1);
        window.__ear = { ctx, sum, node: ear, peak: 0, over: 0, n: 0, sq: 0 };
        ear.onaudioprocess = (e) => {
          const d = e.inputBuffer.getChannelData(0);
          for (const v of d) {
            const a = Math.abs(v);
            if (a > window.__ear.peak) window.__ear.peak = a;
            if (a > 1) window.__ear.over++;
            window.__ear.sq += v * v;
          }
          window.__ear.n += d.length;
        };
        ear.__tap = true;
        connect.call(sum, ear);
        connect.call(ear, ctx.destination);
      }
      connect.call(this, window.__ear.sum);
    }
    return connect.call(this, to, ...rest);
  };
  window.__hear = async (ms) => {
    Object.assign(window.__ear, { peak: 0, over: 0, n: 0, sq: 0 });
    await new Promise((r) => setTimeout(r, ms));
    const { peak, over, n, sq } = window.__ear;
    return { peak: +peak.toFixed(3), over, rms: +Math.sqrt(sq / Math.max(1, n)).toFixed(4), n };
  };
};
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const open = async (hash = "", before = () => {}) => {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" })).newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.addInitScript(tap);
  await p.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, save);
  await p.addInitScript(before);
  await p.goto(html + hash);
  await p.waitForTimeout(500);
  return p;
};
const show = (r) => `최고 ${r.peak}, 크기 ${r.rms}${r.over ? `, 1.0 넘은 표본 ${r.over}` : ""}`;

// ── 효과음이 한꺼번에 몰릴 때 (소리 코드만 따로)
const code = (await build({ stdin: { contents: 'export * from "./web/audio.ts";', resolveDir: fileURLToPath(new URL("..", import.meta.url)) }, bundle: true, write: false, format: "iife", globalName: "A" })).outputFiles[0].text;
for (const [name, v] of [["기본 볼륨 (효과음 0.7, 음악 0.5)", [0.7, 0.5]], ["볼륨 최대", [1, 1]]]) {
  const p = await (await browser.newContext()).newPage();
  await p.goto(html); // 저장소를 쓸 수 있는 자리
  await p.setContent("<p>소리</p>");
  await p.evaluate(tap);
  await p.addScriptTag({ content: code });
  const r = await p.evaluate(async ([s, m]) => {
    A.setVolume("sfx", s);
    A.setVolume("music", m);
    A.unlock();
    A.setMusicMood("play");
    await __hear(400);
    // 후반의 바쁜 한순간: 큰 팝·연쇄·폭발·쿠션·맞음·번개·동전이 같은 틱에, 그것이 간격마다 되풀이된다
    const loud = () => {
      for (let i = 0; i < 40; i++) A.sfx.pop(9, i % 12);
      for (const k of ["bomb", "boom", "hit", "zap", "whistle", "warn", "boss", "stick", "throwBall", "levelUp", "armorBreak", "echo", "gulp"]) A.sfx[k](1);
      A.sfx.cushion(3);
    };
    const t = setInterval(loud, 50);
    const out = await __hear(8000);
    clearInterval(t);
    return { ...out, voices: A.voiceCount() };
  }, v);
  check(r.over === 0, `몰린 소리, ${name}`, show(r));
  await p.context().close();
}

// ── 소리 장치의 빠르기가 달라도 소리가 난다 (이 컴퓨터는 하나뿐이라, 게임이 여는 장치의 빠르기를 바꿔 연다)
for (const rate of [44100, 48000, 96000]) {
  const p = await (await browser.newContext()).newPage();
  await p.addInitScript((r) => { const Real = window.AudioContext; window.AudioContext = class extends Real { constructor() { super({ sampleRate: r }); } }; }, rate);
  await p.addInitScript(tap);
  await p.goto(html);
  await p.waitForSelector("#overlay button");
  await p.keyboard.press("Shift");
  await p.waitForTimeout(700);
  const r = await p.evaluate(() => (window.__ear ? __hear(1500) : { peak: 0, rms: 0, over: 0 }));
  check(r.rms > 0.002, `${rate / 1000}kHz 장치에서도 소리가 난다`, show(r));
  await p.context().close();
}

// ── 진짜 게임에서 볼륨과 끄기
{
  const p = await open("", () => localStorage.setItem("pop-club-survivors-volume", '{"sfx":1,"music":1}'));
  const hear = (ms) => p.evaluate((n) => __hear(n), ms);
  await p.keyboard.press("Shift");
  await p.waitForTimeout(700);
  const full = await hear(4800); // 두 마디: 한 마디만 재면 어느 마디냐에 따라 크기가 다르다
  check(full.rms > 0.005, "메뉴 음악이 난다 (음악 10/10)", show(full));
  await p.locator('#overlay button[data-act="settings"]').click();
  const step = async (label, n) => { for (let i = 0; i < n; i++) await p.locator(`[aria-label="${label}"]`).click(); await p.waitForTimeout(700); };
  await step("음악 줄이기", 5);
  const half = await hear(4800);
  check(Math.abs(half.rms / full.rms - 0.5) < 0.12, "음악 5/10이면 절반 크기", `${show(half)}, 비율 ${(half.rms / full.rms).toFixed(2)}`);
  await step("음악 줄이기", 5);
  await p.waitForTimeout(1500);
  const none = await hear(1200);
  check(none.peak < 0.001, "음악 0이면 조용하다", show(none));
  await step("음악 키우기", 5);
  await p.keyboard.press("m");
  await p.waitForTimeout(400);
  const mute = await hear(1500);
  check(mute.peak < 0.001, "M을 누르면 모두 조용하다", show(mute));
  await p.keyboard.press("m");
  await p.waitForTimeout(900);
  const back = await hear(2000);
  check(back.rms > 0.002, "M을 다시 누르면 돌아온다", show(back));
  await p.context().close();
}

// ── 후반 판: 자동으로 놀며 잰다
{
  const p = await open("#auto-boomer-s14-god", () => localStorage.setItem("pop-club-survivors-volume", '{"sfx":1,"music":1}'));
  await p.keyboard.press("Shift");
  await p.evaluate(() => { for (const [id, lv] of [["shockwave", "evo"], ["kick", "evo"], ["whirlwind", 7]]) try { __pop.give(id, lv, "A"); } catch { /* 없는 무기 */ } });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => __hear(40000));
  const st = await p.evaluate(() => ({ s: __pop.screen, t: Math.round(__pop.time), pops: Object.keys(__pop.seen ?? {}).length }));
  check(st.pops > 5, "자동 조작으로 판이 돌았다", `화면 ${st.s}, 판 시각 ${st.t}초, 일어난 사건 ${st.pops}가지`);
  check(r.over === 0, "14스테이지 자동 판 40초, 볼륨 최대", show(r));
  await p.context().close();
}

// ── 일시정지·판 끝에 남는 소리, 탭을 숨길 때
{
  const p = await open("#stage14-boomer", () => localStorage.setItem("pop-club-survivors-volume", '{"sfx":1,"music":0}'));
  await p.keyboard.press("Shift");
  await p.keyboard.down("KeyF");
  await p.waitForTimeout(4000);
  const play = await p.evaluate(() => __hear(1500));
  await p.keyboard.up("KeyF");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(1300);
  const pause = await p.evaluate(() => __hear(1500));
  check(pause.peak < 0.001, "일시정지하면 1.3초 뒤에는 효과음이 남지 않는다", `판 중 ${show(play)} → ${show(pause)}`);
  await p.locator('#overlay button[data-act="give-up"]').click();
  await p.waitForTimeout(4000);
  const end = await p.evaluate(() => __hear(1500));
  check(end.peak < 0.001, "결과 화면에서 4초 뒤에는 효과음이 남지 않는다", show(end));
  // 숨김: 사건만 흉내 낸다 (화면 없는 브라우저는 탭을 바꿔도 숨김이 되지 않는다)
  const hide = (on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, on);
  /** 소리 장치가 그 상태가 될 때까지 (느린 기계는 몇백 ms 걸린다). 걸린 ms, 5초가 넘으면 -1 */
  const until = async (state) => {
    const t = Date.now();
    while (Date.now() - t < 5000) {
      if ((await p.evaluate(() => __ear.ctx.state)) === state) return Date.now() - t;
      await p.waitForTimeout(20);
    }
    return -1;
  };
  await hide(true);
  await until("suspended");
  const t0 = await p.evaluate(() => [__ear.ctx.state, __ear.ctx.currentTime]);
  await p.waitForTimeout(700);
  const t1 = await p.evaluate(() => [__ear.ctx.state, __ear.ctx.currentTime]);
  check(t0[0] === "suspended" && t0[1] === t1[1], "탭을 숨기면 소리가 통째로 멈춘다", `${t1[0]}`);
  await hide(false);
  const woke = await until("running");
  check(woke >= 0, "돌아오면 다시 난다", woke >= 0 ? `${woke}ms 뒤` : "5초가 지나도 안 켜짐");
  await p.context().close();
}
await browser.close();
console.log(bad ? `문제 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
