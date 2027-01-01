import { bakeVoice, musicTick, musicVoices, openMusic, shiftFor, tuned } from "./music.ts";
import { celesta, drip, glass, kalimba, marimba, RATE, room, Tape, thump, wood } from "./synth.ts";
export { musicUntil, setMusicMood, setMusicScene, setMusicStage } from "./music.ts";

/**
 * 효과음 (트리 4.2 손맛). 파일 없이 합성한다: 재료는 synth.ts, 배경 음악은 music.ts.
 * 브라우저는 사용자가 한 번 누른 뒤에야 소리를 낼 수 있으므로, 첫 클릭·키 입력 때 unlock()을 부른다.
 * 콤보 음정: 연쇄 단계마다 5음계로 한 칸씩 올라간다 (도 레 미 솔 라 …).
 */

const PENTA = [0, 2, 4, 7, 9];
const MUTE_KEY = "pop-club-survivors-mute";

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
})();

const VOL_KEY = "pop-club-survivors-volume";
/** 볼륨 0~1 (효과음, 음악). 저장해 두고 다음에도 쓴다 */
const vol = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(VOL_KEY) ?? "null") as { sfx?: number; music?: number } | null;
    // 숫자가 아닌 값이 저장돼 있으면 기본값 (그대로 두면 음량에 NaN이 들어가 소리가 통째로 안 났다)
    const level = (x: unknown, d: number): number => (typeof x === "number" && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d);
    return { sfx: level(v?.sfx, 0.7), music: level(v?.music, 0.5) };
  } catch {
    return { sfx: 0.7, music: 0.5 };
  }
})();
let musicBus: GainNode | null = null;
/** 방 울림으로 보내는 두 갈래 (볼륨을 따른다)와, 울림이 나가는 칸 */
let sfxSend: GainNode | null = null;
let musicSend: GainNode | null = null;
let wetOut: GainNode | null = null;
const applyGain = (): void => {
  // 효과음 0.7이 전과 같은 크기(0.5)다
  if (master) master.gain.value = muted ? 0 : vol.sfx / 1.4;
  if (musicBus) musicBus.gain.value = muted ? 0 : vol.music * 0.5;
  if (sfxSend) sfxSend.gain.value = muted ? 0 : vol.sfx / 1.4;
  if (musicSend) musicSend.gain.value = muted ? 0 : vol.music * 0.5;
  // 끄면 남은 꼬리도 바로 멎는다
  if (wetOut) wetOut.gain.value = muted ? 0 : 1;
};
export function getVolume(kind: "sfx" | "music"): number {
  return vol[kind];
}
export function setVolume(kind: "sfx" | "music", v: number): void {
  vol[kind] = Math.min(1, Math.max(0, v));
  try {
    localStorage.setItem(VOL_KEY, JSON.stringify(vol));
  } catch {
    // 기억하지 못해도 지금은 적용된다
  }
  applyGain();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {
    // 기억하지 못해도 지금은 적용된다
  }
  applyGain();
}

/** 창을 떠나 있는 동안: 소리를 멈추고 새 소리도 만들지 않는다 (돌아왔을 때 밀린 소리가 한꺼번에 나지 않게) */
let asleep = false;
export function setAsleep(on: boolean): void {
  asleep = on;
  if (!ac) return;
  if (on) void ac.suspend();
  else void ac.resume();
}

/** 넘치기 전의 소리는 그대로 두고, LIMIT_FROM을 넘는 부분만 1.0 아래로 둥글게 누른다 */
const LIMIT_FROM = 0.8;
export const softClip = (v: number): number => {
  const a = Math.abs(v);
  return a <= LIMIT_FROM ? v : Math.sign(v) * (LIMIT_FROM + (1 - LIMIT_FROM) * Math.tanh((a - LIMIT_FROM) / (1 - LIMIT_FROM)));
};
/**
 * 스피커 앞의 마지막 칸. 볼륨을 끝까지 올리고 효과음이 몰리면 겹치는 운에 따라 1.0을 넘어 찢어지는 소리가 났다 (tools/sound-check.mjs, 최고 1.06).
 * 효과음은 그 앞에서 압축기(squeeze)로 먼저 고르게 누르고, 여기는 음악까지 더한 뒤의 안전판이다. 곡선은 -1~1만 받으므로 4배까지의 소리를 줄여 넣는다.
 */
function softLimit(ctx: AudioContext): AudioNode {
  const pre = ctx.createGain();
  pre.gain.value = 0.25;
  const shape = ctx.createWaveShaper();
  const n = 8193;
  shape.curve = Float32Array.from({ length: n }, (_, i) => softClip(((i / (n - 1)) * 2 - 1) * 4));
  pre.connect(shape);
  shape.connect(ctx.destination);
  return pre;
}

/** 효과음끼리 몰릴 때 고르게 눌러 한 덩이로 들리게. 압축기는 스스로 1.8배쯤 키우므로 그만큼 뒤에서 되돌린다 */
function squeeze(ctx: AudioContext): [AudioNode, AudioNode] {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -16;
  c.knee.value = 14;
  c.ratio.value = 3;
  c.attack.value = 0.004;
  c.release.value = 0.16;
  const back = ctx.createGain();
  back.gain.value = 0.56;
  c.connect(back);
  return [c, back];
}

/**
 * 전체 크기. 전에는 실제 판이 -30 LUFS로 다른 게임(-16~-14)보다 훨씬 작았다. 올린 만큼 튀어나오는 봉우리는 리미터가 누른다
 * (tools/sound-mix.mjs로 잰다). 리미터도 스스로 1.5배쯤 키우므로 LOUD에는 그 몫이 빠져 있다.
 */
const LOUD = 2.2;
function loudness(ctx: AudioContext, out: AudioNode): AudioNode {
  const up = ctx.createGain();
  up.gain.value = LOUD;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -6;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.12;
  up.connect(lim).connect(out);
  return up;
}

export function unlock(): void {
  if (ac) {
    if (ac.state === "suspended") void ac.resume();
    return;
  }
  try {
    ac = new AudioContext();
    master = ac.createGain();
    const out = loudness(ac, softLimit(ac));
    const [into, from] = squeeze(ac);
    master.connect(into);
    from.connect(out);
    musicBus = ac.createGain();
    musicBus.connect(out);
    // 방 울림 하나를 모두가 나눠 쓴다: 보내는 양만 소리마다 다르다
    sfxSend = ac.createGain();
    musicSend = ac.createGain();
    wetOut = ac.createGain();
    const conv = ac.createConvolver();
    conv.normalize = false;
    // 울림의 꼴은 처음 누른 일이 끝난 뒤에 만든다: 저사양에서 첫 누름이 그만큼 덜 걸린다 (그 사이 몇 ms는 울림만 없다)
    const made = ac;
    setTimeout(() => {
      const [l, r] = room(0.9, made.sampleRate);
      const ir = made.createBuffer(2, l.length, made.sampleRate);
      ir.getChannelData(0).set(l);
      ir.getChannelData(1).set(r);
      conv.buffer = ir;
    }, 0);
    sfxSend.connect(conv);
    musicSend.connect(conv);
    conv.connect(wetOut);
    wetOut.connect(out);
    applyGain();
    openMusic(ac, musicBus, musicSend);
    setInterval(() => musicTick(muted || vol.music <= 0), 120);
    warmUp();
  } catch {
    ac = null;
  }
}

/** 동시에 울리는 소리의 상한: 한꺼번에 몰리면 새 소리를 버린다 (겹친 음량이 합쳐져 깨지는 것도 막는다) */
export const MAX_VOICES = 32;
let voices = 0;
export const voiceCount = (): number => voices;
function hold(node: AudioBufferSourceNode, done?: () => void): void {
  voices++;
  node.onended = () => {
    voices--;
    done?.();
  };
}

/** 같은 소리를 다시 낼 수 있을 때까지의 간격 (ms). 같은 틱에 수십 번 불려도 한 번만 난다 */
export const SOUND_GAP: Record<string, number> = {
  pop: 25, stick: 60, cushion: 45, hit: 120, warn: 300, throwBall: 50, chest: 180, whistle: 150,
  clear: 400, levelUp: 200, tick: 200, boss: 800, evolve: 500, bomb: 200, boom: 120, heal: 150,
  death: 1000, revive: 1000, unlock: 600, win: 2000, buy: 80, frost: 250, gust: 250,
  moon: 800, eclipse: 1000, eclipseEnd: 1000, beam: 300, altar: 600, parade: 600,
  dailyStart: 600, dailyDone: 2000, toggle: 80, star: 800, found: 800, zap: 200, starfall: 150, swap: 250, gulp: 300, echo: 150, bank: 400, armorBreak: 150, thread: 250, clap: 250, sand: 400, drum: 450, drumCome: 1000,
  tap: 40, back: 60, move: 35, pick: 120, start: 300, nope: 180, tally: 45, tallyEnd: 400, pause: 150,
  forkOpen: 800, forkPick: 400, coin: 110, bankFull: 600, armorUp: 300, stamp: 800, milestone: 1500, achieve: 800, card: 800,
};
const lastPlayed: Record<string, number> = {};
let started = 0;
/** 지금까지 낸 효과음 수: 단추를 누른 뒤 그대로면 '제 소리가 없는 단추'라 기본 "톡"을 낸다 */
export const soundCount = (): number => started;
/** 이름마다 낸 수 (점검용: 너무 잦은 소리를 찾는다. tools/sound-mix.mjs) */
export const soundTally: Record<string, number> = {};
function gate(name: string): boolean {
  const now = performance.now();
  if (now - (lastPlayed[name] ?? -1e9) < (SOUND_GAP[name] ?? 0)) return false;
  lastPlayed[name] = now;
  started++;
  soundTally[name] = (soundTally[name] ?? 0) + 1;
  return true;
}

/** 구워 둔 소리. 처음 쓸 때 굽고(한 개 몇 ms), 켜진 뒤 한가할 때 미리 다 굽는다 */
const baked = new Map<string, AudioBuffer>();
function buffer(key: string): AudioBuffer | null {
  if (!ac) return null;
  let b = baked.get(key);
  if (!b) {
    const make = RECIPES[key];
    if (!make) return null;
    const d = make();
    b = ac.createBuffer(1, d.length, RATE);
    b.getChannelData(0).set(d);
    baked.set(key, b);
  }
  return b;
}
function warmUp(): void {
  const jobs = [...musicVoices().map((k) => () => bakeVoice(k)), ...Object.keys(RECIPES).map((k) => () => buffer(k))];
  const next = (): void => {
    const job = jobs.shift();
    if (!job) return;
    job();
    setTimeout(next, 12);
  };
  setTimeout(next, 60);
}

/** 몇 초씩 이어지는 징글. 새 판이 시작되면 남은 꼬리를 줄여 끈다 */
const JINGLES = new Set(["win", "death", "unlock", "dailyDone"]);
const jingles = new Set<() => void>();
export function hushJingles(): void {
  for (const hush of jingles) hush();
  jingles.clear();
}

interface Play {
  /** 크기 (표본의 가장 큰 값 기준) */
  v: number;
  /** 높이 배수 */
  rate?: number;
  delay?: number;
  /** 좌우 -1~1 */
  pan?: number;
  /** 방 울림으로 보내는 양 */
  wet?: number;
  /** 높이를 흩는 폭 (0.03 = ±3%). 음이 있는 소리는 거의 흩지 않는다 */
  loose?: number;
  /** 이만큼 울리고 있으면 양보한다: 자주 나는 소리가 칸을 다 채워 보스·레벨업 소리가 빠지지 않게 */
  yieldAt?: number;
}
/** 구운 소리 하나를 튼다: 버퍼 → 크기 → (좌우) → 효과음 줄기, 그리고 방 울림으로 조금 */
function play(key: string, { v, rate = 1, delay = 0, pan = 0, wet = 0.12, loose = 0.004, yieldAt = MAX_VOICES }: Play): void {
  if (!ac || !master || muted || getVolume("sfx") <= 0 || asleep || voices >= Math.min(MAX_VOICES, yieldAt)) return;
  const b = buffer(key);
  if (!b) return;
  const src = ac.createBufferSource();
  src.buffer = b;
  // 같은 소리가 되풀이돼도 기계 같지 않게 높이와 세기를 조금씩 흩는다
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * loose);
  const gn = ac.createGain();
  // (좌우 칸은 가운데에서 한쪽마다 0.71배로 주므로 그만큼 되돌린다)
  gn.gain.value = v * (0.9 + Math.random() * 0.2) * (pan ? Math.SQRT2 : 1);
  src.connect(gn);
  let out: AudioNode = gn;
  if (pan) {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-0.75, Math.min(0.75, pan));
    gn.connect(p);
    out = p;
  }
  out.connect(master);
  let done: (() => void) | undefined;
  if (JINGLES.has(key)) {
    const ctx = ac;
    const hush = (): void => {
      gn.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      src.stop(ctx.currentTime + 0.3);
    };
    jingles.add(hush);
    done = () => void jingles.delete(hush);
  }
  if (wet > 0 && sfxSend) {
    const w = ac.createGain();
    w.gain.value = wet;
    out.connect(w).connect(sfxSend);
  }
  hold(src, done);
  src.start(ac.currentTime + delay);
}

/** 음이 오르는 마지막 단계 (3옥타브, 약 4.2kHz). 그보다 긴 연쇄는 끝없는 밤에서 들리지 않는 높이(25kHz)까지 올라가 브라우저가 잘랐다 */
const COMBO_TOP = 15;

/** 연쇄 단계 step의 음 (Hz). 단계가 오를수록 5음계로 한 칸씩 */
export function comboPitch(step: number): number {
  const at = Math.min(step, COMBO_TOP);
  const octave = Math.floor(at / PENTA.length);
  const semis = (PENTA[at % PENTA.length] as number) + 12 * octave;
  return 523.25 * Math.pow(2, semis / 12);
}

/** 도(C5)에서 반음 s만큼 */
const note = (s: number): number => 523.25 * Math.pow(2, s / 12);
const tape = (sec: number, fill: (t: Tape) => void, soft = 0): (() => Float32Array) => () => {
  const t = new Tape(sec);
  fill(t);
  if (soft) t.soften(soft);
  return t.bake();
};
/** 차례로 울리는 음들 */
const run = (t: Tape, voice: typeof kalimba, steps: number[], gap: number, amp = 1, at = 0): void => steps.forEach((s, i) => voice(t, at + i * gap, note(s), amp * (0.86 + 0.14 * (i / Math.max(1, steps.length - 1)))));

/** 팡 하나: 몸통(f0 → f1), 막, 물기, 물방울 drops개. k마다 물방울의 자리와 높이가 다르다 */
const burst = (sec: number, f0: number, f1: number, glide: number, tau: number, drops: number, k: number): (() => Float32Array) => tape(sec, (t) => {
  t.slide(0, f0, f1, glide, tau, 1, 0.0012).slide(0, f0 * 2, f1 * 2, glide, tau * 0.8, 0.26, 0.0012).slide(0, f0 * 3, f1 * 3, glide, tau * 0.6, 0.09, 0.0012);
  t.hiss(0, 0.014, 1.5, 4200, 3600, 0.6, 0.04, 3);
  t.hiss(0.004, 0.12 + tau, 0.62, 3200, 2000, 0.6, 0.04, 3);
  for (let i = 0; i < drops; i++) {
    const at = 0.018 + (((i * 5 + k * 3) % drops) / drops) * (0.09 + tau) + (k % 3) * 0.004;
    const f = 700 * Math.pow(3, ((i * 0.618 + k * 0.37) % 1));
    drip(t, at, f, 0.17 - 0.1 * (i / drops), 1.45, 0.012 + 0.008 * ((i + k) % 3));
  }
}, 12000);

/** 연쇄 음의 표본: 옥타브마다 하나를 굽고 사이는 높이를 바꿔 튼다 */
const NOTE_BASES = [523.25, 1046.5, 2093];

/**
 * 1/1 소리의 재료: 단순한 파형(삼각·사인)만 겹치던 것을, 물방울·나무·칼림바·종으로 다시 만들었다.
 * 이름마다 한 번 굽는다. 크기는 1로 맞춰 두고 틀 때 정한다.
 */
const RECIPES: Record<string, () => Float32Array> = {
  // 팡: 막이 찢기는 짧은 결 + 높이가 뚝 떨어지는 둥근 "폭" + 물기 + 흩어지는 물방울. 넷을 돌려 쓴다.
  // 이야기 영상의 팡(docs/2026-12-31-이야기-영상-소리.md)과 같은 층이고, 작은 스피커에서도 들리게 몸통만 조금 높다
  ...Object.fromEntries([0, 1, 2, 3].map((k) => [`pop${k}`, burst(0.3, 400 + k * 25, 118 + k * 6, 0.02, 0.042, 5, k)])),
  // 큰 팡: 더 낮고 길게, 물방울도 많이
  ...Object.fromEntries([0, 1].map((k) => [`popBig${k}`, burst(0.55, 320 + k * 25, 80 + k * 6, 0.028, 0.1, 8, k + 4)])),
  // 연쇄: 마림바의 몸에 유리의 반짝임
  ...Object.fromEntries(NOTE_BASES.map((f, i) => [`chain${i}`, tape(0.95 - i * 0.2, (t) => {
    marimba(t, 0, f, 0.8);
    kalimba(t, 0.002, f, 0.42);
    glass(t, 0.006, f * 2, 0.17);
  })])),
  // 가장 자주 나는 둘(던지기는 초당 두 번)은 셋씩 만들어 돌려 쓴다
  ...Object.fromEntries([0, 1, 2].flatMap((k) => [
    [`throw${k}`, tape(0.24, (t) => {
      t.hiss(0, 0.16 + k * 0.012, 1, 620 + k * 110, 2400 - k * 260, 1.1, 0.38 + k * 0.08, 1.6);
      t.slide(0, 290 + k * 26, 440 + k * 40, 0.05, 0.05, 0.3 - k * 0.05, 0.012);
    }, 5000)],
    [`stick${k}`, tape(0.14, (t) => {
      t.slide(0, 430 + k * 45, 250 + k * 22, 0.014, 0.034 - k * 0.004, 1, 0.002);
      t.hiss(0, 0.02, 0.3 + k * 0.1, 1200 + k * 300, 700, 0.8);
    })],
  ])),
  cushion: tape(0.2, (t) => {
    wood(t, 0, 880, 1);
    t.ring(0, 440, 0.35, 0.03);
  }, 9000),
  hit: tape(0.42, (t) => {
    thump(t, 0, 78, 0.8, 0.12);
    t.slide(0, 330, 165, 0.03, 0.06, 0.95, 0.002);
    t.hiss(0, 0.07, 1.3, 850, 300, 0.7, 0.03);
  }, 3200),
  whistle: tape(0.5, (t) => {
    t.hiss(0, 0.42, 1, 650, 2100, 0.8, 0.35, 1.5);
    t.hiss(0.02, 0.34, 0.35, 1500, 4200, 1.4, 0.4, 1.6);
    [[0.12, 620], [0.19, 850], [0.26, 1130]].forEach(([d, f]) => drip(t, d!, f!, 0.2, 1.5, 0.028));
  }, 7000),
  levelUp: tape(1.3, (t) => {
    run(t, celesta, [0, 4, 7, 12], 0.075);
    [12, 16, 19].forEach((s) => glass(t, 0.31, note(s), 0.26));
    t.hiss(0.26, 0.4, 0.1, 5200, 8200, 1.5, 0.3);
  }),
  tick: tape(0.16, (t) => {
    wood(t, 0, 620, 1);
    drip(t, 0, 620, 0.4, 1.2, 0.03);
  }, 7000),
  warn: tape(0.6, (t) => {
    [0, 0.17].forEach((d) => {
      t.slide(d, 330, 225, 0.05, 0.075, 1, 0.006);
      t.ring(d, 165, 0.4, 0.08, 0.006);
      wood(t, d, 330, 0.25);
    });
  }, 3800),
  // 보스: 낮은 패드가 부풀고, 부드러운 큰북 둘이 받친다
  boss: tape(1.7, (t) => {
    // 작은 스피커는 100Hz 아래를 못 낸다: 두 옥타브 위까지 겹쳐 어디서나 들리게
    [65.4, 130.8, 196, 261.6, 311.1].forEach((f, i) => {
      t.ring(0, f, 0.42 - i * 0.04, 0.6, 0.28);
      t.ring(0, f * 1.006, 0.3 - i * 0.03, 0.6, 0.3);
    });
    thump(t, 0, 62, 0.8, 0.2);
    thump(t, 0.42, 70, 0.55, 0.16);
    thump(t, 0.6, 62, 0.75, 0.22);
    t.hiss(0, 0.9, 0.2, 180, 620, 0.7, 0.6);
    [0.66, 0.8].forEach((d, i) => drip(t, d, 280 + i * 90, 0.18, 1.6, 0.05));
  }, 3600),
  chest: tape(1, (t) => {
    run(t, kalimba, [7, 12, 16, 19], 0.06);
    [24, 28].forEach((s, i) => glass(t, 0.2 + i * 0.06, note(s), 0.16));
  }),
  clear: tape(1.9, (t) => {
    run(t, kalimba, [0, 4, 7, 12, 16, 19], 0.08, 0.9);
    [0, 4, 7, 12].forEach((s) => celesta(t, 0.5, note(s), 0.4));
    [12, 16, 19].forEach((s) => glass(t, 0.5, note(s), 0.16));
    thump(t, 0.5, 65, 0.4, 0.2);
    t.hiss(0.44, 0.6, 0.08, 4800, 8000, 1.4, 0.15);
  }),
  evolve: tape(1.9, (t) => {
    t.slide(0, 130, 523, 0.2, 0.32, 0.5, 0.05);
    t.hiss(0, 0.52, 0.42, 500, 4600, 1, 0.8);
    [0, 7, 12, 16].forEach((s) => celesta(t, 0.46, note(s), 0.45));
    run(t, glass, [16, 19, 24, 28], 0.07, 0.3, 0.56);
    thump(t, 0.46, 60, 0.6, 0.22);
  }),
  bomb: tape(0.85, (t) => {
    thump(t, 0, 58, 0.9, 0.16);
    t.slide(0, 420, 150, 0.04, 0.09, 0.6, 0.002);
    t.hiss(0, 0.42, 1.5, 1500, 260, 0.6, 0.02, 2.6);
    [0.06, 0.1, 0.15, 0.21, 0.28].forEach((d, i) => drip(t, d, 620 + ((i * 410) % 700), 0.2 - i * 0.02, 1.6, 0.026));
  }, 5200),
  boom: tape(0.5, (t) => {
    thump(t, 0, 62, 1, 0.12);
    t.hiss(0, 0.24, 0.8, 1500, 320, 0.6, 0.02, 2.4);
  }, 5000),
  heal: tape(0.9, (t) => {
    [[0, 4], [0.09, 7], [0.18, 12]].forEach(([d, s]) => {
      celesta(t, d!, note(s! - 12), 0.8);
      drip(t, d!, note(s! - 12), 0.18, 1.3, 0.05);
    });
  }, 6000),
  death: tape(1.7, (t) => {
    [[0, 3], [0.24, 0], [0.48, -4]].forEach(([d, s]) => {
      marimba(t, d!, note(s! - 12), 0.9);
      t.slide(d!, note(s! - 12), note(s! - 14), 0.16, 0.2, 0.3, 0.02);
    });
    thump(t, 0.72, 49, 0.9, 0.26);
  }, 3600),
  revive: tape(1.4, (t) => {
    t.slide(0, 180, 720, 0.14, 0.24, 0.45, 0.05);
    t.hiss(0, 0.3, 0.2, 700, 3600, 1, 0.75);
    run(t, celesta, [7, 12, 16, 19], 0.07, 0.8, 0.24);
  }),
  unlock: tape(1.5, (t) => {
    run(t, celesta, [0, 4, 7], 0.11, 0.85);
    [12, 16, 19].forEach((s) => glass(t, 0.33, note(s), 0.36));
    kalimba(t, 0.33, note(12), 0.6);
  }),
  win: tape(3, (t) => {
    run(t, kalimba, [0, 4, 7, 12, 7, 12, 16], 0.13, 0.85);
    [-12, 0, 4, 7, 12, 16].forEach((s) => celesta(t, 0.95, note(s), 0.36));
    run(t, glass, [19, 24, 28, 31], 0.1, 0.16, 1.05);
    thump(t, 0, 65, 0.35, 0.18);
    thump(t, 0.95, 52, 0.55, 0.26);
    t.hiss(0.85, 1.1, 0.08, 4600, 8200, 1.3, 0.12);
  }),
  buy: tape(0.7, (t) => {
    celesta(t, 0, note(16), 0.8);
    celesta(t, 0.065, note(21), 1);
    t.hiss(0, 0.02, 0.2, 5200, 4200, 1.5);
  }),
  moon: tape(1.9, (t) => run(t, glass, [19, 23, 26], 0.18, 0.8, 0.3)),
  eclipse: tape(1.3, (t) => {
    t.slide(0, 640, 98, 0.3, 0.42, 1, 0.03);
    t.slide(0.04, 430, 73, 0.3, 0.42, 0.5, 0.03);
    t.hiss(0, 0.8, 0.4, 1700, 200, 0.7, 0.1);
  }, 3000),
  eclipseEnd: tape(1.3, (t) => {
    t.slide(0, 200, 780, 0.14, 0.22, 0.6, 0.05);
    run(t, glass, [12, 16, 19], 0.08, 0.7, 0.28);
  }),
  beam: tape(0.7, (t) => {
    t.slide(0, 520, 1500, 0.16, 0.3, 0.55, 0.12);
    t.hiss(0, 0.5, 0.34, 2600, 6200, 2, 0.8);
    glass(t, 0.36, note(24), 0.4);
  }),
  altar: tape(1.3, (t) => {
    thump(t, 0, 82, 1, 0.16);
    thump(t, 0.2, 82, 1, 0.16);
    marimba(t, 0.4, note(-10), 0.9);
    marimba(t, 0.4, note(-3), 0.6);
    t.ring(0.4, note(-22), 0.4, 0.3, 0.05);
  }, 3600),
  parade: tape(0.9, (t) => [0, 4, 7, 4, 9, 12].forEach((s, i) => {
    marimba(t, i * 0.09, note(s), 0.8);
    drip(t, i * 0.09, note(s), 0.3, 1.4, 0.03);
  })),
  dailyStart: tape(1.1, (t) => {
    [0, 0.16].forEach((d) => marimba(t, d, note(0), 0.8));
    [7, 12, 16].forEach((s) => celesta(t, 0.32, note(s), 0.55));
  }),
  dailyDone: tape(1.4, (t) => {
    run(t, kalimba, [0, 4, 7, 12], 0.1);
    glass(t, 0.3, note(24), 0.2);
  }),
  toggle: tape(0.16, (t) => {
    drip(t, 0, 520, 1, 1.45, 0.032);
    wood(t, 0, 760, 0.35);
  }, 6000),
  star: tape(1.5, (t) => {
    run(t, celesta, [12, 16, 19], 0.1, 0.8);
    glass(t, 0.3, note(24), 0.4);
  }),
  found: tape(0.7, (t) => run(t, kalimba, [9, 14], 0.1, 0.9)),
  frost: tape(0.6, (t) => {
    t.hiss(0, 0.22, 0.7, 4600, 7000, 2.4, 0.2);
    [0.02, 0.06, 0.11].forEach((d, i) => glass(t, d, 1850 + i * 520, 0.26));
  }),
  zap: tape(0.3, (t) => {
    [0, 0.022, 0.05].forEach((d, i) => t.hiss(d, 0.03, 0.9 - i * 0.2, 3600 + i * 900, 2600, 2.6, 0.04));
    t.slide(0, 1300, 480, 0.02, 0.05, 0.4, 0.001);
  }, 8000),
  starfall: tape(0.8, (t) => run(t, glass, [19, 24], 0.06, 0.8)),
  swap: tape(0.34, (t) => {
    t.slide(0, 440, 820, 0.03, 0.06, 1, 0.006);
    t.slide(0.09, 880, 520, 0.03, 0.06, 0.8, 0.006);
  }, 5000),
  gulp: tape(0.36, (t) => {
    t.slide(0, 340, 140, 0.035, 0.06, 1, 0.006);
    drip(t, 0.12, 230, 0.9, 2.1, 0.045);
    t.hiss(0, 0.1, 0.25, 700, 300, 0.8, 0.2);
  }, 3600),
  echo: tape(0.9, (t) => [0, 0.14, 0.28].forEach((d, i) => kalimba(t, d, note(6 - 12 + 12), 0.9 * Math.pow(0.48, i)))),
  armorBreak: tape(0.7, (t) => {
    t.slide(0, 700, 330, 0.02, 0.045, 0.7, 0.001);
    [2100, 2940, 3700, 4500].forEach((f, i) => glass(t, 0.008 + i * 0.022, f, 0.34 - i * 0.05));
    t.hiss(0, 0.12, 0.7, 4600, 2600, 1.6, 0.03);
  }),
  bank: tape(1, (t) => {
    run(t, celesta, [16, 19, 24, 21, 28], 0.045, 0.7);
    t.hiss(0.04, 0.24, 0.3, 5600, 3600, 1.8, 0.2);
  }),
  forkOpen: tape(1.4, (t) => {
    t.ring(0, note(-17), 0.6, 0.3, 0.16);
    t.ring(0, note(-10), 0.35, 0.3, 0.2);
    run(t, celesta, [4, 7, 11], 0.12, 0.6, 0.2);
  }),
  forkBusy: tape(0.8, (t) => run(t, marimba, [0, 2, 4, 7, 9], 0.045, 0.9)),
  forkPact: tape(1.3, (t) => {
    thump(t, 0, 78, 0.9, 0.16);
    t.slide(0, 330, 165, 0.07, 0.12, 0.5, 0.004);
    [7, 11, 14].forEach((s) => celesta(t, 0.2, note(s), 0.36));
  }),
  forkWay: tape(0.8, (t) => run(t, kalimba, [7, 12], 0.09, 0.9)),
  coin: tape(0.6, (t) => {
    celesta(t, 0, note(19), 0.6);
    celesta(t, 0.045, note(24), 1);
  }),
  bankFull: tape(1, (t) => run(t, celesta, [19, 24, 28], 0.07, 0.9)),
  armorUp: tape(0.8, (t) => {
    t.slide(0, 360, 720, 0.07, 0.11, 0.8, 0.02);
    glass(t, 0.14, note(12), 0.4);
  }),
  stampDown: tape(0.5, (t) => {
    thump(t, 0, 70, 1, 0.11);
    wood(t, 0, 300, 0.5);
    t.hiss(0, 0.06, 0.6, 1100, 380, 0.7);
  }, 4200),
  stampUp: tape(0.9, (t) => celesta(t, 0, note(0), 1)),
  milestone: tape(1.9, (t) => {
    run(t, kalimba, [0, 7, 12], 0.14, 0.9);
    [0, 4, 7].forEach((s) => celesta(t, 0.45, note(s + 12), 0.34));
    run(t, glass, [19, 24, 28], 0.11, 0.2, 0.6);
    thump(t, 0.45, 65, 0.4, 0.2);
  }),
  achieve: tape(1.2, (t) => {
    celesta(t, 0, note(12), 0.9);
    celesta(t, 0.13, note(19), 1);
    glass(t, 0.13, note(24), 0.2);
  }),
  card: tape(1.1, (t) => {
    t.hiss(0, 0.16, 0.5, 1800, 6000, 1.4, 0.6);
    run(t, celesta, [12, 16, 19, 24], 0.06, 0.7, 0.08);
  }),
  clap: tape(0.3, (t) => [0, 0.09].forEach((d) => [0, 0.007, 0.015].forEach((e, i) => t.hiss(d + e, 0.05, 0.6 + i * 0.2, 1500, 1100, 1.3, 0.02, 3)))),
  sand: tape(0.5, (t) => {
    t.hiss(0, 0.42, 0.8, 4200, 2400, 1.2, 0.3, 1.5);
    t.slide(0, 480, 260, 0.1, 0.12, 0.5, 0.03);
  }, 6000),
  thread: tape(0.4, (t) => {
    t.pluck(0, 330, 1, 0.12, 0.72);
    t.slide(0, 340, 560, 0.05, 0.07, 0.4, 0.004);
  }, 4200),
  drum: tape(0.4, (t) => thump(t, 0, 66, 1, 0.11), 2600),
  drumCome: tape(1.1, (t) => [0, 0.26, 0.4].forEach((d, i) => thump(t, d, 58, i === 1 ? 0.75 : 1, 0.17)), 2600),
  gust: tape(0.34, (t) => t.hiss(0, 0.32, 1, 420, 1500, 0.8, 0.4, 1.6), 4200),
  // 메뉴: 한 가족의 작은 물방울과 나무
  tap: tape(0.14, (t) => {
    drip(t, 0, 560, 1, 1.35, 0.026);
    wood(t, 0, 900, 0.28);
  }, 6000),
  back: tape(0.16, (t) => {
    drip(t, 0, 560, 1, 0.66, 0.03);
    wood(t, 0, 620, 0.25);
  }, 5000),
  move: tape(0.07, (t) => wood(t, 0, 1050, 1), 6000),
  pick: tape(0.8, (t) => run(t, kalimba, [2, 7], 0.06, 0.9)),
  start: tape(0.9, (t) => run(t, kalimba, [-5, 0, 4], 0.055, 0.9)),
  nope: tape(0.3, (t) => {
    wood(t, 0, 235, 1);
    wood(t, 0.085, 196, 1);
    t.ring(0, 118, 0.4, 0.04).ring(0.085, 98, 0.4, 0.05);
  }, 2600),
  tally: tape(0.12, (t) => {
    wood(t, 0, 1180, 0.6);
    t.ring(0, 2360, 0.5, 0.022);
  }),
  tallyEnd: tape(0.9, (t) => {
    celesta(t, 0, note(19), 0.7);
    celesta(t, 0.06, note(24), 1);
  }),
  pause: tape(0.18, (t) => {
    drip(t, 0, 520, 1, 0.66, 0.04);
    wood(t, 0, 520, 0.3);
  }, 4200),
  resume: tape(0.18, (t) => {
    drip(t, 0, 440, 1, 1.5, 0.04);
    wood(t, 0, 660, 0.3);
  }, 5000),
};

/** 변형 돌려 쓰기: 소리마다 따로 센다 (함께 세면 던지기·붙음·팡이 늘 같은 짝으로 맞물린다) */
const turns: Record<string, number> = {};
const next = (name: string, n: number): string => `${name}${(turns[name] = ((turns[name] ?? 0) + 1) % n)}`;
/** 배경 음악의 화음과 반음으로 부딪치지 않게 옮긴 높이 */
function inTune(f: number): number {
  const s = Math.round(12 * Math.log2(f / 523.25));
  return f * Math.pow(2, (tuned(s) - s) / 12);
}
/** 높이 f의 연쇄 음을 가까운 표본으로 */
function chime(hz: number, p: Play): void {
  const f = inTune(hz);
  const i = f < 880 ? 0 : f < 1760 ? 1 : 2;
  play(`chain${i}`, { yieldAt: 22, ...p, rate: f / NOTE_BASES[i]! });
}
/** 구운 소리 하나를 그대로 */
const one = (key: string, v: number, wet = 0.14, delay = 0): void => play(key, { v, wet, delay, rate: toChord(key, delay) });
/** 화음이 들어 있는 긴 소리와 그 바탕음(도에서 반음): 지금 울리는 화음 위로 옮겨 튼다 */
const TRIADS: Record<string, number> = { levelUp: 0, chest: 0, clear: 0, evolve: 0, heal: 0, revive: 0, unlock: 0, star: 0, milestone: 0, achieve: 0, card: 0, bank: 0, bankFull: 0, buy: 0, coin: 0, tallyEnd: 0, dailyStart: 0, dailyDone: 0, eclipseEnd: 0, parade: 0, starfall: 0, start: 0, moon: 7, forkOpen: 7, forkPact: 7 };
const toChord = (key: string, delay = 0): number => (key in TRIADS ? Math.pow(2, shiftFor(TRIADS[key]!, delay) / 12) : 1);

/** 소리마다의 크기(v)는 전과 비슷하게 맞췄다 (tools/sound-measure.mjs) */
export const sfx = {
  /** 팡: 물방울 "폭". 연쇄가 이어지면 마림바·유리 음이 5음계로 한 칸씩 오른다. 큰 무리는 낮고 길게. pan은 화면의 좌우 */
  pop(size: number, chainDepth: number, pan = 0): void {
    const big = size >= 5;
    play(big ? next("popBig", 2) : next("pop", 4), { v: big ? 0.52 : 0.44, rate: 1.08 - Math.min(8, size) * 0.02, pan, wet: big ? 0.2 : 0.13, loose: 0.07, yieldAt: 26 });
    if (chainDepth > 0) chime(comboPitch(chainDepth), { v: Math.max(0.17, 0.32 - chainDepth * 0.011), pan: pan * 0.6, wet: 0.3, delay: 0.012 });
    // 몰려 있을 때는 첫 팡의 여린 음을 뺀다
    else if (voices < 20) chime(comboPitch(0), { v: 0.08, pan, wet: 0.12, delay: 0.01 });
  },
  /** 공 던지기: 부드러운 "슉" */
  throwBall(): void {
    play(next("throw", 3), { v: 0.15, wet: 0.05, loose: 0.06 });
  },
  /** 공이 무리에 붙음: 말랑한 "톡" */
  stick(pan = 0): void {
    play(next("stick", 3), { v: 0.2, pan, wet: 0.08, loose: 0.05, yieldAt: 24 });
  },
  /** 쿠션: 나무 "톡". 쿠션 수가 늘수록 음이 올라간다 */
  cushion(n: number, pan = 0): void {
    const raw = comboPitch(Math.min(9, n + 1)) * 1.5;
    const f = inTune(raw);
    play("cushion", { v: 0.27, rate: f / 880 / 1.2, pan, wet: 0.2, loose: 0.01 });
    if (n >= 2) chime(raw / 1.5, { v: 0.12, pan, wet: 0.25 });
  },
  /** 내가 맞음: 둔한 "툭"과 낮은 울림 */
  hit(): void {
    play("hit", { v: 0.46, wet: 0.08, loose: 0.05 });
  },
  /** 입바람: "후-" 하는 바람에 물방울이 뒤따라 떠오른다 */
  whistle(): void {
    play("whistle", { v: 0.26, wet: 0.16, loose: 0.04 });
  },
  /** 레벨업: 첼레스타가 올라가고 유리 화음이 남는다 */
  levelUp(): void {
    one("levelUp", 0.3, 0.3);
  },
  /** 스테이지 끝 카운트다운 (마지막 1초는 높게) */
  tick(last = false): void {
    play("tick", { v: 0.2, rate: last ? 1.4 : 1, wet: 0.12 });
  },
  /** 보스 공격 예고: 낮은 두 번 (아래로 떨어지는 음이라 팡과 구별된다) */
  warn(): void {
    one("warn", 0.27, 0.12);
  },
  /** 보스 등장: 낮은 패드와 북 */
  boss(): void {
    one("boss", 0.5, 0.25);
  },
  /** 상자·보상: 칼림바 넷과 반짝임 */
  chest(): void {
    one("chest", 0.24, 0.26);
  },
  /** 스테이지 클리어: 칼림바가 차례로 올라가고 마지막에 화음 */
  clear(): void {
    one("clear", 0.34, 0.3);
  },
  /** 무기 진화: 바람이 차오르다 종의 화음이 터진다 */
  evolve(): void {
    one("evolve", 0.36, 0.3);
  },
  /** 색 폭탄: 낮게 "펑" 하고 물방울이 흩어진다 */
  bomb(): void {
    play("bomb", { v: 0.44, wet: 0.2, loose: 0.04 });
  },
  /** 폭죽 통 폭발: 짧은 "펑" */
  boom(pan = 0): void {
    play("boom", { v: 0.38, pan, wet: 0.16, loose: 0.06 });
  },
  /** 우유 회복: 부드럽게 올라가는 세 음 */
  heal(): void {
    one("heal", 0.22, 0.22);
  },
  /** 쓰러짐: 천천히 내려가는 세 음과 낮은 북 */
  death(): void {
    one("death", 0.34, 0.24);
  },
  /** 두 번째 기회: 솟아오르며 반짝인다 */
  revive(): void {
    one("revive", 0.32, 0.3);
  },
  /** 새로 열림: "따라란" */
  unlock(): void {
    one("unlock", 0.26, 0.3);
  },
  /** 완주: 긴 팡파르 */
  win(): void {
    one("win", 0.36, 0.32);
  },
  /** 상점·영구 강화에서 삼: 맑은 두 음 */
  buy(): void {
    one("buy", 0.18, 0.22);
  },
  /** 보름달 방울 등장: 보스 소리 위에 높고 긴 유리 음 셋 */
  moon(): void {
    one("moon", 0.13, 0.4);
  },
  /** 월식 시작: 빛이 꺼지듯 길게 내려간다 */
  eclipse(): void {
    one("eclipse", 0.3, 0.24);
  },
  /** 월식 끝: 빛이 돌아오듯 올라가며 반짝 (이제 때릴 수 있다) */
  eclipseEnd(): void {
    one("eclipseEnd", 0.25, 0.3);
  },
  /** 달빛 줄 예고: 높은 데서 빛이 모이는 소리 */
  beam(): void {
    one("beam", 0.18, 0.22);
  },
  /** 위험 제단이 열림: 낮게 두 번 두드리고 울린다 */
  altar(): void {
    one("altar", 0.32, 0.22);
  },
  /** 무지개 소풍: 통통 튀는 마림바 행렬 */
  parade(): void {
    one("parade", 0.2, 0.2);
  },
  /** 오늘의 도전 시작: "준비, 땅!" */
  dailyStart(): void {
    one("dailyStart", 0.26, 0.26);
  },
  /** 오늘의 도전을 마침 (완주가 아니어도) */
  dailyDone(): void {
    one("dailyDone", 0.24, 0.28);
  },
  /** 켜고 끄기 (장난·장식): 켜면 높고 끄면 낮다 */
  toggle(on: number): void {
    play("toggle", { v: 0.17, rate: on ? 1.12 : 0.8, wet: 0.08 });
  },
  /** 솜씨 별 달성: 높은 반짝임 셋 (앞의 팡파르와 겹치지 않게 조금 늦게) */
  star(): void {
    one("star", 0.18, 0.34, 0.5);
  },
  /** 도감 새 항목: 조용한 두 음 */
  found(): void {
    one("found", 0.11, 0.26, 0.45);
  },
  /** 얼음 숨: 맑게 사각거린다 */
  frost(): void {
    play("frost", { v: 0.14, wet: 0.22, loose: 0.04 });
  },
  /** 번개 줄을 타고 터짐: 짧게 "지직" */
  zap(): void {
    play("zap", { v: 0.17, wet: 0.12, loose: 0.08 });
  },
  /** 별가루가 떨어짐: 높은 "띵" */
  starfall(): void {
    play("starfall", { v: 0.12, wet: 0.34, loose: 0.006 });
  },
  /** 바꿔치기: 오르락내리락 "뾰롱" */
  swap(): void {
    play("swap", { v: 0.17, wet: 0.14, loose: 0.03 });
  },
  /** 볼주머니: 낮게 "후룩" */
  gulp(): void {
    play("gulp", { v: 0.26, wet: 0.08, loose: 0.05 });
  },
  /** 메아리: 작아지며 세 번 울린다 */
  echo(): void {
    one("echo", 0.15, 0.36);
  },
  /** 방울 갑옷이 깨짐: 유리처럼 "퐁-쨍" */
  armorBreak(): void {
    play("armorBreak", { v: 0.22, wet: 0.22, loose: 0.03 });
  },
  /** 저금통: 동전이 쏟아진다 */
  bank(): void {
    one("bank", 0.19, 0.24);
  },
  /** 갈림길 창이 뜸: 낮게 부풀었다가 세 음이 퍼진다 */
  forkOpen(): void {
    one("forkOpen", 0.24, 0.3);
  },
  /** 길을 고름. 0 붐비는 길: 몰려오는 잰 음, 1 대가를 치르는 길: 내렸다가 힘 있게 오름, 2 곧장 가기: 가벼운 두 음 */
  forkPick(path: number): void {
    one(path === 0 ? "forkBusy" : path === 1 ? "forkPact" : "forkWay", 0.25, 0.24);
  },
  /** 저금통에 동전이 쌓임: 맑은 종 두 음. 찰수록(fill 0~1) 높아진다 */
  coin(fill: number): void {
    play("coin", { v: 0.09, rate: toChord("coin") * Math.pow(2, [-5, -3, 0, 2, 4, 7, 9, 12][Math.round(Math.min(1, Math.max(0, fill)) * 7)]! / 12), wet: 0.2 });
  },
  /** 저금통이 가득 참: 다음 공에 터진다는 신호 */
  bankFull(): void {
    one("bankFull", 0.16, 0.26);
  },
  /** 방울 갑옷이 한 겹 다시 참: 부드럽게 차오른다 */
  armorUp(): void {
    one("armorUp", 0.2, 0.2);
  },
  /** 주간 도장: 쿵 찍고, 도장이 높을수록(0 동, 1 은, 2 금) 음이 많아진다 */
  stamp(tier: number): void {
    const after = 0.9; // 결과 팡파르 뒤에
    one("stampDown", 0.42, 0.14, after);
    [12, 16, 19, 24].slice(0, Math.min(2, Math.max(0, tier)) + 2).forEach((s, i) => play("stampUp", { v: 0.2, rate: Math.pow(2, (s + shiftFor(0, after)) / 12), wet: 0.3, delay: after + 0.12 + i * 0.09 }));
  },
  /** 끝없는 밤 20·30·40·50: 밤이 깊어지는 짧은 팡파르. 높은 스테이지일수록 조금 크게 (반음씩 올리면 배경 음악과 어긋난다) */
  milestone(stage: number): void {
    play("milestone", { v: 0.28 + 0.03 * Math.min(4, Math.max(0, Math.floor(stage / 10) - 2)), rate: toChord("milestone"), wet: 0.32 });
  },
  /** 업적 알림: 맑은 종 두 번 (새로 열림의 "따라란"과 구별) */
  achieve(): void {
    one("achieve", 0.24, 0.34);
  },
  /** 결과 화면에 새 친구 카드: 팡파르 뒤에 카드가 뒤집히듯 "샤랑" */
  card(): void {
    one("card", 0.18, 0.3, 1.1);
  },
  /** 손뼉: 마른 두 번 */
  clap(): void {
    play("clap", { v: 0.16, wet: 0.2, loose: 0.05 });
  },
  /** 모래시계: 사르르 내려앉는다 */
  sand(): void {
    play("sand", { v: 0.15, wet: 0.14, loose: 0.04 });
  },
  /** 실타래: 묶음을 당기는 "뽀잉" */
  thread(): void {
    play("thread", { v: 0.22, wet: 0.12, loose: 0.04 });
  },
  /** 둥둥 방울의 북소리: 낮게 "둥". 곁에 있는 동안 박자마다 나므로 팡보다 작게 */
  drum(): void {
    play("drum", { v: 0.26, wet: 0.12, loose: 0.02 });
  },
  /** 둥둥 방울이 왔다: 큰 북 "둥, 둥-둥" */
  drumCome(): void {
    one("drumCome", 0.44, 0.2);
  },
  /** 부채 바람: 낮은 "휙" */
  gust(): void {
    play("gust", { v: 0.13, wet: 0.08, loose: 0.08 });
  },

  /* ── 메뉴: 판 안의 소리보다 작고 짧게 ── */
  /** 단추: 말랑한 "톡" */
  tap(): void {
    play("tap", { v: 0.13, wet: 0.08, loose: 0.02 });
  },
  /** 뒤로·닫기: 톡보다 낮게 내려간다 */
  back(): void {
    play("back", { v: 0.12, wet: 0.08, loose: 0.02 });
  },
  /** 방향키·패드로 초점을 옮김: 거의 숨소리만큼 */
  move(): void {
    play("move", { v: 0.055, wet: 0.05, loose: 0.03 });
  },
  /** 카드 고르기: 칼림바 두 음 */
  pick(): void {
    one("pick", 0.18, 0.22);
  },
  /** 판으로 들어감: 칼림바 셋이 도르르 */
  start(): void {
    one("start", 0.19, 0.24);
  },
  /** 안 됨 (잠긴 카드): 낮은 나무 "두둑" */
  nope(): void {
    one("nope", 0.19, 0.06);
  },
  /** 코인을 세는 동안의 "딸깍". k는 0~1로, 다 셀수록 높아진다 */
  tally(k: number): void {
    play("tally", { v: 0.09, rate: 1 + 0.5 * k, wet: 0.08 });
  },
  /** 다 셌다: 맑은 종 두 음 */
  tallyEnd(): void {
    one("tallyEnd", 0.14, 0.28);
  },
  /** 일시정지(0)와 계속하기(1) */
  pause(on: number): void {
    one(on ? "resume" : "pause", 0.16, 0.1);
  },
};

// 모든 효과음은 같은 간격 문을 지난다
for (const name of Object.keys(sfx) as (keyof typeof sfx)[]) {
  const make = sfx[name] as (...args: number[]) => void;
  (sfx as unknown as Record<string, (...args: number[]) => void>)[name] = (...args) => {
    if (gate(name)) make(...args);
  };
}


