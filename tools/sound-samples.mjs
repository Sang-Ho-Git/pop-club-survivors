/**
 * 소리 견본과 견줌 표: 옛 소리(깃 역사)와 지금 소리를 OfflineAudioContext로 굽는다.
 *   node tools/sound-samples.mjs [옛 커밋] [--music]    (없으면 그림 52까지의 소리)
 * 나오는 곳: assets/sound-samples/{old,new}-{sfx,music…}.mp3 와 표(LUFS·최고값·스펙트럼 중심·잔향)
 */
import { build } from "esbuild";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = fileURLToPath(new URL("..", import.meta.url));
const OLD = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "4273b74";
const tmp = mkdtempSync(join(tmpdir(), "sound-"));
const out = join(root, "assets/sound-samples");
mkdirSync(out, { recursive: true });
/** 옛 audio.ts는 예약을 스스로만 하므로, 견본을 굽도록 "t초까지 예약" 하나를 덧붙인다 */
const oldSrc = `${execFileSync("git", ["show", `${OLD}:web/audio.ts`], { cwd: root })}`
  .replace(/ac\.state !== "running"/, "false")
  .concat("\nexport function musicUntil(t: number): void { const real = ac!; let at = 0; ac = new Proxy(real, { get: (o, k) => { if (k === 'currentTime') return at; const v = (o as any)[k]; return typeof v === 'function' ? v.bind(o) : v; } }); while (nextBeat < t) { at = Math.max(0, nextBeat - 0.05); musicTick(); } ac = real; }\nexport function setMusicStage(_n: number): void {}\n");
const bundle = async (contents, resolveDir) => (await build({ stdin: { contents, resolveDir, loader: "ts" }, bundle: true, format: "iife", globalName: "A", write: false })).outputFiles[0].text;
const js = { 옛: await bundle(oldSrc, join(root, "web")), 새: await bundle(`export * from "./audio.ts";`, join(root, "web")) };

/** 견본의 차례: [초, 소리, 인자…] */
const SHOW = [];
{
  let t = 0.3;
  const at = (gap, ...call) => { SHOW.push([t, ...call]); t += gap; };
  // 던지고 터지는 네 번, 큰 팡, 연쇄 여덟
  for (const [n, x] of [[3, -0.5], [4, 0.4], [3, 0], [6, 0.2]]) { at(0.3, "throwBall"); at(0.12, "stick", x); at(0.6, "pop", n, 0, x); }
  at(0.3, "throwBall");
  for (let d = 0; d < 9; d++) at(0.19, "pop", 3 + (d % 3), d, Math.sin(d) * 0.5);
  at(0.9, "pop", 6, 9, 0);
  // 쿠션 셋 뒤 팡
  at(0.35, "throwBall"); at(0.24, "cushion", 1, -0.6); at(0.24, "cushion", 2, 0.6); at(0.24, "cushion", 3, -0.3); at(1, "pop", 5, 2, 0);
  at(0.7, "hit"); at(1, "hit");
  for (const f of [0, 0.3, 0.6, 1]) at(0.22, "coin", f);
  t += 0.6;
  at(1.5, "levelUp"); at(1.3, "chest"); at(1.4, "star"); at(1.4, "achieve");
  at(0.9, "warn"); at(2.2, "boss"); at(1.1, "boom"); at(1.3, "bomb");
  for (const n of ["move", "move", "move", "tap", "back", "pick", "nope", "start"]) at(n === "move" ? 0.16 : 0.5, n);
  for (let k = 0; k <= 8; k++) at(0.06, "tally", k / 8);
  at(1, "tallyEnd");
  at(2.4, "clear");
}
const last = SHOW.at(-1)[0] + 2.4;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent("<title>sound</title>");
/** 굽기: 효과음 차례(calls) 또는 음악(mood). scenes = [초, 판의 형편]: 그때부터 음악이 그 형편을 읽는다 */
const render = (code, { calls = [], music, stage = 1, seed = 7, scenes = [], seconds, volume }) =>
  p.evaluate(
    async ([code, calls, music, stage, seed, scenes, seconds, volume]) => {
      const rate = 44100;
      const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
      window.AudioContext = function () { return ctx; };
      // 스스로 도는 배경 음악 예약을 막는다 (재려는 소리에 섞이지 않게)
      window.setInterval = () => 0;
      let clock = 0;
      performance.now = () => clock;
      const A = new Function(`${code}; return A;`)();
      A.unlock();
      if (volume) for (const [k, v] of Object.entries(volume)) A.setVolume(k, v);
      if (music) { A.setMusicMood(music); A.setMusicStage(stage, seed); for (const [t, scene] of scenes) { A.musicUntil(t); A.setMusicScene(scene); } A.musicUntil(seconds - 1.5); }
      const slots = new Map();
      for (const [t, name, ...args] of calls) {
        const q = Math.round((t * rate) / 128) * 128;
        slots.set(q, [...(slots.get(q) ?? []), [name, args]]);
      }
      for (const [q, list] of slots) void ctx.suspend(q / rate).then(() => { clock = (q / rate) * 1000 + 1e4; for (const [n, a] of list) A.sfx[n](...a); ctx.resume(); });
      const r = await ctx.startRendering();
      const [l, rr] = [r.getChannelData(0), r.getChannelData(1)];
      const pcm = new Int16Array(l.length * 2);
      for (let i = 0; i < l.length; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, rr[i])) * 32767; }
      let s = "";
      const u = new Uint8Array(pcm.buffer);
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    },
    [code, calls, music, stage, seed, scenes, seconds, volume],
  ).then((s) => Buffer.from(s, "base64"));

const loud = (pcmFile) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-f", "s16le", "-ar", "44100", "-ac", "2", "-i", pcmFile, "-af", "ebur128=peak=sample", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const sum = r.slice(r.lastIndexOf("Summary"));
  return { lufs: Number(/I:\s+(-?[\d.]+)/.exec(sum)?.[1]), peak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(sum)?.[1]) };
};
/** 스펙트럼 중심(에너지 무게중심)과 3kHz 위의 몫, 소리가 최고값에서 30dB 줄 때까지의 시간 */
const shape = (buf) => {
  const n = buf.length / 4;
  const d = new Float64Array(n);
  for (let i = 0; i < n; i++) d[i] = (buf.readInt16LE(i * 4) + buf.readInt16LE(i * 4 + 2)) / 65536;
  const N = 4096;
  const power = new Float64Array(N / 2);
  for (let o = 0; o + N <= n; o += N) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = d[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
    for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
      const a = (-2 * Math.PI * k) / len, c = Math.cos(a), s = Math.sin(a), y = i + k + len / 2, x = i + k;
      const tr = re[y] * c - im[y] * s, ti = re[y] * s + im[y] * c;
      re[y] = re[x] - tr; im[y] = im[x] - ti; re[x] += tr; im[x] += ti;
    }
    for (let k = 0; k < N / 2; k++) power[k] += re[k] ** 2 + im[k] ** 2;
  }
  let sum = 0, w = 0, high = 0;
  for (let k = 1; k < N / 2; k++) { const f = (k * 44100) / N; sum += power[k]; w += power[k] * f; if (f > 3000) high += power[k]; }
  // 꼬리: 10ms 토막의 크기
  const hop = 441;
  const env = [];
  for (let o = 0; o + hop <= n; o += hop) { let e = 0; for (let i = 0; i < hop; i++) e += d[o + i] ** 2; env.push(Math.sqrt(e / hop)); }
  const top = Math.max(...env), at = env.indexOf(top);
  let tail = at;
  for (let i = at; i < env.length; i++) if (env[i] > top * 0.0316) tail = i;
  return { hz: w / sum, high: high / sum, tail: (tail - at) / 100 };
};
const save = (name, buf) => { const f = join(tmp, `${name}.pcm`); writeFileSync(f, buf); return f; };
const encode = (file, name) => {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", "44100", "-ac", "2", "-i", file, "-c:a", "libmp3lame", "-b:a", "72k", join(out, `${name}.mp3`)]);
  return statSync(join(out, `${name}.mp3`)).size;
};

/** 파일로 남기는 것 (나머지는 표에만: 견본이 4MB를 넘지 않게) */
const FILE = { 효과음: "sfx", 배경음악: "music", 대장: "music-boss", "대장-보름달": "music-boss-moon", "대장-대왕": "music-boss-king", 엘리트: "music-elite-in-out", 깜깜: "music-dark-in-out", "완주 결과": "music-result-won", "쓰러진 결과": "music-result-lost" };
let total = 0;
console.log("| 견본 | 길이(초) | LUFS | 최고값(dBFS) | 중심(Hz) | 3kHz 위 |\n| --- | --- | --- | --- | --- | --- |");
for (const [tag, code] of Object.entries(js)) {
  const jobs = [["효과음", { calls: SHOW, seconds: last }], ["배경음악", { music: "play", seconds: tag === "새" ? 64 * 8 * 0.21 + 2 : 29 }]];
  if (tag === "새")
    jobs.push(
      ["대장", { music: "play", stage: 5, seconds: 72, scenes: [[0, { boss: "wool", bossHp: 1 }], [24, { boss: "wool", bossHp: 0.6 }], [48, { boss: "wool", bossHp: 0.3 }]] }],
      ["대장-보름달", { music: "play", stage: 10, seconds: 28, scenes: [[0, { boss: "moon", bossHp: 1 }]] }], ["대장-대왕", { music: "play", stage: 15, seconds: 28, scenes: [[0, { boss: "king", bossHp: 1 }]] }],
      ["엘리트", { music: "play", stage: 1, seed: 3, seconds: 40, scenes: [[13, { elite: true }], [26.5, {}]] }],
      ["깜깜", { music: "play", stage: 7, seconds: 40, scenes: [[12, { dark: true }], [26, {}]] }],
      ["젤리", { music: "play", stage: 2, seconds: 28 }], ["폭풍", { music: "play", stage: 8, seconds: 28 }], ["성", { music: "play", stage: 6, seconds: 28 }],
      ["메뉴", { music: "menu", seconds: 28 }], ["상점", { music: "shop", seconds: 28 }], ["완주 결과", { music: "won", seconds: 30 }], ["쓰러진 결과", { music: "lost", seconds: 30 }],
    );
  for (const [name, o] of jobs) {
    const buf = await render(code, o);
    const f = save(`${tag}-${name}`, buf);
    const L = loud(f), s = shape(buf);
    if (FILE[name]) total += encode(f, `${tag === "옛" ? "old" : "new"}-${FILE[name]}`);
    console.log(`| ${tag} ${name} | ${o.seconds.toFixed(0)} | ${L.lufs} | ${L.peak} | ${Math.round(s.hz)} | ${(s.high * 100).toFixed(1)}% |`);
  }
}
console.log(`견본 합계 ${(total / 1024).toFixed(0)}KB\n`);

if (process.argv.includes("--music")) { await b.close(); process.exit(0); }
const EACH = [["팡 (작은)", "pop", 3, 0], ["팡 (큰)", "pop", 6, 0], ["연쇄 4단", "pop", 3, 4], ["쿠션 2", "cushion", 2], ["붙음", "stick"], ["던지기", "throwBall"], ["맞음", "hit"], ["코인", "coin", 0.5], ["레벨업", "levelUp"], ["별", "star"], ["업적", "achieve"], ["보스", "boss"], ["폭탄", "bomb"], ["메뉴 톡", "tap"], ["초점 이동", "move"], ["카드 고르기", "pick"], ["안 됨", "nope"], ["코인 셈", "tally", 0.5], ["클리어", "clear"], ["완주", "win"]];
console.log("| 소리 | 최고값 옛 → 새 | LUFS 옛 → 새 | 중심 Hz 옛 → 새 | 30dB 주는 시간 옛 → 새 |\n| --- | --- | --- | --- | --- |");
for (const [title, ...call] of EACH) {
  const m = {};
  for (const [tag, code] of Object.entries(js)) {
    // 크기는 2.2초마다 여덟 번 거듭한 것으로, 모양은 한 번 난 것으로
    const one = await render(code, { calls: [[0.1, ...call]], seconds: 5 });
    const many = await render(code, { calls: Array.from({ length: 8 }, (_, i) => [0.1 + i * 2.2, ...call]), seconds: 18 });
    m[tag] = { ...shape(one), ...loud(save("one", many)) };
  }
  const [o, n] = [m["옛"], m["새"]];
  console.log(`| ${title} | ${o.peak} → ${n.peak} | ${o.lufs} → ${n.lufs} | ${Math.round(o.hz)} → ${Math.round(n.hz)} | ${o.tail.toFixed(2)} → ${n.tail.toFixed(2)} |`);
}
await b.close();
