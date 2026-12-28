/**
 * 스팀 예고 영상 초안: 게임 시계를 가짜로 1/30초씩 넘기며 한 장씩 찍어 ffmpeg로 묶는다.
 * 컨테이너에 GPU가 없어도 끊기지 않고, 난수를 고정해 같은 장면이 다시 나온다. 소리는 없다.
 *   npm run build:web && node tools/trailer.mjs [--lang ko|en] [--out 파일.webm] [--only title,boss] [--mp4 파일.mp4]
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { freezeClock, seedRandom, skip as skip100 } from "./shot-clock.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const lang = arg("lang", "ko");
const out = arg("out", `assets/store/trailer/trailer-${lang}.webm`);
const only = arg("only", "").split(",").filter(Boolean);
const FPS = 30;
const page = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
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
  // 처음부터 연쇄가 터지게: 스크린샷 01번과 같은 판, ×10 연쇄 조금 앞부터
  { name: "early", hash: "auto-olly-s9-god-ccherry", seed: 2, sec: 4, save: shotWeak, prep: exact(2, 118.4) },
  // 스크린샷 02번과 같은 판: 꺾인 벽에서 ×4 연쇄가 터지는 46.5초 조금 앞부터
  { name: "cushion", hash: "auto-cue-s12-god-hard", seed: 1, sec: 4, save: shotWeak, prep: exact(3, 60) },
  {
    // 신나: 장갑이 마주치는 순간부터
    name: "newhero", hash: "auto-clap-s12-god-hard-ccherry", seed: 5, sec: 3.5, weak: true,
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
  // 무지개 대왕 3초: 앞쪽에 (31.6초부터 ×6·×7)
<<<<<<< HEAD
  { name: "bossking", hash: "auto-olly-s15-god-hard", seed: 30, sec: 3, save: shotWeak, prep: exact(1, 102.4) },
=======
  { name: "bossking", hash: "auto-olly-s15-god-hard", seed: 2, sec: 3, save: shotWeak, prep: exact(1, 39.2) },
>>>>>>> origin/claude/keen-fermi-kozt4p
  { name: "late", hash: "auto-olly-s12-god-hard-ccherry", seed: 9, sec: 3, weak: true, prep: dense(3, 85.5) },
  { name: "title", hash: "", seed: 3, sec: 1.5, prep: (p) => skip(p, 1500) },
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
    // 카드 셋에서 고르려는 순간까지만 (누르면 상점으로 넘어간다). win(true): 체력을 올리지 않는다
    name: "fork", hash: "auto-olly-s5-holdfork-god", seed: 13, sec: 1,
    prep: async (p) => {
      await skip(p, 2000);
      await p.evaluate(() => window.__pop.win(true));
      if (!(await until(p, () => !!document.querySelector("button[data-fork]"), 30000))) console.log("  갈림길을 못 잡았다");
      await skip(p, 600);
    },
    during: [0.4, (p) => p.locator('button[data-fork="crowd"]').hover().catch(() => {})],
  },
  { name: "commotion", hash: "auto-olly-s12-god-hard-cdark", seed: 6, sec: 3.5, save: shotWeak, prep: exact(3, 87.5) },
  { name: "boss", hash: "auto-olly-s10-god-hard", seed: 1, sec: 3, save: shotWeak, prep: exact(1, 120.2) },
  {
    name: "select", hash: "", seed: 3, sec: 3,
    prep: async (p) => {
      await skip(p, 600);
      await click(p, "start");
      await skip(p, 600);
    },
    during: [1, (p) => p.locator(".char").nth(16).hover()],
  },
  { name: "endless", hash: "auto-olly-endless-s30-god", seed: 5, sec: 4, weak: true, prep: dense(3, 63.5) },
  { name: "end", hash: "", seed: 3, sec: 3, prep: (p) => skip(p, 2500) },
];

const work = mkdtempSync(join(tmpdir(), "trailer-"));
const browser = await chromium.launch();
let frame = 0;
for (const s of SCENES.filter((x) => only.length === 0 || only.includes(x.name))) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript((save) => {
    localStorage.setItem("pop-club-survivors-save-v1", save);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify(s.save ?? (s.weak ? weak : full)));
  await seedRandom(ctx, s.seed);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await freezeClock(p);
  await p.goto(`file://${page}${s.hash ? `#${s.hash}` : ""}`);
  await s.prep?.(p);
  const n = Math.round(s.sec * FPS);
  const start = frame;
  for (let i = 0; i < n; i++) {
    if (s.during && i === Math.round(s.during[0] * FPS)) await s.during[1](p);
    // 1/30초 = 33·33·34ms
    await p.clock.runFor(i % 3 === 2 ? 34 : 33);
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
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(work, "f%05d.jpg"), "-c:v", "libx264", "-preset", "medium", "-b:v", "8000k", "-minrate", "5000k", "-maxrate", "12000k", "-bufsize", "16000k", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  console.log(`${mp4} ${(statSync(mp4).size / 1e6).toFixed(1)}MB`);
}
console.log(`${out} ${(statSync(out).size / 1e6).toFixed(1)}MB · ${(frame / FPS).toFixed(1)}초 · 프레임 ${work}`);
if (!process.argv.includes("--keep")) rmSync(work, { recursive: true, force: true });
