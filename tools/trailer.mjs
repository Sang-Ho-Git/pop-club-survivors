/**
 * 스팀 예고 영상 초안: 게임 시계를 가짜로 1/30초씩 넘기며 한 장씩 찍어 ffmpeg로 묶는다.
 * 컨테이너에 GPU가 없어도 끊기지 않고, 난수를 고정해 같은 장면이 다시 나온다.
 * webm에는 소리가 없고, --mp4(스팀에 올리는 것)에는 게임의 음악과 효과음을 깐다 (tools/trailer-sound.mjs).
 *   npm run build:web && node tools/trailer.mjs [--lang ko|en] [--out 파일.webm] [--only title,boss] [--mp4 파일.mp4]
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { freezeClock, seedRandom, skip as skip100 } from "./shot-clock.mjs";
import { buildRecording, renderTrailerSound } from "./trailer-sound.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const lang = arg("lang", "ko");
const out = arg("out", `assets/store/trailer/trailer-${lang}.webm`);
const only = arg("only", "").split(",").filter(Boolean);
const FPS = 30;
// 효과음을 적는 손잡이만 끼운 빌드 (게임 규칙·그림은 같다)
const page = await buildRecording();
const full = JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8"));
full.unlocked = Object.keys(JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8")));
// 주간 도전 단추가 열려 있게 (완주 3번부터)
full.wins = Math.max(4, full.wins ?? 0);
full.bestStage = 15;
full.guides = full.unlocked;

const click = (p, act) => p.locator(`#overlay button[data-act="${act}"]`).first().click();
/** 가짜 시계를 ms만큼 넘긴다 (찍지 않고 건너뛰기) */
const skip = async (p, ms) => {
  for (let t = 0; t < ms; t += 200) await p.clock.runFor(200);
};
/** 조건이 될 때까지 건너뛴다 */
const until = async (p, fn, max = 90000) => {
  for (let t = 0; t < max; t += 100) {
    if (await p.evaluate(fn)) return true;
    await p.clock.runFor(100);
  }
  return false;
};

// 판 장면의 세이브: 영구 강화가 없어 방울이 쌓인다 (-god이라 쓰러지지 않는다)
const weak = { ...full, meta: {}, coins: 0 };
/** 무기를 keep개만 남기고 at초까지 건너뛴다 (방울이 가장 많이 몰려 터지는 때를 screenshots.mjs의 방식으로 재서 정했다) */
const dense = (keep, at) => async (p) => {
  await skip(p, 1000);
  await p.evaluate((n) => window.__pop.keep(n), keep);
  await skip(p, at * 1000);
};

// 그림 세션이 시각을 잰 장면은 스크린샷 도구와 같은 세이브·100ms 넘기기로 (다르면 판이 갈라져 시각이 어긋난다)
const shotWeak = { ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), meta: {}, coins: 0 };
const exact = (keep, at) => async (p) => {
  await skip100(p, 1000);
  await p.evaluate((n) => window.__pop.keep(n), keep);
  await skip100(p, at * 1000);
};

// 장면: 이름, 주소 해시, 시드, 찍는 길이(초), 찍기 전에 할 일, 찍는 중간에 할 일(초, 동작)
const SCENES = [
  // 첫머리: 제목 화면의 팡 쇼 (그림 31)
  { name: "show", hash: "", seed: 3, sec: 2, prep: (p) => skip(p, 1200) },
  // 처음부터 연쇄가 터지게: 스크린샷 01번과 같은 판, ×6 연쇄 조금 앞부터
  { name: "early", hash: "auto-olly-s9-god-ccherry", seed: 1, sec: 2.2, save: shotWeak, prep: exact(2, 106.2) },
  // 스크린샷 04번과 같은 판: 보름달 방울 대장전 (대장 줄은 위쪽). '월식!' 띠가 화면을 가리기 전까지
  { name: "boss", hash: "auto-olly-s10-god-hard", seed: 1, sec: 2.5, save: shotWeak, prep: exact(2, 103) },
  // 스크린샷 14번과 같은 판: 넘실의 물결 속 연쇄
  { name: "wave", hash: "auto-wave-s12-god-hard-ccherry", seed: 5, sec: 2.5, save: shotWeak, prep: exact(2, 104.5) },
  // 스크린샷 02번과 같은 판: 새록의 꽃밭 곁 4쿠션
  { name: "cushion", hash: "auto-sprout-s7-god-hard", seed: 4, sec: 3, save: shotWeak, prep: exact(3, 69) },
  { name: "endless", hash: "auto-olly-endless-s30-god", seed: 8, sec: 2.5, save: shotWeak, prep: exact(3, 23.5) },
  {
    name: "select", hash: "", seed: 3, sec: 2,
    prep: async (p) => {
      await skip(p, 600);
      await click(p, "start");
      await skip(p, 600);
    },
    during: [1, (p) => p.locator(".char").nth(16).hover()],
  },
  // 첫인상: 1스테이지(둥근 광장 돌)에서 뭉친 무리가 터지는 2초
  { name: "first", hash: "auto-olly-s1-god", seed: 3, sec: 2, save: shotWeak, prep: (p) => skip100(p, 5200) },
  // 도우러 온 친구가 비눗방울을 타고 나타나 색 공을 던진다 (선물 방울도 함께. 05-friend와 같은 판)
  {
    name: "friend", hash: "auto-olly-s9-god-ccherry", seed: 2, sec: 3.5, save: shotWeak,
    prep: async (p) => {
      await exact(2, 85)(p);
      await p.evaluate(() => window.__pop.guest("gift"));
      await skip100(p, 1800);
      await p.evaluate(() => window.__pop.guest("gift"));
    },
    during: [0.2, (p) => p.evaluate(() => window.__pop.guest("friend", "pale"))],
  },
  {
    name: "card", hash: "stage6-olly", seed: 5, sec: 1.5,
    prep: async (p) => {
      await skip(p, 5000);
      await p.evaluate(() => window.__pop.xp(600));
      await skip(p, 200);
    },
    during: [1, (p) => p.locator("#overlay button.card").first().click().catch(() => {})],
  },
  {
    name: "evolve", hash: "stage9-olly", seed: 9, sec: 2,
    prep: async (p) => {
      await skip(p, 2000);
      await p.evaluate(() => {
        // 시험 빌드의 자석 막대사탕(Lv7 + 프리즘 렌즈)이 엘리트 상자에서 진화한다
        window.__pop.hold("elite");
        window.__pop.seek(-0.5);
      });
      await until(p, () => !!document.querySelector("#overlay button"), 8000);
      await skip(p, 300);
    },
    during: [0.4, (p) => click(p, "chest").catch(() => {})],
  },
  {
    // 신나: 장갑이 마주치는 순간부터
    name: "newhero", hash: "auto-clap-s12-god-hard-ccherry", seed: 5, sec: 3, weak: true,
    prep: async (p) => {
      await dense(3, 70)(p);
      const claps = () => p.evaluate(() => window.__pop.shot?.claps ?? 0);
      for (let i = 0; i < 1200; i++) {
        const before = await claps();
        await p.clock.runFor(33);
        const v = await p.evaluate(() => window.__pop.shot);
        if (v && v.claps > before && v.on >= 40 && !v.banner) return;
      }
      console.log("  방울이 몰린 박수 순간을 못 잡았다");
    },
  },
  // 무지개 대왕 3초: 안내 띠가 없고 연쇄가 터지는 구간 (시드 3)
  { name: "bossking", hash: "auto-olly-s15-god-hard", seed: 3, sec: 3, save: shotWeak, prep: exact(1, 45.5) },
  // 13스테이지의 둥둥 방울 (11-drum과 같은 판)
  { name: "drum", hash: "auto-olly-s13-god-hard-ccherry", seed: 1, sec: 2.8, save: shotWeak, prep: exact(2, 56.5) },
  { name: "commotion", hash: "auto-olly-s12-god-hard-cdark", seed: 4, sec: 3, save: shotWeak, prep: exact(3, 80.5) },
  {
    // 새 친구 카드가 뒤집히는 결과 창: 시험 함수 없이 실제 판을 한다 (마우스로 던지다 1스테이지에서 쓰러진다).
    // 쿠션 팡 59번인 세이브라 이 판의 첫 쿠션 팡으로 통통이 열린다
    name: "newfriend", hash: "", seed: 2, sec: 2.6, css: true, from: 600,
    save: { ...shotWeak, runs: 4, wins: 0, bestStage: 3, unlocked: ["olly", "fizzy"], characters: {}, totals: { cushionPops: 59, reached: 8 } },
    prep: async (p) => {
      await skip100(p, 600);
      await click(p, "start");
      await skip100(p, 400);
      for (let k = 0; k < 3 && (await p.locator(".char").count()); k++) {
        await p.locator(".char:not(.locked)").first().click();
        await skip100(p, 500);
        if (await p.locator(".char").count()) await p.keyboard.press("Enter");
        await skip100(p, 500);
      }
      // 레벨업 카드는 첫 장을 고른다
      const pick = () => p.evaluate(() => document.querySelector("#overlay:not([hidden]) button.card")?.click());
      for (let i = 0; i < 80 && !(await p.locator(".result-head").count()); i++) {
        await p.mouse.click(960 + Math.cos(i * 0.7) * 500, 540 + Math.sin(i * 0.7) * 400);
        await skip100(p, 500);
        await pick();
      }
      await p.mouse.move(2, 2);
      for (let i = 0; i < 700 && !(await p.locator(".result-head").count()); i++) {
        await skip100(p, 500);
        await pick();
      }
      if (!(await p.locator(".unlock-card").count())) throw new Error("새 친구가 열리지 않았다: " + (await p.evaluate(() => JSON.stringify(window.__pop.peek()) + " " + document.querySelector("#overlay")?.innerText.slice(0, 300))));
    },
  },
  {
    // 마지막 준비: 14스테이지를 깨고 셋 가운데 하나에 손이 간다 (누르면 상점으로 넘어가 누르지 않는다)
    name: "prep", hash: "auto-olly-s14-holdfork-god", seed: 3, sec: 1.5,
    prep: async (p) => {
      await skip(p, 3000);
      await p.evaluate(() => window.__pop.win(true));
      for (let i = 0; i < 100 && !(await p.evaluate(() => !!document.querySelector("button[data-prep]"))); i++) {
        await skip(p, 500);
        await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled && (x.dataset.act ?? "").startsWith("chest"))?.click());
      }
      await skip(p, 600);
    },
    during: [0.5, (p) => p.locator('button[data-prep="bombs"]').hover()],
  },
  { name: "end", hash: "", seed: 3, sec: 2.5, prep: (p) => skip(p, 2500) },
];

const work = mkdtempSync(join(tmpdir(), "trailer-"));
const browser = await chromium.launch();
let frame = 0;
/** 영상에 담긴 효과음 [초, 이름, 인자] */
const heard = [];
for (const s of SCENES.filter((x) => only.length === 0 || only.includes(x.name))) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript((save) => {
    localStorage.setItem("pop-club-survivors-save-v1", save);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify(s.save ?? (s.weak ? weak : full)));
  await seedRandom(ctx, s.seed);
  await ctx.addInitScript(() => {
    window.__sounds = [];
    window.__heard = (name, args) => window.__sounds.push([name, args]);
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await freezeClock(p);
  await p.goto(`file://${page}${s.hash ? `#${s.hash}` : ""}`);
  await s.prep?.(p);
  // 결과 창은 처음에 빈 칸이 차오른다: from(ms)만큼 건너뛰고 찍는다
  if (s.from) await p.clock.runFor(s.from);
  const n = Math.round(s.sec * FPS);
  const start = frame;
  // 찍기 전에 난 소리는 버린다
  await p.evaluate(() => void (window.__sounds.length = 0));
  for (let i = 0; i < n; i++) {
    if (s.during && i === Math.round(s.during[0] * FPS)) await s.during[1](p);
    // 1/30초 = 33·33·34ms
    await p.clock.runFor(i % 3 === 2 ? 34 : 33);
    // CSS 움직임은 가짜 시계를 따르지 않는다: 창의 카드 연출은 프레임의 시각에 직접 맞춘다
    if (s.css) await p.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), (s.from ?? 0) + (i * 1000) / FPS);
    for (const [name, args] of await p.evaluate(() => window.__sounds.splice(0))) heard.push([frame / FPS, name, args]);
    await p.screenshot({ path: join(work, `f${String(frame++).padStart(5, "0")}.jpg`), type: "jpeg", quality: 90 });
  }
  console.log(`${s.name}: ${frame - start}장${errors.length ? ` · 오류 ${errors[0]}` : ""}`);
  await ctx.close();
}
await browser.close();
mkdirSync(dirname(out), { recursive: true });
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(work, "f%05d.jpg"), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "47", "-row-mt", "1", "-pix_fmt", "yuv420p", out]);
// 스팀에 올릴 mp4 (H.264, 5000kbps 이상). 커서 저장소에는 넣지 않는다
const mp4 = arg("mp4", "");
if (mp4) {
  mkdirSync(dirname(mp4), { recursive: true });
  // 음악: 첫머리와 끝은 제목 곡, 사이는 판의 곡
  const wav = join(work, "sound.wav");
  const end = SCENES.at(-1).sec;
  const secs = frame / FPS;
  const b = await chromium.launch();
  await renderTrailerSound(b, { secs, events: heard, music: [[0, "menu", 1], [SCENES[0].sec, "play", 9], [secs - end, "menu", 1]] }, wav);
  await b.close();
  // 두 번 훑어 크기를 맞춘다: 스팀 권장(5,000kbps)보다 넉넉하고, 저장소의 큰 파일 경고(50MB)보다 작게
  const video = ["-framerate", String(FPS), "-i", join(work, "f%05d.jpg")];
  const enc = ["-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-b:v", "7000k", "-maxrate", "12000k", "-bufsize", "18000k", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-passlogfile", join(work, "pass")];
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...video, ...enc, "-pass", "1", "-an", "-f", "null", "-"]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...video, "-i", wav, ...enc, "-pass", "2", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", mp4]);
  console.log(`${mp4} ${(statSync(mp4).size / 1e6).toFixed(1)}MB`);
}
console.log(`${out} ${(statSync(out).size / 1e6).toFixed(1)}MB · ${(frame / FPS).toFixed(1)}초 · 프레임 ${work}`);
if (!process.argv.includes("--keep")) rmSync(work, { recursive: true, force: true });
