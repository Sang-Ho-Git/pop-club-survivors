/**
 * 스팀 상점 설명 글에 끼울 짧은 움직임 그림(gif) 굽기. 너비 616px(설명 칸의 너비), 4.3MB 아래, 되풀이된다.
 *   npm run build:web && node tools/store-clips.mjs [--out 폴더] [--only match,cushion,boss]
 * 게임 시계를 손으로 넘기며 한 장씩 찍는다 (shot-clock.mjs): 컴퓨터가 느려도 끊기지 않고, 난수를 고정해 같은 장면이 나온다.
 * 판 안의 글은 숫자와 CHAIN뿐이거나 짧아서 언어마다 한 벌씩 굽는다: --lang ko|en
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { freezeClock, seedRandom, skip } from "./shot-clock.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const lang = arg("lang", "ko");
const out = arg("out", lang === "en" ? "assets/store/clips-en" : "assets/store/clips");
const only = arg("only", "").split(",").filter(Boolean);
// 스팀 문서: 한 장 5MB 아래, 설명의 그림을 모두 합쳐 15MB 아래 권장. 셋을 넣고도 남게
const LIMIT = 4.3e6;
/** 한 장의 시간(ms). gif는 1/100초 단위라 80ms = 초당 12.5장 */
const STEP = 80;
const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
// 영구 강화가 없어 방울이 쌓인다. -god이라 쓰러지지 않는다 (screenshots.mjs와 같은 세이브)
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), meta: {}, coins: 0, lang });

/**
 * keep: 남길 무기 수, at: 찍기 시작하는 때(keep 뒤로 초), sec: 길이, zoom: 화면 가운데를 몇 배로 당겨 보일지.
 * 작은 그림이라 아래·위의 표시줄은 걷고, 대장전만 위의 대장 줄을 남긴다.
 */
const CLIPS = [
  { name: "match", show: "색 맞춰 팡: 같은 색에 던진 공 하나가 연쇄로 번진다", hash: "auto-olly-s3-god", seed: 3, keep: 1, at: 71.2, sec: 4, zoom: 1.2 },
  { name: "cushion", show: "쿠션: 벽에 튕겨 들어간 공이 더 세게 터뜨린다", hash: "auto-cue-s7-god", seed: 2, keep: 1, at: 65.2, sec: 4, zoom: 1.35 },
  { name: "boss", show: "대장전: 대왕 둘레에 모인 방울이 터지며 체력이 뚝 깎인다", hash: "auto-olly-s15-god-hard", seed: 3, keep: 1, at: 45.5, sec: 4.2, zoom: 1.15, hud: "boss" },
  ...JSON.parse(arg("more", "[]")),
].filter((c) => !only.length || only.includes(c.name));

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const one = async (c) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript((d) => {
    localStorage.setItem("pop-club-survivors-save-v1", d);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, save);
  await seedRandom(ctx, c.seed);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await freezeClock(p);
  await p.goto(`file://${html}#${c.hash}`);
  await p.addStyleTag({ content: c.hud === "boss" ? "#hud > :not(.top), #hud .top > :is(.bar, .gold):not(.boss-top), #hint { visibility: hidden !important; }" : "#hud, #hint { visibility: hidden !important; }" });
  await skip(p, 1000);
  await p.evaluate((n) => window.__pop.keep(n), c.keep);
  await skip(p, c.at * 1000);
  const dir = process.argv.includes("--frames") ? join(out, `${c.name}-frames`) : mkdtempSync(join(tmpdir(), "clip-"));
  mkdirSync(dir, { recursive: true });
  const w = Math.round(1280 / c.zoom / 2) * 2;
  const h = Math.round(720 / c.zoom / 2) * 2;
  const clip = { x: (1280 - w) / 2, y: c.hud === "boss" ? 0 : (720 - h) / 2, width: w, height: h };
  const n = Math.round((c.sec * 1000) / STEP);
  for (let i = 0; i < n; i++) {
    await p.screenshot({ path: join(dir, `${String(i).padStart(3, "0")}.png`), clip });
    await p.clock.runFor(STEP);
  }
  // 한도 안에 들 때까지 색 수를 줄인다
  const file = `${out}/${c.name}.gif`;
  for (const colors of [256, 192, 128, 96, 64]) {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", `${1000 / STEP}`, "-i", join(dir, "%03d.png"), "-filter_complex", `scale=616:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, "-loop", "0", file]);
    const kb = Math.round(statSync(file).size / 1024);
    console.log(`${c.name} ${n}장 ${colors}색 ${kb}KB · 한 바퀴 ${((n * STEP) / 1000).toFixed(1)}초${errors.length ? ` · ${errors[0]}` : ""}`);
    if (statSync(file).size <= LIMIT) break;
  }
  if (process.argv.includes("--sheet")) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(dir, "%03d.png"), "-vf", `select=not(mod(n\\,${Math.ceil(n / 9)})),scale=616:-2,tile=3x3`, "-frames:v", "1", `${out}/${c.name}-sheet.png`]);
  if (!process.argv.includes("--frames")) rmSync(dir, { recursive: true });
  await ctx.close();
};
const queue = [...CLIPS];
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
await browser.close();
