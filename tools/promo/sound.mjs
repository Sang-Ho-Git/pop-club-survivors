/**
 * 홍보 영상의 소리. 밖에서 가져온 음원은 없다.
 *  - 효과음: 찍을 때 적어 둔 (이름, 인자, 프레임)을 게임의 합성기(web/audio.ts)에 같은 시각으로 다시 넣어 굽는다. 게임에서 나는 소리와 같다
 *  - 음악: 게임 배경 음악의 빠르기(8분음표 0.21초)·화음(도 라 파 솔)·가락 돌림·음색을 그대로 쓰고, 게임의 북·박수·물방울 소리로 박자를 얹어 영상 길이에 맞게 편곡했다
 */
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** 8분음표 (초). 게임의 판 음악과 같다 */
export const STEP = 0.21;
export const BAR = STEP * 8;

export async function renderSound(browser, plan, out) {
  const js = (await build({ entryPoints: [fileURLToPath(new URL("../../web/audio.ts", import.meta.url))], bundle: true, format: "iife", globalName: "A", write: false })).outputFiles[0].text;
  const p = await browser.newPage();
  await p.setContent("<title>sound</title>");
  await p.addScriptTag({ content: readFileSync(new URL("./music.js", import.meta.url), "utf8") });
  const b64 = await p.evaluate(async ([js, plan]) => {
    const rate = 48000;
    const ctx = new OfflineAudioContext(2, Math.ceil(plan.secs * rate), rate);
    const clock = { now: 0 };
    let a = 12345;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    performance.now = () => clock.now * 1000 + 1e6;
    window.setInterval = () => 0;
    const mix = ctx.createGain();
    mix.connect(ctx.destination);
    const sfxBus = ctx.createGain(); sfxBus.gain.value = plan.sfx ?? 1; sfxBus.connect(mix);

    // 장면마다 합성기를 따로 띄운다: 겹침 상한과 소리 간격이 게임에서처럼 장면 안에서만 걸린다
    for (const c of plan.clips) {
      const bus = ctx.createGain();
      bus.connect(sfxBus);
      bus.gain.setValueAtTime(c.gain ?? 1, 0);
      bus.gain.setValueAtTime(c.gain ?? 1, c.end + (c.ring ?? 0.12));
      bus.gain.linearRampToValueAtTime(0, c.end + (c.ring ?? 0.12) + 0.3);
      const live = [];
      const track = (node, end) => live.push({ node, end });
      const ac = {
        get currentTime() { return clock.now; }, sampleRate: rate, state: "running", destination: bus, resume() {}, suspend() {},
        createGain: () => ctx.createGain(), createWaveShaper: () => ctx.createWaveShaper(), createBiquadFilter: () => ctx.createBiquadFilter(), createBuffer: (...x) => ctx.createBuffer(...x),
        createOscillator: () => { const o = ctx.createOscillator(); const stop = o.stop.bind(o); o.stop = (t) => { track(o, t); stop(t); }; return o; },
        createBufferSource: () => { const o = ctx.createBufferSource(); const start = o.start.bind(o); o.start = (t) => { track(o, t + o.buffer.duration); start(t); }; return o; },
      };
      window.AudioContext = function () { return ac; };
      const A = new Function(`${js}; return A;`)();
      clock.now = 0;
      A.unlock();
      A.setVolume("sfx", 0.7);
      for (const [t, name, args] of [...c.events].sort((x, y) => x[0] - y[0])) {
        clock.now = t;
        for (let i = live.length - 1; i >= 0; i--) if (live[i].end <= t) { live[i].node.onended?.(); live.splice(i, 1); }
        A.sfx[name]?.(...args);
      }
    }
    window.promoMusic(ctx, mix, plan.music);
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const pcm = new Float32Array(L.length * 2);
    for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i]; pcm[i * 2 + 1] = R[i]; }
    const u = new Uint8Array(pcm.buffer);
    let s = "";
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  }, [js, plan]);
  await p.close();
  const pcm = Buffer.from(b64, "base64");
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(48000, 24); h.writeUInt32LE(48000 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(out, Buffer.concat([h, pcm]));
}
