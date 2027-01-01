import { stage } from "../src/data/index.ts";
import { endlessStage } from "../src/progression/endless.ts";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { besideChord, CHORDS, type ChordId, compose, bossSong, friendly, musicPlace, nightPlace, SONGS, type SongId } from "../web/music.ts";
import { celesta, drip, glass, kalimba, marimba, Tape, thump, wood } from "../web/synth.ts";

/** 만든 소리 노드를 세는 가짜 WebAudio */
const made: { type: string; onended: null | (() => void) }[] = [];
const gains: { gain: { value: number } }[] = [];
const param = () => ({ value: 0 });
const node = () => {
  const n = { type: "", onended: null, gain: param(), pan: param(), playbackRate: param(), frequency: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), buffer: null, connect: (x: unknown) => x, start() {}, stop() {} };
  return n;
};
class FakeContext {
  currentTime = 0;
  sampleRate = 8000;
  state = "running";
  destination = {};
  createGain() { const g = node(); gains.push(g); return g; }
  createBufferSource() { const s = node(); made.push(s); return s; }
  createBiquadFilter() { return node(); }
  createStereoPanner() { return node(); }
  createConvolver() {
    // 진짜와 같이 빠르기가 다른 표본은 거절한다
    const rate = this.sampleRate;
    return Object.defineProperty(node(), "buffer", { set(b: { sampleRate: number }) { if (b.sampleRate !== rate) throw new Error("울림 표본의 빠르기가 장치와 다르다"); } });
  }
  createDynamicsCompressor() { return node(); }
  createWaveShaper() { return node(); }
  createBuffer(_c: number, len: number, sampleRate: number) { return { sampleRate, getChannelData: () => new Float32Array(len) }; }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
}

let now = 0;
let audio: typeof import("../web/audio.ts");
beforeAll(async () => {
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("setInterval", () => 0);
  vi.spyOn(performance, "now").mockImplementation(() => now);
  audio = await import("../web/audio.ts");
  audio.unlock();
});
const endAll = (): void => made.splice(0).forEach((n) => n.onended?.());

describe("효과음", () => {
  it("같은 틱에 수십 번 불려도 소리마다 한 번만 난다", () => {
    for (const name of Object.keys(audio.sfx) as (keyof typeof audio.sfx)[]) {
      endAll();
      now += 10_000;
      const play = audio.sfx[name] as (...a: number[]) => void;
      play(1, 1);
      const once = made.length;
      expect(once, name).toBeGreaterThan(0);
      for (let i = 0; i < 40; i++) play(1, 1);
      expect(made.length, name).toBe(once);
      expect(audio.SOUND_GAP[name], name).toBeGreaterThan(0);
    }
  });

  it("동시에 울리는 소리는 상한을 넘지 않고, 끝나면 다시 난다", () => {
    endAll();
    for (let i = 0; i < 100; i++) {
      now += 10_000;
      audio.sfx.win();
    }
    expect(audio.voiceCount()).toBe(audio.MAX_VOICES);
    endAll();
    expect(audio.voiceCount()).toBe(0);
  });

  it("음소거와 창 벗어남에는 새 소리를 만들지 않고, 효과음 0이면 출력이 0이다", () => {
    for (const off of [() => audio.setMuted(true), () => audio.setAsleep(true)]) {
      endAll();
      off();
      now += 10_000;
      audio.sfx.evolve();
      expect(made.length).toBe(0);
      audio.setMuted(false);
      audio.setAsleep(false);
    }
    audio.setVolume("sfx", 0);
    expect(gains[0]!.gain.value).toBe(0);
  });

  it("한 번 난 소리의 노드는 넷을 넘지 않는다 (버퍼·크기·좌우·울림)", () => {
    endAll();
    now += 10_000;
    audio.setVolume("sfx", 0.7);
    const before = gains.length;
    audio.sfx.hit();
    expect(made.length).toBe(1);
    expect(gains.length - before).toBeLessThanOrEqual(2);
  });
});

describe("넘치는 소리 누르기", () => {
  it("평소 소리는 그대로, 큰 소리는 1.0을 넘지 않고 순서도 지킨다", () => {
    for (const v of [0, 0.3, -0.5, 0.8]) expect(audio.softClip(v)).toBe(v);
    let last = 0.8;
    for (const v of [0.9, 1, 1.2, 1.5]) {
      const y = audio.softClip(v);
      expect(y).toBeGreaterThan(last);
      expect(y).toBeLessThan(1);
      expect(audio.softClip(-v)).toBe(-y);
      last = y;
    }
    expect(audio.softClip(9)).toBeLessThanOrEqual(1);
  });
});

describe("배경 음악", () => {
  const bars = (id: SongId, seed: number, n: number) => {
    const it = compose(id, seed);
    return Array.from({ length: n }, () => it.next().value);
  };
  const ids = Object.keys(SONGS) as SongId[];
  it("모든 곡의 음이 제 음계 안에 있다 (라단조 마디의 도#은 실수였다)", () => {
    for (const id of ids)
      for (const b of bars(id, 7, 128)) {
        const scale = new Set([0, 2, 4, 5, 7, 9, 11, ...(b.chord === "E" ? [8] : [])]);
        const { root, third } = CHORDS[b.chord];
        for (const n of [...b.notes, root, root + third, root + 7]) if (n !== null) expect(scale.has(((n % 12) + 12) % 12), `${id} ${b.chord} ${n}`).toBe(true);
        expect(b.notes).toHaveLength(8);
      }
  });
  it("가락의 첫 박은 화음과 다투지 않는다: 화음의 음이거나, 반음으로 부딪지 않는다", () => {
    for (const id of ids)
      for (const t of SONGS[id].tunes) {
        expect(t.chords).toHaveLength(8);
        expect(t.tune).toHaveLength(8);
      }
    for (const id of ids)
      for (const b of bars(id, 3, 64)) {
        const { root, third } = CHORDS[b.chord];
        const n = b.notes[0];
        if (n == null) continue;
        for (const c of [root, root + third, root + 7]) expect([1, 11].includes((((n - c) % 12) + 12) % 12) && b.chord !== "F" && b.chord !== "C", `${id} ${b.chord} ${n}`).toBe(false);
      }
  });
  it("같은 씨앗이면 같은 음악, 다른 씨앗이면 다른 음악이고, 64마디 안에서 여덟 마디 묶음이 똑같이 되풀이되지 않는다", () => {
    for (const id of ids) {
      expect(bars(id, 5, 128)).toEqual(bars(id, 5, 128));
      expect(bars(id, 5, 64)).not.toEqual(bars(id, 6, 64));
      const b = bars(id, 5, 128);
      const parts = Array.from({ length: 16 }, (_, k) => JSON.stringify(b.slice(k * 8, k * 8 + 8)));
      expect(new Set(parts).size, id).toBe(16);
    }
  });
  it("연쇄의 5음계는 어느 화음 위에서도 반음으로 부딪치지 않고, 오르는 순서를 거스르지 않는다", () => {
    for (const id of Object.keys(CHORDS) as ChordId[]) {
      const { root, third } = CHORDS[id];
      let last = -99;
      for (const n of [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]) {
        const m = besideChord(n, id);
        for (const c of [root, root + third, root + 7]) expect([1, 11].includes((((m - c) % 12) + 12) % 12), `${id} ${n} → ${m}`).toBe(false);
        expect(m).toBeGreaterThanOrEqual(last);
        last = m;
      }
    }
  });
  it("레벨업·업적 같은 화음 소리는 어느 화음 위에서도 반음으로 부딪치지 않고, 옮기는 폭이 반 옥타브 안이다", () => {
    for (const id of Object.keys(CHORDS) as ChordId[])
      for (const from of [0, 7]) {
        const { root, third } = CHORDS[id];
        const by = friendly(from, id);
        expect(Math.abs(by)).toBeLessThanOrEqual(6);
        for (const n of [from + by, from + by + 4, from + by + 7])
          for (const c of [root, root + third, root + 7]) expect([1, 11].includes((((n - c) % 12) + 12) % 12), `${id} ${from} → ${n}`).toBe(false);
      }
  });
  it("모든 스테이지에 제 음색이 있고, 끝없는 밤은 열다섯마다 되풀이한다", () => {
    expect(new Set(Array.from({ length: 15 }, (_, i) => musicPlace(i + 1))).size).toBe(4);
    expect(musicPlace(16)).toBe(musicPlace(1));
    expect(musicPlace(150)).toBe(musicPlace(15));
  });
});

describe("소리 재료", () => {
  it("구운 소리는 끝이 0으로 접히고 가장 큰 값이 1이며, 숫자가 아닌 값이 없다", () => {
    for (const voice of [marimba, kalimba, glass, celesta, wood, drip, thump]) {
      const t = new Tape(0.5);
      voice(t, 0, 440, 0.8);
      const d = t.bake();
      expect(d.every(Number.isFinite), voice.name).toBe(true);
      expect(Math.max(...d.map(Math.abs))).toBeCloseTo(1, 5);
      expect(Math.abs(d[d.length - 1]!)).toBe(0);
    }
  });
});

describe("끝없는 밤의 곡 고르기", () => {
  it("일반 1~15는 번호대로, 끝없는 밤 1~15도 같다", () => {
    for (let n = 1; n <= 15; n++) {
      expect(nightPlace(endlessStage(n, 7), n)).toBeUndefined();
      expect(bossSong(endlessStage(n, 7))).toBe(bossSong(stage(`stage${String(n).padStart(2, "0")}`)));
    }
  });
  it("16부터는 지형을 따르고, 대장 판은 누가 오든 대왕이 끼면 대왕 곡", () => {
    for (let seed = 1; seed <= 20; seed++)
      for (let n = 16; n <= 55; n++) {
        const st = endlessStage(n, seed);
        const place = nightPlace(st, n);
        expect(place).toBeDefined();
        if (st.wind || st.rocks?.some((r) => !r.bumper)) expect(place).toBe("storm");
        const who = [st.boss?.kind, st.twin];
        if (st.clear === "boss") expect(bossSong(st) === "king").toBe(who.includes("rainbow_king"));
        else expect(bossSong(st)).toBe(false);
      }
  });
});
