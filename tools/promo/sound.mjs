/**
 * 홍보 영상의 소리. 밖에서 가져온 음원은 없다.
 *  - 효과음: 찍을 때 적어 둔 (이름, 인자, 프레임)을 게임의 합성기(web/audio.ts)에 같은 시각으로 다시 넣어 굽는다. 게임에서 나는 소리와 같다
 *  - 음악: 게임 배경 음악의 빠르기(8분음표 0.21초)·화음(도 라 파 솔)·가락 돌림을, 울림을 계산해 만든 악기(instruments.js: 칼림바·마림바·피치카토·콘트라베이스·건반·패드)로 편곡했다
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
  await p.addScriptTag({ content: readFileSync(new URL("./instruments.js", import.meta.url), "utf8") });
  await p.addScriptTag({ content: readFileSync(new URL("./sfx.js", import.meta.url), "utf8") });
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
    const sfxBus = ctx.createGain(); sfxBus.gain.value = plan.sfx ?? 1; 
    // 게임 소리는 그대로 쓰되, 방 하나에 있는 것처럼 살짝 울리고 귀를 찌르는 3~5kHz만 다듬는다
    const ease = ctx.createBiquadFilter(); ease.type = "peaking"; ease.frequency.value = 3900; ease.Q.value = 0.8; ease.gain.value = -4;
    const top = ctx.createBiquadFilter(); top.type = "highshelf"; top.frequency.value = 7500; top.gain.value = -3;
    sfxBus.connect(ease).connect(top).connect(mix);
    const I = window.promoInstruments(rate, Math.random), [rl, rr] = I.room(0.9, 0.01), rb = ctx.createBuffer(2, rl.length, rate);
    rb.copyToChannel(rl, 0); rb.copyToChannel(rr, 1);
    const room = ctx.createConvolver(), wet = ctx.createGain(); room.normalize = false; room.buffer = rb; wet.gain.value = 0.16;
    top.connect(room).connect(wet).connect(mix);

    // 장면마다 합성기를 따로 띄운다: 겹침 상한과 소리 간격이 게임에서처럼 장면 안에서만 걸린다
    // 새 음색(plan.voice가 "new")이면 같은 사건을 악기로 낸다
    if (plan.voice === "new") { ease.gain.value = 0; top.gain.value = 0; wet.gain.value = 0.11; }
    for (const c of plan.clips) {
      const bus = ctx.createGain();
      bus.connect(sfxBus);
      bus.gain.setValueAtTime(c.gain ?? 1, 0);
      bus.gain.setValueAtTime(c.gain ?? 1, c.end + (c.ring ?? 0.12));
      bus.gain.linearRampToValueAtTime(0, c.end + (c.ring ?? 0.12) + 0.3);
      if (plan.voice === "new") {
        const none = window.promoSfx(ctx, bus, room, I, Math.random)(c.events);
        if (none.length) throw new Error(`새 음색이 없는 소리: ${none.join(", ")}`);
        continue;
      }
      const live = [];
      const track = (node, end) => live.push({ node, end });
      const ac = {
        get currentTime() { return clock.now; }, sampleRate: rate, state: "running", destination: bus, resume() {}, suspend() {},
        createGain: () => ctx.createGain(), createWaveShaper: () => ctx.createWaveShaper(), createDynamicsCompressor: () => ctx.createDynamicsCompressor(), createConvolver: () => ctx.createConvolver(), createStereoPanner: () => ctx.createStereoPanner(), createBiquadFilter: () => ctx.createBiquadFilter(), createBuffer: (...x) => ctx.createBuffer(...x),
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
    window.promoNotes = [];
    window.promoMusic(ctx, mix, plan.music);
    // 다장조 밖의 음이 섞이면 바로 멈춘다 (귀로 못 들으니 셈으로 지킨다). 물방울(pl)은 음이 미끄러져 뺀다
    const NOTE = /^(ma|ka|pz|ky|bs|pdL|pdR|ce)(-?\d+)/;
    const wrong = window.promoNotes.map(([t, k]) => [t, NOTE.exec(k)]).filter(([, m]) => m && ![0, 2, 4, 5, 7, 9, 11].includes((((+m[2]) % 12) + 12) % 12));
    if (wrong.length) throw new Error(`조 밖의 음 ${wrong.length}개: ${wrong.slice(0, 5).map(([t, m]) => `${t.toFixed(2)}초 ${m[0]}`).join(", ")}`);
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
