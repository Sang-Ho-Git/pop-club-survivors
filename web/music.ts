import { celesta, drip, glass, kalimba, marimba, RATE, Tape, thump, wood } from "./synth.ts";

/**
 * 배경 음악: 파일 없이 합성한 16마디 돌림. 화음은 도·라단조·파·솔이 네 번.
 * 앞 여덟 마디는 처음부터 쓰던 물방울 아르페지오를 칼림바로, 뒤 여덟 마디는 그 위에 얹은 새 가락.
 * 악기마다 표본을 한 번 굽고 줄기(크기·좌우·울림)는 하나씩만 둔다: 음 하나는 버퍼 재생과 크기 칸, 노드 둘이다.
 */
type Mood = "menu" | "play" | "off";
type Lead = "kalimba" | "marimba" | "celesta";
interface Theme {
  lead: Lead;
  /** 8분음표 길이(초) */
  step: number;
  /** 엇박을 미는 정도 (8분음표의 몇 배) */
  swing: number;
  /** 셰이커를 16분음표로 잘게 */
  busy?: boolean;
  /** 한 옥타브 위에서 유리가 따라 울린다 */
  shimmer?: boolean;
  /** 북의 크기 */
  drums: number;
  /** 화음 깔개의 크기 */
  pad: number;
  /** 가락을 옮기는 반음 */
  shift?: number;
}
/** 스테이지 묶음마다 악기와 빠르기가 조금씩 다르다 */
const THEMES = {
  hill: { lead: "kalimba", step: 0.21, swing: 0.16, drums: 1, pad: 1 },
  jelly: { lead: "marimba", step: 0.2, swing: 0.26, drums: 1, pad: 0.8 },
  storm: { lead: "marimba", step: 0.192, swing: 0.05, busy: true, drums: 1.3, pad: 1.2, shift: -12 },
  castle: { lead: "celesta", step: 0.218, swing: 0.08, shimmer: true, drums: 0.9, pad: 1.25 },
} satisfies Record<string, Theme>;
export type MusicPlace = keyof typeof THEMES;
const MENU: Theme = { lead: "kalimba", step: 0.3, swing: 0.1, drums: 0, pad: 1.1 };
/** 1~15스테이지의 묶음: 언덕·젤리·폭풍·성 (끝없는 밤은 열다섯마다 되풀이) */
const PLACES: MusicPlace[] = ["hill", "jelly", "hill", "hill", "castle", "hill", "storm", "storm", "jelly", "castle", "jelly", "hill", "storm", "jelly", "castle"];
export const musicPlace = (stage: number): MusicPlace => PLACES[(Math.max(1, Math.floor(stage)) - 1) % PLACES.length]!;

/** 한 마디의 화음: 바탕음(가운데 도에서 반음)과 3도. 라 마디는 단조라 3도가 낮다 (전에는 여기서도 장3도를 써서 도#이 섞였다) */
export const CHORDS = [
  { root: 0, third: 4 },
  { root: -3, third: 3 },
  { root: -7, third: 4 },
  { root: -5, third: 4 },
] as const;
/** 아르페지오: 바탕·5도·옥타브·3도·옥타브·5도·높은 5도·옥타브 */
const arp = (c: { root: number; third: number }, i: number): number => c.root + [0, 7, 12, 12 + c.third, 12, 7, 19, 12][i]!;
const _ = null;
/** 뒤 여덟 마디의 가락 (가운데 도에서 반음, 8분음표 여덟 칸) */
const TUNE: (number | null)[][] = [
  [19, _, 16, _, 19, _, 24, _],
  [21, _, _, 19, 16, _, _, _],
  [21, _, 24, _, 21, _, 16, _],
  [19, _, _, 14, 19, _, _, _],
  [24, _, _, 19, 16, _, 19, _],
  [21, _, 24, _, 28, _, 24, _],
  [21, _, _, 16, 21, _, 24, _],
  [26, _, 23, _, 19, _, _, _],
];
/** 한 마디의 가락 음들 (시험에서 화음과 맞는지 본다) */
export function melody(bar: number): (number | null)[] {
  const b = ((bar % 16) + 16) % 16;
  const c = CHORDS[b % 4]!;
  return b < 8 ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => arp(c, i)) : TUNE[b - 8]!;
}
/** 두 마디에 한 번 떨어지는 높은 방울 둘 */
export const highDrops = (bar: number): [number, number] | null => {
  const c = CHORDS[bar % 4]!;
  return bar % 2 === 1 ? [c.root + 24, c.root + 24 + c.third] : null;
};

const hz = (semi: number): number => 261.63 * Math.pow(2, semi / 12);
const tape = (sec: number, fill: (t: Tape) => void, soft = 0) => (): Float32Array => {
  const t = new Tape(sec);
  fill(t);
  if (soft) t.soften(soft);
  return t.bake();
};
const chordNotes = (c: { root: number; third: number }): number[] => [c.root, c.root + c.third, c.root + 7, c.root + 12].map((s) => (s < -5 ? s + 12 : s));
const VOICES: Record<string, () => Float32Array> = {
  ...Object.fromEntries(
    ([["kalimba", kalimba], ["marimba", marimba], ["celesta", celesta], ["glass", glass]] as const).flatMap(([name, voice]) =>
      [0, 12, 24].map((s) => [`${name}${s}`, tape(1.5 - s / 40, (t) => voice(t, 0, hz(s), 1))]),
    ),
  ),
  // 화음 깔개: 살짝 어긋난 둥근 음들이 천천히 부풀었다가 가라앉는다
  ...Object.fromEntries(CHORDS.map((c, i) => [`pad${i}`, tape(3.4, (t) => chordNotes(c).forEach((s, k) => {
    const f = hz(s);
    for (const [m, a] of [[1, 0.5], [1.0035, 0.4], [0.9968, 0.4], [2.002, 0.14], [3.003, 0.05]] as const) t.ring(0, f * m, a / (1 + k * 0.2), 1.25, 0.4);
  }), 2200)])),
  // 손바닥으로 누른 기타: 세 줄을 살짝 어긋나게 뜯는다
  ...Object.fromEntries(CHORDS.map((c, i) => [`chop${i}`, tape(0.5, (t) => chordNotes(c).slice(0, 3).forEach((s, k) => t.pluck(k * 0.011, hz(s), 0.8, 0.075, 0.62)), 3200)])),
  bass: tape(1.1, (t) => t.ring(0, 110, 1, 0.36, 0.008).ring(0, 220, 0.3, 0.16, 0.006).ring(0, 330, 0.07, 0.07), 1400),
  kick: tape(0.34, (t) => thump(t, 0, 54, 1, 0.09), 1800),
  rim: tape(0.12, (t) => wood(t, 0, 760, 1), 5200),
  shaker: tape(0.09, (t) => t.hiss(0, 0.085, 1, 6200, 7000, 1.4, 0.35, 1.8)),
  drop: tape(0.2, (t) => drip(t, 0, 700, 1, 1.55, 0.04), 5000),
};

/** 악기 줄기: 크기, 좌우, 울림으로 보내는 양 */
const STRIPS = {
  lead: [0.3, -0.12, 0.3],
  spark: [0.1, 0.35, 0.55],
  pad: [0.15, 0, 0.3],
  chop: [0.13, 0.3, 0.14],
  bass: [0.4, 0, 0.02],
  kick: [0.36, 0, 0.04],
  rim: [0.085, 0.18, 0.25],
  shaker: [0.13, -0.32, 0.08],
  drop: [0.07, 0.4, 0.4],
} as const;
type Strip = keyof typeof STRIPS;
/** 전체 크기: 효과음 아래에 깔리게 (tools/sound-samples.mjs로 맞췄다) */
const TRIM = 0.4;

let ctx: AudioContext | null = null;
let strips: Record<Strip, AudioNode> | null = null;
const baked = new Map<string, AudioBuffer>();
let mood: Mood = "menu";
let place: MusicPlace = "hill";
let nextBeat = 0;
let beat = 0;

export function setMusicMood(m: Mood): void {
  mood = m;
}
/** 지금 스테이지를 알린다. 스테이지가 바뀌면 그 묶음의 악기로 첫 마디부터 */
let lastStage = 0;
export function setMusicStage(stage: number): void {
  if (stage === lastStage) return;
  lastStage = stage;
  place = musicPlace(stage);
  beat = 0;
}

export function openMusic(ac: AudioContext, bus: AudioNode, send: AudioNode): void {
  ctx = ac;
  strips = Object.fromEntries(
    Object.entries(STRIPS).map(([name, [v, pan, wet]]) => {
      const g = ac.createGain();
      // 좌우 칸은 가운데에서 한쪽마다 0.71배로 준다: 그만큼 되돌린다
      g.gain.value = v * TRIM * Math.SQRT2;
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      const w = ac.createGain();
      w.gain.value = wet;
      g.connect(p);
      p.connect(bus);
      p.connect(w).connect(send);
      return [name, g];
    }),
  ) as unknown as Record<Strip, AudioNode>;
}
/** 미리 구울 것들 (켜진 뒤 조금씩) */
export const musicVoices = (): string[] => Object.keys(VOICES);
export function bakeVoice(key: string): AudioBuffer | null {
  if (!ctx) return null;
  let b = baked.get(key);
  if (!b) {
    const d = VOICES[key]!();
    b = ctx.createBuffer(1, d.length, RATE);
    b.getChannelData(0).set(d);
    baked.set(key, b);
  }
  return b;
}

function hit(strip: Strip, key: string, at: number, v: number, rate = 1): void {
  const b = bakeVoice(key);
  if (!ctx || !strips || !b) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  // 사람이 치듯 세기와 때를 조금씩 흩는다
  g.gain.value = v * (0.88 + Math.random() * 0.24);
  src.connect(g).connect(strips[strip]);
  src.start(Math.max(ctx.currentTime, at + (Math.random() * 2 - 1) * 0.006));
}
/** 음높이가 있는 악기: 가까운 옥타브 표본의 빠르기를 바꿔 튼다 */
function tone(strip: Strip, voice: string, semi: number, at: number, v: number): void {
  const base = semi < 6 ? 0 : semi < 18 ? 12 : 24;
  hit(strip, `${voice}${base}`, at, v, Math.pow(2, (semi - base) / 12));
}

/** 8분음표 한 칸을 예약하고 그 길이를 돌려준다 */
function stepAt(n: number, at: number): number {
  const play = mood === "play";
  const th: Theme = play ? THEMES[place] : MENU;
  const { step, lead, drums } = th;
  const bar = Math.floor(n / 8) % 16;
  const i = n % 8;
  const c = CHORDS[bar % 4]!;
  const t = i % 2 ? at + step * th.swing : at;
  const second = bar >= 8;
  const accent = i === 0 ? 1 : i === 4 ? 0.86 : i % 2 ? 0.6 : 0.72;

  // 가락: 앞은 아르페지오, 뒤는 새 가락(아르페지오는 여리게 물러난다)
  const shift = th.shift ?? 0;
  const m = melody(bar)[i];
  if (second) {
    if (m != null) {
      tone("lead", lead, m + shift, t, 0.95 * accent + 0.12);
      if (th.shimmer) tone("spark", "glass", m + 12, t, 0.45);
    }
    if (play && i % 2 === 1) tone("lead", lead, arp(c, i) + shift, t, 0.24);
  } else if (m != null && (play || i % 2 === 0)) {
    tone("lead", lead, m + shift, t, accent);
    if (th.shimmer && i === 4) tone("spark", "glass", m + 12, t, 0.45);
  }
  // 높은 방울 둘
  const high = i >= 6 ? highDrops(bar) : null;
  if (high) tone("spark", "glass", high[i - 6]!, t, i === 6 ? 0.8 : 0.65);

  if (i === 0) hit("pad", `pad${bar % 4}`, at, th.pad);
  // 베이스: 첫 박을 딛고, 엇박에서 한 번 더, 끝에서 5도로 넘어간다
  const low = (s: number): number => hz(s - 12) / 110;
  if (i === 0) hit("bass", "bass", at, 1, low(c.root));
  if (play ? i === 3 || i === 4 : i === 4) hit("bass", "bass", t, i === 3 ? 0.45 : 0.7, low(c.root));
  if (play && i === 6 && bar % 2 === 1) hit("bass", "bass", t, 0.55, low(c.root + (c.root > -4 ? -5 : 7)));
  if (!play) {
    if (second && i === 4) hit("chop", `chop${bar % 4}`, t, 0.5);
    return step;
  }
  // 뮤트 기타와 북: 처음 두 마디는 비워 두고 하나씩 들어온다
  if (bar >= 2 && (i === 2 || i === 6 || (second && i === 5))) hit("chop", `chop${bar % 4}`, t, i === 5 ? 0.5 : 0.9);
  if (i === 0 || (i === 5 && bar % 2 === 1)) hit("kick", "kick", t, (i === 0 ? 1 : 0.55) * drums);
  if (bar >= 2 && i === 4) hit("rim", "rim", t, drums);
  if (bar % 8 === 7 && i === 7) hit("rim", "rim", t, 0.5 * drums, 1.12);
  hit("shaker", "shaker", t, (i % 4 === 2 ? 1 : i % 2 ? 0.5 : 0.7) * drums, 0.96 + Math.random() * 0.08);
  if (th.busy) hit("shaker", "shaker", at + step * 0.5, 0.35 * drums, 1.08);
  // 젤리에는 물방울이 엇박에 하나씩
  if (place === "jelly" && (i === 3 || (i === 7 && bar % 2 === 1))) hit("drop", "drop", t, 0.9, i === 3 ? 1 : 1.26);
  // 여덟 마디의 끝: 물방울 셋이 다음으로 넘긴다
  if (bar % 8 === 7 && i >= 5) hit("drop", "drop", t, 0.8, [0.8, 1, 1.26][i - 5]);
  return step;
}

/** until초까지 예약한다 */
export function musicUntil(until: number): void {
  while (nextBeat < until) {
    nextBeat += stepAt(beat, nextBeat);
    beat++;
  }
}
/** 짧은 간격으로 불러 조금 앞까지 예약한다. silent면 쉰다 */
export function musicTick(silent: boolean): void {
  if (!ctx || ctx.state !== "running") return;
  if (mood === "off" || silent) {
    nextBeat = 0;
    return;
  }
  if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.05;
  musicUntil(ctx.currentTime + 0.3);
}
