/**
 * 예고 영상의 소리: 밖에서 가져온 음원은 없다.
 * 음악은 게임의 배경 음악(web/music.ts), 효과음은 찍을 때 게임이 낸 (이름, 인자, 시각)을 게임의 합성기(web/audio.ts)에 다시 넣어
 * OfflineAudioContext로 굽는다. 크기는 -14 LUFS로 맞춘다.
 */
import { build } from "esbuild";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * 효과음을 적는 손잡이(window.__heard)를 끼운 게임 (dist/trailer.html). npm run build:web으로 만든 파일에서 스크립트만 바꾼다.
 */
export async function buildRecording() {
  const hook = {
    name: "heard",
    setup(b) {
      b.onLoad({ filter: /web[\/\\]audio\.ts$/ }, ({ path }) => {
        const s = readFileSync(path, "utf8");
        const at = "if (gate(name)) make(...args);";
        if (!s.includes(at)) throw new Error(`web/audio.ts에 끼울 자리가 없다: ${at}`);
        return { contents: s.replace(at, "if (gate(name)) { (globalThis as any).__heard?.(name, args); make(...args); }"), loader: "ts" };
      });
    },
  };
  const out = await build({
    absWorkingDir: root, entryPoints: ["web/main.ts"], bundle: true, format: "iife", minify: true, target: "es2022", write: false, charset: "utf8", legalComments: "none",
    loader: { ".avif": "dataurl", ".txt": "text" }, plugins: [hook],
    define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(`${root}package.json`, "utf8")).version) },
  });
  const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script");
  const html = readFileSync(`${root}dist/pop-club-survivors.html`, "utf8").replace(/<script>[\s\S]*<\/script>/, () => `<script>${js}</script>`);
  writeFileSync(`${root}dist/trailer.html`, html);
  return `${root}dist/trailer.html`;
}

/**
 * secs: 길이(초). events: [초, 효과음 이름, 인자 배열]. music: [초, 분위기("menu"|"play"), 스테이지] (그때부터 그 곡).
 */
export async function renderTrailerSound(browser, { secs, events, music }, out) {
  const js = (await build({ stdin: { contents: 'export * from "./web/audio.ts"; export { musicTick, musicUntil } from "./web/music.ts";', resolveDir: root, loader: "ts" }, bundle: true, format: "iife", globalName: "A", write: false })).outputFiles[0].text;
  const p = await browser.newPage();
  await p.setContent("<title>sound</title>");
  const b64 = await p.evaluate(async ([js, secs, events, music]) => {
    const rate = 48000;
    const ctx = new OfflineAudioContext(2, Math.ceil(secs * rate), rate);
    let now = 0;
    let a = 12345;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    performance.now = () => now * 1000 + 1e6;
    window.setInterval = () => 0;
    // 게임이 쓰는 AudioContext 자리에 굽는 컨텍스트를 끼운다. 끝난 소리는 onended를 불러 겹침 상한이 풀리게 한다
    const live = [];
    const track = (node, end) => live.push({ node, end });
    const make = (k) => (...x) => ctx[k](...x);
    const ac = {
      get currentTime() { return now; }, sampleRate: rate, state: "running", destination: ctx.destination, resume() {}, suspend() {},
      createGain: make("createGain"), createWaveShaper: make("createWaveShaper"), createDynamicsCompressor: make("createDynamicsCompressor"), createConvolver: make("createConvolver"), createStereoPanner: make("createStereoPanner"), createBiquadFilter: make("createBiquadFilter"), createBuffer: make("createBuffer"),
      createOscillator: () => { const o = ctx.createOscillator(); const stop = o.stop.bind(o); o.stop = (t) => { track(o, t); stop(t); }; return o; },
      createBufferSource: () => { const o = ctx.createBufferSource(); const start = o.start.bind(o); o.start = (t = 0) => { track(o, t + (o.buffer?.duration ?? 0)); start(t); }; return o; },
    };
    window.AudioContext = function () { return ac; };
    const A = new Function(`${js}; return A;`)();
    A.unlock();
    // 울림은 누른 일이 끝난 뒤에 만들어진다
    await new Promise((r) => setTimeout(r, 50));
    A.setVolume("sfx", 0.7);
    A.setVolume("music", 0.6);
    const queue = [...events].sort((x, y) => x[0] - y[0]);
    const songs = [...music];
    for (now = 0; now < secs; now += 1 / 60) {
      for (let i = live.length - 1; i >= 0; i--) if (live[i].end <= now) { live[i].node.onended?.(); live.splice(i, 1); }
      if (songs.length && songs[0][0] <= now) {
        const [, mood, stage] = songs.shift();
        A.setMusicStage(stage, 1);
        A.setMusicMood(mood);
      }
      A.musicTick(false);
      while (queue.length && queue[0][0] <= now) { const [, name, args] = queue.shift(); A.sfx[name]?.(...args); }
    }
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const pcm = new Float32Array(L.length * 2);
    for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i]; pcm[i * 2 + 1] = R[i]; }
    const u = new Uint8Array(pcm.buffer);
    let s = "";
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  }, [js, secs, events, music]);
  await p.close();
  const pcm = Buffer.from(b64, "base64");
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(48000, 24); h.writeUInt32LE(48000 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  const raw = `${out}.raw.wav`;
  writeFileSync(raw, Buffer.concat([h, pcm]));
  const loud = (f) => {
    const s = spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
    const sum = s.slice(s.lastIndexOf("Summary"));
    return { i: Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)[1]), tp: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)[1]) };
  };
  const before = loud(raw);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", `volume=${(-14 - before.i).toFixed(2)}dB,aresample=192000,alimiter=limit=0.84:attack=2:release=60:level=false,aresample=48000,afade=t=out:st=${(secs - 0.8).toFixed(2)}:d=0.8`, "-c:a", "pcm_s24le", out]);
  const after = loud(out);
  console.log(`소리: 효과음 ${events.length}번, ${before.i} → ${after.i} LUFS, 봉우리 ${after.tp}dB`);
}
