/**
 * 이야기 영상 만들기. 한 프레임씩 그려 ffmpeg로 묶는다 (화면을 녹화하지 않아 끊김이 없다).
 *   node tools/story/make.mjs --lang ko --out assets/store/trailer/story-ko.mp4
 *   node tools/story/make.mjs --sheet 시트.jpg [--from 12 --to 20 --step 0.5]   프레임 시트
 *   node tools/story/make.mjs --still 31.4 --out 한장.png                        한 장
 *   node tools/story/make.mjs --wav 소리.wav                                     소리만
 *   node tools/story/make.mjs --motion 움직임.json                               프레임마다 인물의 자리 (tools/story/motion.py가 읽는다)
 *   node tools/story/make.mjs --soundmap 소리.png                                 소리를 그림과 수로 (멜 스펙트로그램·음표·불협 셈)
 *   --still에 --bare: 자막 없이 (표지 그림)
 *   --short: 15초 줄임판
 *   --rate 5150: 화면 비트레이트(kbps, 스팀 권장은 5000 이상). --keep 중간본.mkv: 압축 전 중간본을 남긴다
 *   --draft: 960×540, 30fps로 빨리
 */
import { build } from "esbuild";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { artwork } from "./art.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const has = (k) => process.argv.includes(`--${k}`);
const lang = arg("lang", "ko");
const draft = has("draft");
const FPS = draft ? 30 : 60;
const SCALE = draft ? 0.5 : 1;

const js = (await build({ entryPoints: [join(root, "tools/story/page/main.js")], bundle: true, format: "iife", globalName: "STORY", write: false, loader: { ".avif": "dataurl" } })).outputFiles[0].text;
/** 게임의 효과음 (web/audio.ts 그대로): 소리마다 자리와 크기를 달리해 부르려고 글로 넘긴다 */
const gameAudio = (await build({ entryPoints: [join(root, "web/audio.ts")], bundle: true, format: "iife", globalName: "A", write: false })).outputFiles[0].text;
const font = (f) => `data:font/woff2;base64,${readFileSync(join(root, "tools/fonts", f)).toString("base64")}`;
const art = artwork();
const logo = `data:image/png;base64,${readFileSync(join(root, lang === "en" ? "assets/store/en/logo.png" : "assets/store/logo.png")).toString("base64")}`;
const browser = await chromium.launch();
async function open() {
  const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
  p.on("pageerror", (e) => { console.error("화면 오류:", e.message); process.exitCode = 1; });
  p.on("console", (m) => { if (m.type() === "error" || m.text().startsWith("#")) console.log(m.text()); });
  await p.setContent(`<style>@font-face{font-family:Bagel;src:url(${font("BagelFatOne.woff2")})}@font-face{font-family:Jua;src:url(${font("Jua.woff2")})}</style><canvas id="c"></canvas><p style="font-family:Bagel">팡<span style="font-family:Jua">팡</span></p>`);
  await p.addScriptTag({ content: js });
  if (has("short")) await p.evaluate(() => window.STORY.setCut(true));
  return p;
}
const ready = async () => {
  const p = await open();
  await p.evaluate(([art, logo, lang, scale]) => window.STORY.init({ art, logo, lang, scale }), [art, logo, lang, SCALE]);
  return p;
};
const shot = (p, t, type = "image/jpeg", q = 0.96) => p.evaluate(([t, type, q]) => window.STORY.frame(t, type, q), [t, type, q]).then((s) => Buffer.from(s, "base64"));
const save = (f, buf) => { mkdirSync(dirname(f) || ".", { recursive: true }); writeFileSync(f, buf); };

/** 소리: 화면에서 시각표를 받아 tools/story/sound/mix.py가 굽는다. --oldsound면 게임 합성기로 만든 옛 소리 */
async function sound(file) {
  const p = await open();
  if (has("oldsound")) save(file, Buffer.from(await p.evaluate((g) => window.STORY.sound(g), gameAudio), "base64"));
  else {
    save(`${file}.json`, await p.evaluate(() => window.STORY.timing()));
    const said = await new Promise((ok, no) => {
      const c = spawn("python3", [join(root, "tools/story/sound/mix.py"), `${file}.json`, file], { stdio: ["ignore", "pipe", "inherit"] });
      let t = "";
      c.stdout.on("data", (d) => (t += d));
      c.on("close", (n) => (n ? no(new Error("소리를 굽지 못했다")) : ok(t)));
    });
    rmSync(`${file}.json`);
    console.log(said.trim());
  }
  await p.close();
}
const total = await (async () => { const p = await open(); const v = await p.evaluate(() => (window.STORY.setCut)(false)); if (has("shots")) console.log(await p.evaluate(() => window.STORY.table())); await p.close(); return v; })();

if (has("wav")) await sound(arg("wav"));
else if (has("soundmap")) {
  // 악보를 뽑고 파이썬으로 멜 스펙트로그램과 셈을 한 뒤 그림으로 엮는다
  const work = mkdtempSync(join(tmpdir(), "story-"));
  const p = await open();
  const [score] = await Promise.all([p.evaluate((g) => window.STORY.sheetmusic(g), gameAudio), sound(join(work, "s.wav"))]);
  save(join(work, "score.json"), score);
  console.log(execFileSync("python3", [join(root, "tools/story/sound.py"), work], { encoding: "utf8" }));
  const png = `data:image/png;base64,${readFileSync(join(work, "mel.png")).toString("base64")}`;
  save(arg("soundmap"), Buffer.from(await p.evaluate(([a, b]) => window.STORY.soundmap(a, JSON.parse(b), 9000), [png, score]), "base64"));
  rmSync(work, { recursive: true, force: true });
} else if (has("still")) {
  const p = await ready();
  if (has("bare")) await p.evaluate(() => void window.STORY.setBare());
  save(arg("out", "still.png"), await shot(p, Number(arg("still")), "image/png"));
} else if (has("motion")) {
  const n = 4;
  const got = await Promise.all(Array.from({ length: n }, async (_, k) => {
    const p = await open();
    await p.evaluate(([art, logo, lang]) => window.STORY.init({ art, logo, lang, scale: 0.1 }), [art, logo, lang]);
    return p.evaluate(([a, b]) => window.STORY.motion(a, b, 60), [(total * k) / n, (total * (k + 1)) / n]);
  }));
  save(arg("motion"), JSON.stringify(got.flat()));
} else if (has("sheet")) {
  // 여러 장을 한 장에: 왼쪽 위에 시각
  const [from, to, step, cols, w] = [Number(arg("from", 0)), Number(arg("to", total)), Number(arg("step", 0.5)), Number(arg("cols", 5)), Number(arg("w", 384))];
  const p = await ready();
  const buf = await p.evaluate(([a, b, c, d, e]) => window.STORY.sheet(a, b, c, d, e), [from, to, step, cols, w]);
  save(arg("sheet"), Buffer.from(buf, "base64"));
} else if (!has("shots")) {
  const out = arg("out", `story-${lang}.mp4`);
  const work = mkdtempSync(join(tmpdir(), "story-"));
  const t0 = Date.now();
  const [from, to] = [Number(arg("from", 0)), Number(arg("to", total))];
  const n = Math.round((to - from) * FPS);
  // 넷이 나눠 그린다: 이어지는 토막마다 따로 압축하지 않게 프레임을 차례대로 한 ffmpeg에 넣는다
  const jobs = Number(arg("jobs", 4));
  const [pages] = await Promise.all([Promise.all(Array.from({ length: jobs }, ready)), sound(join(work, "s.wav"))]);
  // 먼저 거의 무손실로 묶고, 끝에 두 번 훑어 정한 비트레이트로 압축한다 (움직임이 많은 떼와 연쇄에 더 준다)
  const mid = has("keep") ? arg("keep") : join(work, "mid.mkv");
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "8", "-pix_fmt", "yuv420p", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", mid], { stdio: ["pipe", "inherit", "inherit"] });
  mkdirSync(dirname(out) || ".", { recursive: true });
  const done = new Promise((ok, no) => ff.on("close", (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())));
  for (let i = 0; i < n; i += jobs) {
    const bufs = await Promise.all(pages.map((p, k) => (i + k < n ? shot(p, from + (i + k) / FPS) : null)));
    for (const b of bufs) if (b && !ff.stdin.write(b)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % (FPS * 5) < jobs) console.log(`${((i / n) * 100).toFixed(0)}% ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  }
  ff.stdin.end();
  await done;
  const rate = arg("rate", draft ? "2000" : "5150");
  const video = ["-c:v", "libx264", "-preset", draft ? "veryfast" : "slow", "-b:v", `${rate}k`, "-maxrate", "12M", "-bufsize", "20M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-passlogfile", join(work, "pass")];
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mid, ...video, "-pass", "1", "-an", "-f", "null", "-"], { stdio: "inherit" });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mid, "-ss", String(from), "-i", join(work, "s.wav"), "-map", "0:v", "-map", "1:a", ...video, "-pass", "2", "-c:a", "aac", "-b:a", "176k", "-shortest", "-movflags", "+faststart", out], { stdio: "inherit" });
  rmSync(work, { recursive: true, force: true });
  console.log(`${out} ${(statSync(out).size / 1e6).toFixed(1)}MB · ${((n / FPS)).toFixed(1)}초 · 만드는 데 ${((Date.now() - t0) / 1000).toFixed(0)}초`);
}
await browser.close();
