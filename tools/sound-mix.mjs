/**
 * 실제 판의 소리를 통째로 녹음해 LUFS와 노드 수를 잰다 (효과음 + 음악, 저장된 음량이 없는 기본 설정).
 *   npm run build:web && node tools/sound-mix.mjs [--html 다른 빌드.html] [--seconds 60] [--save 폴더]
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const SECONDS = Number(arg("seconds", "60"));
const dir = arg("save", mkdtempSync(join(tmpdir(), "mix-")));
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), lang: "ko" });

const hook = () => {
  const c = (window.__count = { now: 0, max: 0, sources: 0, nodes: 0 });
  for (const f of ["createOscillator", "createBufferSource", "createGain", "createBiquadFilter", "createStereoPanner"]) {
    const real = BaseAudioContext.prototype[f];
    BaseAudioContext.prototype[f] = function () { c.nodes++; return real.call(this); };
  }
  for (const K of [OscillatorNode, AudioBufferSourceNode]) {
    const start = K.prototype.start;
    K.prototype.start = function (...a) {
      c.sources++;
      const wait = Math.max(0, (a[0] ?? 0) - this.context.currentTime) * 1000;
      setTimeout(() => (c.max = Math.max(c.max, ++c.now)), wait);
      this.addEventListener("ended", () => c.now--);
      return start.apply(this, a);
    };
  }
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !window.__rec) {
      const ctx = this.context;
      const ear = ctx.createScriptProcessor(4096, 2, 2);
      window.__rec = { on: false, parts: [], rate: ctx.sampleRate };
      ear.onaudioprocess = (e) => {
        if (!window.__rec.on) return;
        const [l, r] = [e.inputBuffer.getChannelData(0), e.inputBuffer.getChannelData(1)];
        const d = new Float32Array(l.length * 2);
        for (let i = 0; i < l.length; i++) { d[i * 2] = l[i]; d[i * 2 + 1] = r[i]; }
        window.__rec.parts.push(d);
      };
      connect.call(this, ear);
      connect.call(ear, ctx.destination);
    }
    return connect.call(this, to, ...rest);
  };
};
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const rows = [], often = [];
for (const [title, hash] of [["3스테이지", "#auto-hedgehog-s3-human"], ["14스테이지", "#auto-hedgehog-s14-human-god"], ["15스테이지 대왕", "#auto-hedgehog-s15-human-god"], ["끝없는 밤 28", "#auto-hedgehog-s28-human-god-endless"]]) {
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 }, locale: "ko-KR" })).newPage();
  p.on("pageerror", (e) => console.log("화면 오류:", e.message));
  await p.addInitScript(hook);
  await p.addInitScript((s) => { localStorage.setItem("pop-club-survivors-save-v1", s); localStorage.setItem("pop-club-survivors-hints-seen", "3"); }, save);
  await p.goto(html + hash);
  await p.waitForTimeout(800);
  await p.mouse.click(5, 5);
  await p.waitForTimeout(12_000);
  await p.evaluate(() => { Object.assign(window.__count, { max: 0, sources: 0, nodes: 0 }); window.__rec.on = true; for (const k of Object.keys(window.__pop.sounds ?? {})) delete window.__pop.sounds[k]; });
  await p.waitForTimeout(SECONDS * 1000);
  const { s, rate, count, sounds } = await p.evaluate(() => {
    window.__rec.on = false;
    const d = new Uint8Array(window.__rec.parts.reduce((a, x) => a + x.byteLength, 0));
    let o = 0;
    for (const x of window.__rec.parts) { d.set(new Uint8Array(x.buffer), o); o += x.byteLength; }
    let s = "";
    for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
    return { s: btoa(s), rate: window.__rec.rate, count: window.__count, sounds: { ...window.__pop.sounds } };
  });
  const f = join(dir, `${hash.slice(1)}.f32`);
  writeFileSync(f, Buffer.from(s, "base64"));
  const err = spawnSync("ffmpeg", ["-hide_banner", "-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", f, "-af", "ebur128=peak=sample", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const sum = err.slice(err.lastIndexOf("Summary"));
  const n = (re) => re.exec(sum)?.[1];
  rows.push(`| ${title} | ${n(/I:\s+(-?[\d.]+)/)} | ${n(/LRA:\s+(-?[\d.]+)/)} | ${n(/Peak:\s+(-?[\d.]+)/)} | ${count.max} | ${(count.sources / SECONDS).toFixed(1)} | ${(count.nodes / SECONDS).toFixed(1)} |`);
  often.push(`${title}: ${Object.entries(sounds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round((n * 60) / SECONDS)}`).join(" · ")}`);
  await p.context().close();
}
await b.close();
console.log(`| 판 (${SECONDS}초) | LUFS | 크기 폭(LU) | 최고값(dBFS) | 동시에 울린 소리 최고 | 초당 소리 | 초당 만든 노드 |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}`);
console.log(`\n소리마다 분당 횟수\n${often.join("\n")}`);
