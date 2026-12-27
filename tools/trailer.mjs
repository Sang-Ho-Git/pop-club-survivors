/**
 * 스팀 예고 영상 초안: 게임 시계를 가짜로 1/30초씩 넘기며 한 장씩 찍어 ffmpeg로 묶는다.
 * 컨테이너에 GPU가 없어도 끊기지 않고, 난수를 고정해 같은 장면이 다시 나온다. 소리는 없다.
 *   npm run build:web && node tools/trailer.mjs [--lang ko|en] [--out 파일.webm] [--only title,boss]
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const lang = arg("lang", "ko");
const out = arg("out", `assets/store/trailer/trailer-${lang}.webm`);
const only = arg("only", "").split(",").filter(Boolean);
const FPS = 30;
const page = fileURLToPath(new URL("../dist/pop-shepherd.html", import.meta.url));
const full = JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8"));
full.unlocked = Object.keys(JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8")));
full.wins = Math.max(1, full.wins ?? 0);
full.bestStage = 15;
full.guides = full.unlocked;

const click = (p, re) => p.locator("#overlay button", { hasText: re }).first().click();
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

// 장면: 이름, 주소 해시, 시드, 찍는 길이(초), 찍기 전에 할 일, 찍는 중간에 할 일(초, 동작)
const SCENES = [
  { name: "title", hash: "", seed: 3, sec: 3, prep: (p) => skip(p, 1500) },
  {
    // 판이 빈 순간을 피해 방울이 모였을 때부터 찍는다
    name: "early", hash: "auto-olly-s3", seed: 11, sec: 4.5,
    prep: async (p) => {
      await skip(p, 22000);
      if (!(await until(p, () => (window.__pop?.enemies ?? 0) >= 35, 60000))) console.log("  방울이 모인 순간을 못 잡았다");
    },
  },
  { name: "cushion", hash: "auto-cue-s8", seed: 21, sec: 4, prep: (p) => skip(p, 20000) },
  { name: "newhero", hash: "auto-wave-s9", seed: 15, sec: 3.5, prep: (p) => skip(p, 30000) },
  {
    // -cring으로 둘러싸기를 정한다 (55% 시점 = 66초 언저리에서 찍기 시작)
    name: "commotion", hash: "auto-olly-s9-cring", seed: 2, sec: 5,
    prep: async (p) => {
      await skip(p, 2000);
      await p.evaluate(() => window.__pop.seek(63));
      await skip(p, 2200);
    },
  },
  {
    name: "card", hash: "stage6-olly", seed: 5, sec: 3,
    prep: async (p) => {
      await skip(p, 5000);
      await p.evaluate(() => window.__pop.xp(600));
      await skip(p, 200);
    },
    during: [2.2, (p) => p.locator("#overlay button.card").first().click().catch(() => {})],
  },
  {
    name: "evolve", hash: "stage9-olly", seed: 9, sec: 4,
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
    during: [0.8, (p) => click(p, /상자 열기|Open chest/).catch(() => {})],
  },
  {
    name: "fork", hash: "auto-olly-s5-holdfork", seed: 13, sec: 3,
    prep: async (p) => {
      await skip(p, 2000);
      await p.evaluate(() => window.__pop.win());
      if (!(await until(p, () => !!document.querySelector("button[data-fork]"), 30000))) console.log("  갈림길을 못 잡았다");
      await skip(p, 600);
    },
    during: [2.2, (p) => p.locator('button[data-fork="crowd"]').click().catch(() => {})],
  },
  { name: "boss", hash: "auto-olly-s10", seed: 31, sec: 5, prep: async (p) => { if (!(await until(p, () => (window.__pop?.eclipses ?? 0) > 0, 150000))) console.log("  월식을 못 잡았다"); } },
  { name: "endless", hash: "auto-olly-endless-s30", seed: 41, sec: 3.5, prep: (p) => skip(p, 6000) },
  {
    // 정비 상점에서 '나중에 이어 하기' → 제목의 이어 하기
    name: "resume", hash: "", seed: 7, sec: 3,
    prep: async (p) => {
      await skip(p, 600);
      await click(p, /^(시작|Play)$/);
      await skip(p, 400);
      await p.locator(".char:not(.locked)").nth(2).click();
      await skip(p, 1500);
      await p.evaluate(() => window.__pop.seek(-0.3));
      for (let i = 0; i < 80; i++) {
        await skip(p, 400);
        if (await p.locator(".panel.shop .later").count()) break;
        await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((b) => !b.disabled)?.click());
      }
      await p.locator(".panel.shop .later").click();
      await skip(p, 400);
    },
  },
  {
    name: "select", hash: "", seed: 3, sec: 3.5,
    prep: async (p) => {
      await skip(p, 600);
      await click(p, /^(시작|Play)$/);
      await skip(p, 600);
    },
    during: [1.2, (p) => p.locator(".char").nth(16).hover()],
  },
];

const work = mkdtempSync(join(tmpdir(), "trailer-"));
const browser = await chromium.launch();
let frame = 0;
for (const s of SCENES.filter((x) => only.length === 0 || only.includes(x.name))) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript(([save, seed]) => {
    localStorage.setItem("pop-shepherd-save-v1", save);
    localStorage.setItem("pop-shepherd-hints-seen", "3");
    // 난수 고정 (mulberry32)
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, [JSON.stringify(full), s.seed]);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.clock.install({ time: new Date("2026-12-26T12:00:00Z") });
  await p.goto(`file://${page}${s.hash ? `#${s.hash}` : ""}`);
  await p.clock.pauseAt(new Date("2026-12-26T12:00:05Z"));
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
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(work, "f%05d.jpg"), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "43", "-row-mt", "1", "-pix_fmt", "yuv420p", out]);
console.log(`${out} ${(statSync(out).size / 1e6).toFixed(1)}MB · ${(frame / FPS).toFixed(1)}초 · 프레임 ${work}`);
if (!process.argv.includes("--keep")) rmSync(work, { recursive: true, force: true });
