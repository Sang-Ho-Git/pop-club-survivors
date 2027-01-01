import { describe, expect, it, vi } from "vitest";

/** 예약된 소리만 적는 가짜 AudioContext: [때, 표본 이름, 빠르기] */
async function player() {
  vi.resetModules();
  const music = await import("../web/music.ts");
  const names = new Map<object, string>();
  const played: [number, string, number][] = [];
  const param = () => ({ value: 0, setTargetAtTime() {} });
  const node = (more: object = {}) => ({ connect: (to: unknown) => to, ...more });
  const ac = {
    currentTime: 0,
    state: "running",
    createBuffer: (_c: number, len: number, rate: number) => ({ duration: len / rate, getChannelData: () => new Float32Array(len) }),
    createBiquadFilter: () => node({ frequency: param(), type: "" }),
    createGain: () => node({ gain: param() }),
    createStereoPanner: () => node({ pan: param() }),
    createBufferSource: () => {
      const src = node({ buffer: null as object | null, playbackRate: param(), start: (t: number) => played.push([t, names.get(src.buffer!)!, +src.playbackRate.value.toFixed(3)]) }) as ReturnType<typeof node> & { buffer: object | null; playbackRate: { value: number }; start: (t: number) => void };
      return src;
    },
  };
  music.openMusic(ac as never, node() as never, node() as never);
  for (const k of music.musicVoices()) names.set(music.bakeVoice(k)!, k);
  return { music, ac, played };
}

/** 판의 음악 앞 n초의 음 (세기·때를 흩는 것은 빼고) */
async function notes(seed: number, sec = 20): Promise<string[]> {
  const { music, played } = await player();
  music.setMusicStage(3, seed);
  music.setMusicMood("play");
  music.musicUntil(sec);
  return played.filter(([, n]) => n !== "shaker").map(([, n, r]) => `${n}@${r}`);
}

describe("배경 음악", () => {

  it("같은 씨앗이면 같은 음, 다른 씨앗이면 다르다", async () => {
    const [a, b, c] = [await notes(11), await notes(11), await notes(12)];
    expect(a.length).toBeGreaterThan(40);
    expect(b).toEqual(a);
    expect(c).not.toEqual(a);
  }, 30_000);

  it("결과의 징글을 기다리다 바로 다시 시작하면 곧 음악이 난다", async () => {
    const { music, ac, played } = await player();
    music.setMusicMood("play");
    music.musicTick(false);
    ac.currentTime = 10;
    music.setMusicMood("won");
    music.musicTick(false);
    played.length = 0;
    ac.currentTime = 10.7;
    music.setMusicMood("play");
    music.musicTick(false);
    expect(played.length).toBeGreaterThan(0);
    expect(Math.min(...played.map(([t]) => t))).toBeLessThan(11);
  }, 30_000);
});

describe("판의 형편이 바뀔 때", () => {
  it("대장·엘리트·깜깜 시간이 들고 나도 끊기지 않고, 지나간 층은 남지 않는다", async () => {
    const { music, ac, played } = await player();
    music.setMusicStage(5, 7);
    music.setMusicMood("play");
    const base = { boss: false as const, bossHp: 1, elite: false, dark: false, chain: false, lowHp: false, ending: false };
    const run = (scene: object, from: number) => {
      music.setMusicScene({ ...base, ...scene });
      played.length = 0;
      for (let t = from; t < from + 12; t += 0.12) {
        ac.currentTime = t;
        music.musicTick(false);
      }
      // 앞 형편의 마디가 끝난 뒤(4초)만 본다
      return played.filter(([t]) => t >= from + 4 && t < from + 12);
    };
    const heart = (a: typeof played) => a.filter(([, n, r]) => n === "tom" && r === 0.62).length;
    const steps: [string, object][] = [["평소", {}], ["대장", { boss: "wool" }], ["대장 격파", {}], ["엘리트", { elite: true }], ["엘리트 처치", {}], ["깜깜", { dark: true }], ["깜깜 끝", {}]];
    let from = 0;
    for (const [name, scene] of steps) {
      const got = run(scene, from);
      from += 12;
      expect(got.length, name).toBeGreaterThan(8);
      expect(heart(got) > 0, name).toBe(name === "깜깜");
    }
  }, 30_000);
});
