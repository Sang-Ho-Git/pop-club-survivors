import { Rng } from "../src/core/rng.ts";
import type { StageDef } from "../src/core/types.ts";
import { celesta, drip, glass, kalimba, marimba, RATE, Tape, thump, wood } from "./synth.ts";

/**
 * 배경 음악: 파일 없이 합성한다. 여덟 마디 묶음(아르페지오와 가락 여럿)을 여덟 개 이어 64마디를 한 바퀴로 삼고,
 * 묶음의 순서·악기·채움은 판의 씨앗으로 정한다 (같은 판이면 늘 같다. 게임의 난수는 건드리지 않는다).
 * 판의 형편(대장·엘리트·깜깜 시간·긴 연쇄·낮은 체력·끝나기 직전)은 층을 더하고 뺀다. 바뀌는 것은 마디가 넘어갈 때다.
 * 악기마다 표본을 한 번 굽고 줄기(크기·좌우·울림)는 하나씩만 둔다: 음 하나는 버퍼 재생과 크기 칸, 노드 둘이다.
 */
export type Mood = "menu" | "shop" | "play" | "hush" | "won" | "lost" | "off";
type Voice = "kalimba" | "marimba" | "celesta";

/** 화음: 바탕음(가운데 도에서 반음)과 3도. 단화음은 3도가 낮다 (전에는 라단조에도 장3도를 써서 도#이 섞였다) */
export const CHORDS = {
  C: { root: 0, third: 4 },
  Am: { root: -3, third: 3 },
  F: { root: -7, third: 4 },
  G: { root: -5, third: 4 },
  Dm: { root: -10, third: 3 },
  Em: { root: -8, third: 3 },
  /** 대장 곡의 솔#: 라단조로 돌아가고 싶게 당긴다 */
  E: { root: -8, third: 4 },
} as const;
export type ChordId = keyof typeof CHORDS;

/** 가락을 적는 글자: 가운데 옥타브 CDEFGAB, 그 위 cdefgab(x는 솔#), 그 위 1234567. 점은 쉼 */
const PITCH: Record<string, number> = {};
[0, 2, 4, 5, 7, 9, 11].forEach((s, i) => ["CDEFGAB", "cdefgab", "1234567"].forEach((o, k) => (PITCH[o[i]!] = s + 12 * k)));
PITCH.x = 20;

interface Section {
  chords: ChordId[];
  /** 여덟 마디의 가락. 없으면 아르페지오 */
  tune?: string[];
}
const part = (chords: string, tune?: string): Section => ({ chords: chords.split(" ") as ChordId[], tune: tune?.split(" ") });
interface Song {
  /** 쓰는 악기: 앞의 것이 제 악기, 뒤의 것은 가끔 갈아 쥔다 */
  leads: Voice[];
  /** 8분음표 길이(초) */
  step: number;
  /** 엇박을 미는 정도 (8분음표의 몇 배) */
  swing: number;
  /** 북의 크기 (0이면 없음) */
  drums: number;
  /** 화음 깔개의 크기 */
  pad: number;
  /** 가락을 옮기는 반음 */
  shift?: number;
  busy?: boolean;
  shimmer?: boolean;
  drips?: boolean;
  boss?: boolean;
  king?: boolean;
  /** 첫 묶음은 아르페지오, 나머지는 가락들 */
  arp: Section;
  tunes: Section[];
}
const HOME = "C Am F G C Am F G";
const HILL = part(HOME, "g.e.g.1. a..ge... a.1.a.e. g..dg... 1..ge.g. a.1.3.1. a..ea.1. 2.b.g...");
/** 답가: 같은 화음 위에서 다르게 받는다 */
const HILL2 = part(HOME, "g.e.g.1. a..1a.g. f.a.1.a. g.a.b... 1.g.e.g. a.1.2.3. 1..af.a. g..b2...");
/** 다리: 바에서 떠올라 다로 내려앉는다 */
const HILL3 = part("F G Em Am F G C C", "a..a1.a. b..b2.b. g..gb.g. a...e... f.a.1.2. b.2.5... 3..1g.e. c.......");
/** 대장 곡의 재료: 라단조. 대장마다 악기·빠르기와 여는 가락이 다르다 */
const BOSS_ARP = part("Am Am F E Am Dm F E");
const BOSS_A = part("Am Am F E Am Dm F E", "a..ae.a. 1.b.a.e. f..fa.1. x..xb... a..ae.a. 2.1.a.f. a.f.c.f. e.x.b...");
const BOSS_B = part("Am Am F E Am Dm F E", "e.e.a... e.e.1... f.f.a... e.x.b.x. 1..b..a. a..f..d. 1.a.f.a. x.b.x.e.");
const BOSS_C = part("Dm Am E Am Dm F E E", "2..af.a. 1..ae.a. b..xe.x. a...e... d.f.a.2. 1.a.f.a. x.b.e.b. x.......");
/** 음악의 곡들. 스테이지 묶음 넷, 대장, 메뉴, 상점 */
export const SONGS = {
  hill: { leads: ["kalimba", "celesta"], step: 0.21, swing: 0.16, drums: 1, pad: 1, arp: part(HOME), tunes: [HILL, HILL2, HILL3] },
  jelly: {
    leads: ["marimba", "kalimba"], step: 0.2, swing: 0.26, drums: 1, pad: 0.8, drips: true,
    arp: part("C F C G Am Dm G C"),
    tunes: [
      part("C F C G Am Dm G C", "e.ge.g1. a.fa.1a. g.eg.1g. d.gb.g.. e.a1.ae. d.fa.fd. g.b2.bg. 1.g.e.c."),
      part("C F C G Am Dm G C", "c.e.g.e. f.a.c.f. e.g.1.3. 2.b.g... 1.a.e.a. f.a.2.a. b.g.d.g. c..g1..."),
      HILL3,
    ],
  },
  storm: {
    leads: ["marimba", "kalimba"], step: 0.192, swing: 0.05, drums: 1.25, pad: 1.2, shift: -12, busy: true,
    arp: part("Am G F Em Am G F Em"),
    tunes: [
      part("Am G F Em Am G F Em", "a..e..a. b..g..d. a..f..c. g..e..B. a.1.b.a. g.b.2.b. 1.a.f.a. b...g..."),
      part("Am G F Em Am G F Em", "e...a... d...g... c...f.a. B...e... a.a.1.e. b.b.2.g. a.1.f.c. e......."),
      part("Dm Am F G Dm Am Em Am", "d.f.a.f. e.a.1.a. f..a..1. b..g..d. 2.1.a.f. 1.a.e.a. g.b.e.g. a......."),
    ],
  },
  castle: {
    leads: ["celesta", "kalimba"], step: 0.218, swing: 0.08, drums: 0.9, pad: 1.25, shimmer: true,
    arp: part("C Em F G Am Em F G"),
    tunes: [
      part("C Em F G Am Em F G", "g...1.b. b...g.e. a...1.a. b.2.g... 3...1.a. b...g.e. a.1.f.a. g......."),
      part("C Em F G Am Em F G", "e.g.1.g. e.g.b.g. f.a.1.a. d.g.b.g. c.e.a.1. B.e.g.b. c.f.a.1. 2.b.g.d."),
      HILL3,
    ],
  },
  /** 솜사탕 거인 */
  boss: { leads: ["marimba", "celesta"], step: 0.19, swing: 0.03, drums: 1.2, pad: 1.3, shift: -12, boss: true, arp: BOSS_ARP, tunes: [BOSS_A, BOSS_B, BOSS_C] },
  /** 보름달 방울: 느리고 차가운 유리와 첼레스타 */
  bossMoon: { leads: ["celesta", "kalimba"], step: 0.204, swing: 0.06, drums: 1, pad: 1.5, boss: true, shimmer: true, arp: BOSS_ARP, tunes: [BOSS_C, BOSS_A, BOSS_B] },
  /** 무지개 대왕: 가장 빠르고, 처음부터 한 층 두껍다 */
  bossKing: { leads: ["marimba", "kalimba"], step: 0.18, swing: 0.02, drums: 1.35, pad: 1.3, shift: -12, boss: true, busy: true, king: true, arp: BOSS_ARP, tunes: [BOSS_B, BOSS_A, BOSS_C] },
  menu: { leads: ["kalimba", "celesta"], step: 0.3, swing: 0.1, drums: 0, pad: 1.1, arp: part(HOME), tunes: [HILL, HILL3, HILL2] },
  shop: { leads: ["celesta", "marimba"], step: 0.27, swing: 0.2, drums: 0, pad: 1, drips: true, arp: part("F G Em Am F G C C"), tunes: [HILL3, HILL2, HILL] },
  /** 완주한 결과 창: 날이 밝는다 */
  dawn: {
    leads: ["celesta", "kalimba"], step: 0.24, swing: 0.14, drums: 0.55, pad: 1.3, shimmer: true, drips: true, arp: part("C G Am F C G F C"),
    tunes: [part("C G Am F C G F C", "c.e.g.1. b..g.d.. 1..a.e.. a..f.a.. g.1.3.1. 2..b.g.. a.1.a.f. g......."), HILL3, HILL2],
  },
  /** 쓰러진 결과 창: 가만히 다독인다 */
  rest: {
    leads: ["marimba", "kalimba"], step: 0.34, swing: 0.1, drums: 0, pad: 1.35, arp: part("Am F C G Am F G C"),
    tunes: [part("Am F C G Am F G C", "e...c... f..a.... g...e... d...B... a...e... f..c.... d..g.... e......."), HILL, HILL3],
  },
} satisfies Record<string, Song>;
export type SongId = keyof typeof SONGS;
/** 1~15스테이지의 묶음 (끝없는 밤은 열다섯마다 되풀이). 대장 스테이지는 대장 곡이 먼저다 */
const PLACES: SongId[] = ["hill", "jelly", "hill", "jelly", "castle", "castle", "storm", "storm", "jelly", "castle", "hill", "hill", "storm", "castle", "castle"];
export const musicPlace = (stage: number): SongId => PLACES[(Math.max(1, Math.floor(stage)) - 1) % PLACES.length]!;

const BOSS_OF = { wool_giant: "wool", moon_bubble: "moon", rainbow_king: "king" } as const;
type StageLook = Pick<StageDef, "clear" | "boss" | "twin" | "endless" | "night" | "wind" | "streams" | "fog" | "rocks">;
/** 판의 대장 곡. 둘이 함께 올 때 대왕이 끼면 대왕 곡 (끝없는 밤 40은 보름달이 먼저 와서 대왕이 있는데도 보름달 곡이었다) */
export function bossSong(st: StageLook | null | undefined): Scene["boss"] {
  if (st?.clear !== "boss") return false;
  if (st.twin === "rainbow_king") return "king";
  return BOSS_OF[st.boss?.kind as keyof typeof BOSS_OF] ?? "wool";
}
/**
 * 끝없는 밤 16스테이지부터의 곡. 지형을 섞어 만든 판이라 번호로 돌리면 돌풍·블록 판에 언덕 곡이 흘렀다:
 * 돌풍·블록은 폭풍, 포도 젤리는 젤리, 안개와 깊은 밤(30부터)은 성, 나머지(꽃 범퍼)는 언덕. 15까지는 번호대로(undefined).
 */
export function nightPlace(st: StageLook | null | undefined, n: number): SongId | undefined {
  if (!st?.endless || n <= PLACES.length) return undefined;
  if (st.wind || st.rocks?.some((r) => !r.bumper)) return "storm";
  if (st.night) return "castle";
  if (st.streams?.length) return "jelly";
  return st.fog ? "castle" : "hill";
}

/** 아르페지오 모양 셋 (3 = 3도 자리). 첫째가 처음부터 쓰던 것 */
const ARPS = [
  [0, 7, 12, 3, 12, 7, 19, 12],
  [12, 3, 19, 3, 12, 7, 12, 3],
  [0, 12, 7, 3, 19, 3, 12, 7],
];
/** 화음의 바탕을 듣기 좋은 높이로 (라·솔·파는 아래, 레·미는 위) */
const base = (c: { root: number }): number => (c.root < -7 ? c.root + 12 : c.root);
const arpNote = (id: ChordId, shape: number, i: number): number => {
  const v = ARPS[shape]![i]!;
  const c = CHORDS[id];
  return base(c) + (v === 3 ? 12 + c.third : v);
};

/** 한 마디의 짜임. 씨앗으로 정해지는 것은 모두 여기에 있다 */
export interface Bar {
  chord: ChordId;
  notes: (number | null)[];
  /** 가락인가(아니면 아르페지오) */
  tune: boolean;
  lead: Voice;
  arp: number;
  /** 북: 0 없음, 1 킥과 셰이커, 2 다 */
  drums: number;
  /** 기타 모양 0 없음 1 뒷박 2 잘게 */
  chop: number;
  /** 베이스 모양 0 첫 박만 1 걷기 2 통통 */
  bass: number;
  /** 마디 끝의 채움 0 없음 1 물방울 2 북 3 테두리 4 숨(모두 멎고 울림만) */
  fill: number;
  /** 두 마디에 한 번 떨어지는 높은 방울 둘 */
  high: boolean;
}
/** 곡을 마디 단위로 짓는다. 같은 곡·같은 씨앗이면 같은 마디들이 나온다 */
export function* compose(id: SongId, seed: number): Generator<Bar, never> {
  const song: Song = SONGS[id];
  const r = new Rng(seed * 61 + id.length * 7919 + id.charCodeAt(0));
  let last: Section | null = null;
  for (let round = 0; ; round++) {
    // 여덟 묶음: 아르페지오로 열고, 가락 셋을 섞어 두 번 돌고, 사이에 쉬어 가는 묶음 하나
    const shuffled = (): Section[] => {
      const a = [...song.tunes];
      for (let i = a.length - 1; i > 0; i--) {
        const j = r.int(0, i);
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      // 같은 가락이 잇달아 오지 않게
      if (a[0] === last) a.push(a.shift()!);
      last = a[a.length - 1]!;
      return a;
    };
    const first = round === 0 ? [song.tunes[0]!, ...shuffled().filter((x) => x !== song.tunes[0])] : shuffled();
    last = first[first.length - 1]!;
    const plan = [song.arp, ...first, song.arp, ...shuffled()];
    const quiet = r.int(4, 5);
    for (let k = 0; k < plan.length; k++) {
      const sec = plan[k]!;
      const intro = round === 0 && k === 0;
      const rest = k === quiet;
      const lead = !intro && r.next() < 0.35 ? song.leads[1]! : song.leads[0]!;
      const shape = intro ? 0 : r.int(0, 2);
      const chop = intro ? 1 : r.int(1, 2);
      const bass = intro ? 1 : r.int(1, 2);
      const lift = !!sec.tune && !rest && r.next() < 0.25;
      for (let b = 0; b < 8; b++) {
        const chord = sec.chords[b]!;
        let notes: (number | null)[] = sec.tune ? [...sec.tune[b]!].map((ch) => PITCH[ch] ?? null) : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => arpNote(chord, shape, i));
        // 되풀이될 때마다 조금 다르게: 쉼 하나를 화음 음으로 잇거나, 음 하나를 비운다
        if (!intro) {
          const roll = r.next();
          const at = r.int(1, 7);
          if (sec.tune && roll < 0.3 && notes[at] === null) {
            const near = notes.slice(0, at).reverse().find((n) => n !== null) ?? 16;
            const c = CHORDS[chord];
            const tones = [0, c.third, 7].flatMap((t) => [0, 12, 24].map((o) => base(c) + t + o));
            notes[at] = tones.reduce((a, t) => (Math.abs(t - near - 1) < Math.abs(a - near - 1) ? t : a));
          } else if (roll > 0.82 && at !== 0) notes[at] = null;
          if (rest) notes = notes.map((n, i) => (i % 2 ? null : n));
          if (lift && b >= 4 && song.shift === undefined) notes = notes.map((n) => (n === null || n > 21 ? n : n + (n < 12 ? 12 : 0)));
        }
        // 층은 한꺼번에 들어오지 않는다: 여는 묶음은 두 마디마다 하나씩, 쉬는 묶음은 뒤 네 마디에 돌아온다
        const layer = intro ? Math.min(2, Math.floor(b / 2)) : rest ? (b < 4 ? 0 : 1) : 2;
        const fill = b === 7 ? (r.next() < 0.22 ? 4 : r.int(1, 3)) : b === 3 && r.next() < 0.6 ? r.int(1, 3) : 0;
        yield {
          chord, notes, tune: !!sec.tune, lead, arp: shape,
          drums: layer, chop: layer === 2 ? chop : 0, bass: rest && b < 4 ? 0 : bass, fill, high: b % 2 === 1 && r.next() < (sec.tune ? 0.5 : 0.9),
        };
      }
    }
  }
}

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
      [0, 12, 24].map((s) => [`${name}${s}`, tape(1.15 - s / 60, (t) => voice(t, 0, hz(s), 1))]),
    ),
  ),
  // 화음 깔개: 살짝 어긋난 둥근 음들이 천천히 부풀었다가 가라앉는다
  ...Object.fromEntries(Object.entries(CHORDS).map(([id, c]) => [`pad${id}`, tape(3.4, (t) => chordNotes(c).forEach((s, k) => {
    const f = hz(s);
    for (const [m, a] of [[1, 0.5], [1.0035, 0.4], [0.9968, 0.4], [2.002, 0.14], [3.003, 0.05]] as const) t.ring(0, f * m, a / (1 + k * 0.2), 1.25, 0.4);
  }), 2200)])),
  // 손바닥으로 누른 기타: 세 줄을 살짝 어긋나게 뜯는다
  ...Object.fromEntries(Object.entries(CHORDS).map(([id, c]) => [`chop${id}`, tape(0.5, (t) => chordNotes(c).slice(0, 3).forEach((s, k) => t.pluck(k * 0.011, hz(s), 0.8, 0.075, 0.62)), 3200)])),
  bass: tape(0.85, (t) => t.ring(0, 110, 1, 0.36, 0.008).ring(0, 220, 0.3, 0.16, 0.006).ring(0, 330, 0.07, 0.07), 1400),
  kick: tape(0.34, (t) => thump(t, 0, 54, 1, 0.09), 1800),
  tom: tape(0.4, (t) => thump(t, 0, 88, 1, 0.12), 1600),
  rim: tape(0.12, (t) => wood(t, 0, 760, 1), 5200),
  shaker: tape(0.09, (t) => t.hiss(0, 0.085, 1, 6200, 7000, 1.4, 0.35, 1.8)),
  drop: tape(0.2, (t) => drip(t, 0, 700, 1, 1.55, 0.04), 5000),
};


/** 악기 줄기: 크기, 좌우, 울림으로 보내는 양 */
const STRIPS = {
  lead: [0.3, -0.12, 0.3],
  spark: [0.15, 0.35, 0.55],
  pad: [0.15, 0, 0.3],
  chop: [0.21, 0.3, 0.14],
  bass: [0.33, 0, 0.02],
  kick: [0.36, 0, 0.04],
  tom: [0.36, -0.2, 0.18],
  rim: [0.17, 0.18, 0.25],
  shaker: [0.18, -0.32, 0.08],
  drop: [0.07, 0.4, 0.4],
} as const;
type Strip = keyof typeof STRIPS;
/** 전체 크기: 효과음 아래에 깔리게 (tools/sound-samples.mjs로 맞췄다) */
const TRIM = 0.4;
/** 음악이 한꺼번에 울리는 수의 상한. 넘으면 셰이커·반짝임부터 쉰다 */
const MUSIC_VOICES = 26;

/** 판의 형편. 음악은 마디가 넘어갈 때 이것을 읽는다 */
export interface Scene {
  /** 대장 스테이지면 누구인가, 그리고 대장의 남은 체력(0~1, 아직 없으면 1) */
  boss: false | "wool" | "moon" | "king";
  /** 번호 대신 쓸 묶음의 곡 (끝없는 밤 16부터) */
  place?: SongId;
  bossHp: number;
  elite: boolean;
  /** 깜깜 시간·월식: 먹먹해지고 심장 소리가 난다 */
  dark: boolean;
  /** 연쇄가 길게 이어지는 중 */
  chain: boolean;
  lowHp: boolean;
  /** 스테이지가 끝나기 직전 */
  ending: boolean;
}
const CALM: Scene = { boss: false, bossHp: 1, elite: false, dark: false, chain: false, lowHp: false, ending: false };

let ctx: AudioContext | null = null;
let strips: Record<Strip, AudioNode> | null = null;
/** 먹먹해지는 칸 둘: 마른 소리와 울림 */
let filters: BiquadFilterNode[] = [];
/** 먹먹하지 않을 때의 높이 */
const OPEN = 16000;
let cutoff = OPEN;
const baked = new Map<string, AudioBuffer>();
let mood: Mood = "menu";
let stage = 1;
let seed = 1;
let scene: Scene = CALM;
/** 지금 마디가 시작할 때 읽어 둔 형편 */
let held: Scene = CALM;
let nextBeat = 0;
let beat = 0;
let song: SongId = "menu";
let bars: Generator<Bar, never> = compose("menu", 1);
let key = "";
let bar: Bar = bars.next().value;
let ends: number[] = [];

/** 결과 창의 징글(완주 팡파르·쓰러지는 소리)이 끝날 때까지 음악이 비켜 주는 초 */
const AFTER_JINGLE = { won: 2.7, lost: 1.2 };
export function setMusicMood(m: Mood): void {
  if (m === mood) return;
  // 징글을 비켜 기다리는 중에 결과 창을 떠나면 더 기다리지 않는다: 바로 다시 한 판이 2초 남짓 조용했다
  if (ctx && (mood === "won" || mood === "lost")) nextBeat = Math.min(nextBeat, ctx.currentTime + 0.05);
  mood = m;
  if ((m === "won" || m === "lost") && ctx) {
    nextBeat = ctx.currentTime + AFTER_JINGLE[m];
    beat = 0;
    heard = [];
  }
}
/** 지금 스테이지와 판의 씨앗. 바뀌면 다음 마디부터 그 곡을 처음부터 */
export function setMusicStage(n: number, s = 1): void {
  stage = n;
  seed = s;
}
export function setMusicScene(s: Partial<Scene>): void {
  scene = { ...CALM, ...s };
}

export function openMusic(ac: AudioContext, bus: AudioNode, send: AudioNode): void {
  ctx = ac;
  filters = [bus, send].map((to) => {
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    f.connect(to);
    return f;
  });
  const [lp, wetLp] = filters as [BiquadFilterNode, BiquadFilterNode];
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
      p.connect(lp);
      p.connect(w).connect(wetLp);
      return [name, g];
    }),
  ) as unknown as Record<Strip, AudioNode>;
}
/** 미리 구울 것들 (켜진 뒤 조금씩) */
export const musicVoices = (): string[] => Object.keys(VOICES);
export function bakeVoice(name: string): AudioBuffer | null {
  if (!ctx) return null;
  let b = baked.get(name);
  if (!b) {
    const d = VOICES[name]!();
    b = ctx.createBuffer(1, d.length, RATE);
    b.getChannelData(0).set(d);
    baked.set(name, b);
  }
  return b;
}

function hit(strip: Strip, name: string, at: number, v: number, rate = 1): void {
  if ((strip === "shaker" || strip === "spark") && ends.length >= MUSIC_VOICES) return;
  const b = bakeVoice(name);
  if (!ctx || !strips || !b) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  // 사람이 치듯 세기와 때를 조금씩 흩는다
  g.gain.value = v * (0.88 + Math.random() * 0.24);
  src.connect(g).connect(strips[strip]);
  src.start(Math.max(ctx.currentTime, at + (Math.random() * 2 - 1) * 0.006));
  ends.push(at + b.duration / rate);
}
/** 음높이가 있는 악기: 가까운 옥타브 표본의 빠르기를 바꿔 튼다 */
function tone(strip: Strip, voice: string, semi: number, at: number, v: number): void {
  const from = semi < 6 ? 0 : semi < 18 ? 12 : 24;
  hit(strip, `${voice}${from}`, at, v, Math.pow(2, (semi - from) / 12));
}

/** 예약한 마디마다 언제부터 어느 화음인가 (효과음의 음을 맞추려고) */
let heard: { at: number; chord: ChordId }[] = [];
/** 반음 semi(도에서)가 화음의 음과 반음으로 부딪치면 그 화음의 음으로 옮긴다 */
export function besideChord(semi: number, chord: ChordId): number {
  const { root, third } = CHORDS[chord];
  const pcs = [root, root + third, root + 7].map((x) => (((x - semi) % 12) + 12) % 12);
  if (pcs.includes(0)) return semi;
  return pcs.includes(1) ? semi + 1 : pcs.includes(11) ? semi - 1 : semi;
}
/** 지금 울리는 화음에 맞춘 음. 음악이 쉬면 그대로 */
export function tuned(semi: number): number {
  const now = ctx?.currentTime ?? 0;
  const at = heard.filter((h) => h.at <= now).at(-1);
  return at ? besideChord(semi, at.chord) : semi;
}
/** 화음마다 그 위에 얹기 좋은 장3화음의 바탕: 장화음은 제 자리, 단화음은 나란한 장조 (라단조 위의 도장조) */
const FRIEND: Record<ChordId, number> = { C: 0, Am: 0, F: 5, Dm: 5, G: 7, Em: 7, E: 4 };
/** 바탕음이 from인 장3화음 가락을 화음 chord 위로 옮기는 반음 (가까운 쪽으로, -6~5) */
export const friendly = (from: number, chord: ChordId): number => ((FRIEND[chord] - from + 18) % 12) - 6;
/** 지금(과 delay초 뒤) 울릴 화음에 맞춰 긴 소리를 옮길 반음. 음악이 쉬면 0 */
export function shiftFor(from: number, delay = 0): number {
  const now = (ctx?.currentTime ?? 0) + delay;
  const at = heard.filter((h) => h.at <= now).at(-1);
  return at ? friendly(from, at.chord) : 0;
}

/** 마디가 시작될 때: 곡이 바뀌었으면 갈아타고, 다음 마디를 받고, 형편을 읽는다 */
function turnBar(): void {
  held = scene;
  const play = mood === "play" || mood === "hush";
  const next: SongId = !play ? (({ shop: "shop", won: "dawn", lost: "rest" } as const)[mood as "shop" | "won" | "lost"] ?? "menu") : held.boss ? ({ wool: "boss", moon: "bossMoon", king: "bossKing" } as const)[held.boss] : (held.place ?? musicPlace(stage));
  const k = play ? `${next}:${stage}:${seed}` : next;
  if (k !== key) {
    key = k;
    song = next;
    bars = compose(next, play ? seed * 31 + stage : seed);
  }
  bar = bars.next().value;
}

/** 8분음표 한 칸을 예약하고 그 길이를 돌려준다 */
function stepAt(i: number, at: number): number {
  if (i === 0) {
    turnBar();
    heard = [...heard.slice(-2), { at, chord: bar.chord }];
  }
  ends = ends.filter((e) => e > at);
  const th: Song = SONGS[song];
  const s = held;
  // 대장의 체력이 줄수록 층이 는다: 0 처음, 1 셋에 둘, 2 셋에 하나
  const rage = th.boss ? (s.bossHp < 0.34 ? 2 : s.bossHp < 0.67 || th.king ? 1 : 0) : 0;
  const step = th.step * (rage === 2 ? 0.95 : 1);
  const t = i % 2 ? at + step * th.swing : at;
  const hush = mood === "hush";
  const breath = bar.fill === 4 && i >= 4;
  const accent = i === 0 ? 1 : i === 4 ? 0.86 : i % 2 ? 0.6 : 0.72;
  const c = CHORDS[bar.chord];
  const root = base(c);
  const shift = th.shift ?? 0;

  // 먹먹함: 깜깜 시간이면 많이, 멈춰 있으면 조금
  const want = scene.dark && !th.boss ? 520 : scene.dark ? 900 : hush ? 1500 : OPEN;
  if (want !== cutoff) {
    cutoff = want;
    for (const f of filters) f.frequency.setTargetAtTime(want, at, want > 5000 ? 0.5 : 0.3);
  }

  // 가락
  const m = bar.notes[i];
  const quietLead = s.lowHp ? 0.75 : 1;
  if (m != null && !(breath && i > 4) && (th.drums > 0 || bar.tune || i % 2 === 0)) {
    tone("lead", bar.lead, m + shift, t, (bar.tune ? 0.95 * accent + 0.12 : accent) * quietLead);
    if (rage >= 1) tone("lead", "celesta", m, t, (0.35 + rage * 0.25) * accent + 0.1);
    if (th.shimmer && (bar.tune ? i % 4 === 0 : i === 4)) tone("spark", "glass", m + 12, t, 0.45);
  }
  // 가락 밑의 여린 아르페지오
  if (bar.tune && th.drums > 0 && i % 2 === 1 && !breath && bar.notes[i] == null) tone("lead", bar.lead, arpNote(bar.chord, bar.arp, i) + shift, t, 0.24);
  if (bar.high && i >= 6 && !breath) tone("spark", "glass", root + 24 + (i === 7 ? c.third : 0), t, i === 6 ? 0.8 : 0.65);
  // 연쇄가 이어지는 동안: 위에서 화음이 잘게 반짝이고 기타가 두꺼워진다
  if (scene.chain && !hush && !breath) {
    tone("spark", "glass", root + 12 + [0, c.third, 7, 12][i % 4]!, t, 0.6);
    if (i % 2 === 0) hit("chop", `chop${bar.chord}`, t, 0.7);
  }

  if (i === 0) hit("pad", `pad${bar.chord}`, at, th.pad * (s.ending || hush ? 1.25 : 1));
  // 베이스
  const low = hz(root - 12) / 110;
  const drive = (th.boss || s.elite) && !hush && !s.ending;
  if (i === 0) hit("bass", "bass", at, 1, low);
  else if (breath) void 0;
  // 대장의 낮은 줄은 홍보 영상과 같은 꼴: 바탕을 몰아치다 5도와 옥타브로 튄다
  else if (drive && th.boss) hit("bass", "bass", t, [1, 0.5, 0.64, 0.5, 0.8, 0.5, 0.64, 0.5][i]! * 0.85 * (1 + rage * 0.15), low * Math.pow(2, [0, 0, 7, 0, 0, 12, 7, 0][i]! / 12));
  else if (drive) hit("bass", "bass", t, i % 2 ? 0.45 : 0.68, i === 7 ? low * 1.5 : low);
  else if (th.drums === 0 || hush || s.ending || bar.bass === 0) { if (i === 4) hit("bass", "bass", t, 0.6, low); }
  else if (bar.bass === 1) {
    if (i === 3 || i === 4) hit("bass", "bass", t, i === 3 ? 0.45 : 0.7, low);
    if (i === 6 && bar.high) hit("bass", "bass", t, 0.55, low * (root > -4 ? 0.75 : 1.5));
  } else if (i === 2 || i === 3 || i === 6) hit("bass", "bass", t, 0.55, i === 6 ? low * 1.5 : low);

  // 심장 소리: 깜깜할 때는 또렷이, 체력이 낮을 때는 살짝
  if ((scene.dark || s.lowHp) && !hush && i % 4 < 2) hit("tom", "tom", t, (scene.dark ? 1.5 : 0.7) * (i % 4 ? 0.65 : 1), 0.62);

  if (th.drums === 0) {
    if (bar.chop && bar.tune && i === 4) hit("chop", `chop${bar.chord}`, t, 0.5);
    if (th.drips && i === 6 && bar.high) hit("drop", "drop", t, 0.7);
    return step;
  }
  if (hush) return step;
  const drums = th.drums;
  if (bar.chop && !breath && !s.ending) {
    if (i === 2 || i === 6) hit("chop", `chop${bar.chord}`, t, 0.9);
    else if ((bar.chop === 2 || rage === 2 || (s.elite && !th.boss)) && (i === 3 || i === 5)) hit("chop", `chop${bar.chord}`, t, 0.45);
  }
  // 끝나기 직전에는 셰이커만 남는다
  if (!breath) {
    const layer = s.ending ? 0 : Math.max(bar.drums, s.elite || th.boss ? 2 : 0);
    if (layer >= 1 && (i === 0 || (i === 5 && bar.bass === 2))) hit("kick", "kick", t, (i === 0 ? 1 : 0.55) * drums);
    if (layer >= 2 && i === 4) hit("rim", "rim", t, drums);
    if (s.elite && !th.boss && (i === 1 || i === 7)) hit("rim", "rim", t, 0.4 * drums, 1.12);
    hit("shaker", "shaker", t, (i % 4 === 2 ? 1 : i % 2 ? 0.5 : 0.7) * drums * (bar.drums === 0 ? 0.5 : 1), 0.96 + Math.random() * 0.08);
    if ((th.busy || rage >= 1) && !s.ending) hit("shaker", "shaker", at + step * 0.5, (0.35 + rage * 0.15) * drums, 1.08);
    // 엘리트와 대장: 낮은 북이 한 층 더
    if (drive) {
      const beatAt = th.boss ? [1, 0, 0, 0.6, 0, 0, 0.8, rage ? 0.6 : 0][i]! : [0, 0, 0, 0.8, 0, 0, 1, 0.6][i]!;
      if (beatAt) hit("tom", "tom", t, beatAt * drums * (1 + rage * 0.2), i === 6 ? 1.12 : i === 7 ? 1.26 : 0.94);
      if (rage === 2 && i % 2 === 0) hit("kick", "kick", t, 0.6);
    }
  }
  if (th.drips && (i === 3 || (i === 7 && bar.high))) hit("drop", "drop", t, 0.9, i === 3 ? 1 : 1.26);
  // 마디 끝의 채움
  if (i >= 5 && !s.ending) {
    if (bar.fill === 1) hit("drop", "drop", t, 0.8, [0.8, 1, 1.26][i - 5]);
    else if (bar.fill === 2) hit("tom", "tom", t, 0.7 + (i - 5) * 0.15, [1.3, 1.12, 0.94][i - 5]);
    else if (bar.fill === 3) {
      hit("rim", "rim", t, 0.5 * drums, 1.12);
      if (i === 7) hit("rim", "rim", t + step * 0.5, 0.7 * drums, 1.2);
    }
  }
  return step;
}

/** until초까지 예약한다 */
export function musicUntil(until: number): void {
  while (nextBeat < until) {
    nextBeat += stepAt(beat % 8, nextBeat);
    beat++;
  }
}
/** 짧은 간격으로 불러 조금 앞까지 예약한다. silent면 쉰다 */
export function musicTick(silent: boolean): void {
  if (!ctx || ctx.state !== "running") return;
  if (mood === "off" || silent) {
    nextBeat = 0;
    heard = [];
    return;
  }
  if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.05;
  musicUntil(ctx.currentTime + 0.3);
}
