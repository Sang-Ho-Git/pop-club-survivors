/**
 * 홍보 영상 만들기: 찍기 → 자르고 글자 얹기 → 소리 굽기 → mp4.
 *   npm run build:web && node tools/promo/cut.mjs [--lang ko|en] [--cut main|short] [--out 파일.mp4] [--work 폴더] [--only sound|mux] [--range 0-600,900-950] [--fresh]
 * 장면과 편집표는 tools/promo/edit.mjs. 찍은 장면은 work 폴더에 남아, 편집만 바꾸면 다시 찍지 않는다 (--fresh면 모두 다시).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildGame } from "./build.mjs";
import { CUTS, SHOTS, frameAt } from "./edit.mjs";
import { launch } from "./open.mjs";
import { shoot } from "./shoot.mjs";
import { renderSound, STEP } from "./sound.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? (process.argv[i + 1]?.startsWith("--") ? true : process.argv[i + 1] ?? true) : d; };
const root = fileURLToPath(new URL("../../", import.meta.url));
const lang = arg("lang", "ko");
const cutName = arg("cut", "main");
const work = arg("work", `${root}dist/promo/work`);
const out = arg("out", `${root}assets/store/trailer/promo-${lang}${cutName === "main" ? "" : `-${cutName}`}.mp4`);
const only = arg("only", "");
const PAR = Number(arg("par", 3));
const cut = CUTS[cutName](lang);
const t0 = Date.now();
const lap = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}초 · ${s}`);

/* 편집표를 프레임으로 */
const clips = cut.clips.map((c, i) => {
  const at = frameAt(c.at);
  const end = frameAt(cut.clips[i + 1]?.at ?? cut.end);
  // hit: [장면의 프레임, 박자]면 그 프레임이 그 박자에 오게 맞춘다. segs: [장면 프레임부터, 까지, 빠르기]를 이어 붙인다 (느린 구간, 몇 프레임 덜어내기)
  const from = c.hit ? c.hit[0] - (frameAt(c.hit[1]) - at) : c.in;
  const map = [];
  if (c.segs) for (const [f0, f1, speed] of c.segs) for (let f = f0; f < f1 && map.length < end - at; f += speed) map.push(Math.floor(f + 1e-6));
  else for (let k = 0; k < end - at; k++) map.push(from + k);
  if (map.length < end - at) throw new Error(`${c.shot}: segs가 ${end - at - map.length}프레임 모자란다`);
  return { ...c, at, len: end - at, map };
});
const frames = frameAt(cut.end);

const browser = await launch();
await buildGame();
/* 1. 찍기: 쓰는 만큼만 */
const jobs = [];
for (const name of new Set(clips.map((c) => c.shot))) {
  const s = SHOTS[name];
  if (!s) throw new Error(`모르는 장면: ${name}`);
  const use = clips.filter((c) => c.shot === name);
  const lo = Math.min(...use.map((c) => Math.min(...c.map))), hi = Math.max(...use.map((c) => Math.max(...c.map))) + 1;
  const dir = `${work}/${lang}/${name}`;
  // 찍어 둔 것이 같은 판이고 쓸 자리를 다 덮으면 다시 찍지 않는다
  const key = createHash("sha1").update(JSON.stringify([s.cfg, s.dpr, s.cfg ? 0 : [s.frames, String(s.prep), String(s.during)], readFileSync(new URL("./page.js", import.meta.url), "utf8")])).digest("hex");
  if (!s.cfg && hi > s.frames) throw new Error(`${name}: ${hi}프레임까지 쓰는데 ${s.frames}장만 찍는다`);
  const had = !arg("fresh", false) && existsSync(`${dir}/key.json`) ? JSON.parse(readFileSync(`${dir}/key.json`, "utf8")) : null;
  if (had?.key === key && (!s.cfg || (had.lo <= lo && had.hi >= hi))) { s.lo = had.lo; continue; }
  s.lo = s.cfg ? lo - 12 : 0;
  jobs.push({ name, s: { ...s, name, from: s.lo, to: hi + 12 }, dir, key: { key, lo: s.lo, hi: hi + 12 } });
}
await Promise.all(Array.from({ length: PAR }, async () => {
  for (let j; (j = jobs.shift()); ) {
    const r = await shoot(browser, j.s, { lang, dir: j.dir });
    if (r.errors.length) throw new Error(`${j.name}: ${r.errors[0]}`);
    writeFileSync(`${j.dir}/key.json`, JSON.stringify(j.key));
    lap(`${j.name} ${r.n}장`);
  }
}));
const logs = Object.fromEntries([...new Set(clips.map((c) => c.shot))].map((n) => [n, JSON.parse(readFileSync(`${work}/${lang}/${n}/log.json`, "utf8"))]));
for (const c of clips) { c.map = c.map.map((f) => f - SHOTS[c.shot].lo); c.first = c.map[0]; }

/* 2. 자르고 글자 얹기 */
const dir = `${work}/${lang}/cut-${cutName}`;
// --range 0-600,900-950: 카메라·글자만 고친 구간만 다시 그린다
const todo = String(arg("range", `0-${frames}`)).split(",").flatMap((r) => { const [a, b] = r.split("-").map(Number); return Array.from({ length: Math.min(b, frames) - a }, (_, i) => a + i); });
// --only mux: 편집해 둔 화면은 그대로 두고 소리만 다시 구워 묶는다
if (only !== "sound" && only !== "mux") {
  mkdirSync(dir, { recursive: true });
  if (!arg("range", "")) { rmSync(dir, { recursive: true }); mkdirSync(dir, { recursive: true }); }
  const edl = { clips: clips.map((c) => ({ at: c.at, len: c.len, map: c.map, dir: `file://${work}/${lang}/${c.shot}`, cam: c.cam, cursor: c.cursor ? logs[c.shot].cursor : undefined })), texts: cut.texts.map((t) => ({ ...t, at: frameAt(t.at), len: frameAt(t.to) - frameAt(t.at) })), shades: (cut.shades ?? []).map((s) => ({ ...s, at: frameAt(s.at), len: frameAt(s.to) - frameAt(s.at) })) };
  await Promise.all(Array.from({ length: PAR }, async (_, k) => {
    const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await p.goto(new URL("./cut.html", import.meta.url).href);
    await p.addScriptTag({ path: fileURLToPath(new URL("./cut.js", import.meta.url)) });
    await p.evaluate((e) => window.__load(e), edl);
    for (let i = k; i < todo.length; i += PAR) {
      const f = todo[i];
      await p.evaluate((f) => window.__draw(f), f);
      await p.screenshot({ path: `${dir}/f${String(f).padStart(5, "0")}.jpg`, type: "jpeg", quality: 97 });
    }
    await p.close();
  }));
  lap(`편집 ${todo.length}장`);
}

/* 3. 소리 */
// 팡·쿠션이 난 자리(화면 가로)를 찾아 좌우로 놓는다. 같은 프레임에 여럿이면 처음 것 (게임도 한 프레임에 한 번만 울린다)
const panOf = (log, f, name) => { const e = name === "pop" || name === "cushion" ? log.events.find((x) => x[0] === f && x[1] === name) : null; return e ? ((name === "pop" ? e[2][4] : e[2][1]) - 960) / 960 * 0.55 : 0; };
const plan = {
  voice: arg("voice", cut.voice ?? "new"),
  secs: frames / 60 + 0.05,
  sfx: arg("voice", cut.voice ?? "new") === "new" ? 0.5 : 0.42,
  clips: clips.map((c) => ({ end: (c.at + c.len) / 60, gain: c.gain ?? 1, ring: c.ring, events: logs[c.shot].sounds.flatMap(([f, name, args]) => {
    if (f < c.first || f > c.map.at(-1) || (c.mute ?? []).includes(name)) return [];
    // 그 프레임이 화면에 나오는 때 (덜어낸 자리의 소리는 바로 뒤에)
    return [[(c.at + c.map.findIndex((m) => m >= f)) / 60, name, args, panOf(logs[c.shot], f, name)]];
  }) })),
  music: { ...cut.music, step: STEP, end: cut.music.end === undefined ? undefined : frameAt(cut.music.end) / 60, fx: (cut.music.fx ?? []).map(([at, ...r]) => [frameAt(at) / 60, ...r]), muffle: (cut.music.muffle ?? []).map(([at, to, hz]) => [frameAt(at) / 60, frameAt(to) / 60, hz]), ducks: (cut.music.ducks ?? []).map(([at, ...r]) => [frameAt(at) / 60, ...r]) },
};
for (const c of plan.clips) for (const [t, name, args] of c.events) if (name === "pop") plan.music.ducks.push([t, Math.min(0.62, 0.4 + (args[1] ?? 0) * 0.05), 0.24]);
// 점검용: --stem music|sfx면 한쪽만 굽는다
const stem = arg("stem", "");
if (stem === "music") plan.sfx = 0;
if (stem === "sfx") plan.music.gain = 0;
const raw = stem ? `${dir}-${stem}.wav` : `${dir}-raw.wav`, wav = `${dir}.wav`;
await renderSound(browser, plan, raw);
writeFileSync(`${dir}-plan.json`, JSON.stringify({ clips: clips.map((c) => ({ shot: c.shot, at: c.at, len: c.len, first: c.first })), sounds: plan.clips.flatMap((c) => c.events) }));
await browser.close();
if (stem) process.exit(0);
const measure = (f) => { const s = spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr; return { i: Number(/I:\s+(-?[\d.]+) LUFS/g.exec(s.slice(s.lastIndexOf("Summary")))[1]), tp: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s.slice(s.lastIndexOf("Summary")))[1]) }; };
// 게임 예고편에 흔한 크기(-14 LUFS)로 맞추고, 튀는 봉우리만 누른다
const m = measure(raw);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", `volume=${(-14 - m.i).toFixed(2)}dB,aresample=192000,alimiter=limit=0.84:attack=2:release=60:level=false,aresample=48000,afade=t=out:st=${(frames / 60 - 0.5).toFixed(2)}:d=0.5`, "-c:a", "pcm_s24le", wav]);
const m2 = measure(wav);
lap(`소리 ${m.i} → ${m2.i} LUFS, 봉우리 ${m2.tp}dB`);

/* 4. 묶기 */
// 프레임이 다 모여 있을 때만 묶는다 (새 폴더에 일부만 그렸으면 소리까지만)
if (only !== "sound" && readdirSync(dir).length === frames) {
  mkdirSync(out.replace(/[^/]+$/, ""), { recursive: true });
  // 두 번 훑어 크기를 맞춘다: 스팀 권장(5,000kbps)보다 넉넉하고 저장소에 부담 없는 크기 (35초에 약 28MB)
  const v = ["-framerate", "60", "-i", `${dir}/f%05d.jpg`];
  const enc = ["-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-b:v", "6200k", "-maxrate", "12M", "-bufsize", "18M", "-g", "120", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-passlogfile", `${dir}-pass`];
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...v, ...enc, "-pass", "1", "-an", "-f", "null", "-"]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...v, "-i", wav, ...enc, "-pass", "2", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out]);
  lap(`${out} ${(statSync(out).size / 1e6).toFixed(1)}MB · ${(frames / 60).toFixed(2)}초`);
}
