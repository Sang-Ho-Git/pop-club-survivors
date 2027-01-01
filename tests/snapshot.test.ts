import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stateHash, step } from "../src/core/game.ts";
import { RULES } from "../src/core/rules.ts";
import type { Game } from "../src/core/types.ts";
import { CAMPAIGN, CHARACTERS } from "../src/data/index.ts";
import { PRISM_IDS } from "../src/combat/prism.ts";
import { botInput } from "../src/sim/bot.ts";
import { startStage } from "../src/sim/campaign.ts";
import type { Carry } from "../src/sim/campaign.ts";
import { liveGame, readLive, rulesMark, takeLive } from "../src/sim/resume.ts";
import type { LiveRun } from "../src/sim/resume.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";

const builds = JSON.parse(readFileSync(new URL("../web/dev-builds.json", import.meta.url), "utf8")) as Record<string, Record<string, Carry>>;

const play = (g: Game, ticks: number): void => {
  for (let i = 0; i < ticks && g.phase === "play"; i++) step(g, botInput(g));
};

/** 봇으로 at틱까지 돌리고 적었다가 되살려, 끊지 않은 게임과 after틱 뒤를 견준다 */
function roundTrip(character: string, n: number, seed: number, at: number, after: number, endless = false, prisms = false): void {
  const carry = builds[character]?.[String(Math.min(n, CAMPAIGN.length))] ?? null;
  const id = endless ? `stage${n}` : CAMPAIGN[n - 1]!;
  const make = (): Game => startStage(seed, character, id, carry, null, false, true, { endless: endless ? { seed } : undefined, commotion: true });
  const a = make();
  // 버티기만 하지 않고 무기·효과가 쌓인 상태를 보도록 체력을 넉넉히
  a.player.hp = a.player.maxHp = 1e9;
  if (prisms) a.player.prisms = [...PRISM_IDS];
  play(a, at);
  const b = applySnapshot(make(), JSON.parse(JSON.stringify(takeSnapshot(a))));
  expect(stateHash(b)).toBe(stateHash(a));
  play(a, after);
  play(b, after);
  expect(stateHash(b)).toBe(stateHash(a));
  expect(JSON.stringify(takeSnapshot(b))).toBe(JSON.stringify(takeSnapshot(a)));
}

const HZ = RULES.tickHz;

describe("스테이지 도중 저장", () => {
  it.each(Object.keys(CHARACTERS))("%s: 되살린 게임이 끊지 않은 게임과 똑같이 굴러간다", (id) => {
    roundTrip(id, 8, 11, 40 * HZ, 15 * HZ);
  }, 60_000);

  it.each([1, 2, 5, 9, 11, 13, 15])("스테이지 %i (보스·엘리트·소동·기믹)", (n) => {
    roundTrip("olly", n, 7, 55 * HZ, 20 * HZ);
  }, 60_000);

  it.each([13, 14, 15])("스테이지 %i: 무지개 카드 셋과 둥둥 방울도 그대로 되살아난다", (n) => {
    for (const at of [20, 45, 70]) roundTrip("cue", n, 5, at * HZ, 25 * HZ, false, true);
  }, 90_000);

  it("끝없는 밤 25", () => roundTrip("cue", 25, 3, 45 * HZ, 15 * HZ, true), 60_000);

  it("뜸한 때의 무리(뺀 것)의 타이머 칸이 든 옛 저장도 읽힌다", () => {
    const make = (): Game => startStage(1, "olly", "stage06", null, null, false, true);
    const old = make() as Game & { lull?: { at: number } };
    old.lull = { at: 3 };
    const g = applySnapshot(make(), JSON.parse(JSON.stringify(takeSnapshot(old))));
    play(g, 5 * HZ);
    expect(g.time).toBeGreaterThan(4);
  });

  it("모르는 모양이면 던진다", () => {
    const g = startStage(1, "olly", "stage01", null, null, false, true);
    const s = takeSnapshot(g);
    expect(() => applySnapshot(startStage(1, "olly", "stage01", null, null, false, true), { ...s, v: 99 })).toThrow();
  });
});

describe("하던 자리와 규칙 변경", () => {
  const run: LiveRun = { character: "olly", stageIndex: 1, seed: 5, carry: null };
  const save = () => {
    const g = startStage(run.seed + 7919, "olly", CAMPAIGN[1]!, null, null, true, true);
    play(g, 600);
    return { g, live: JSON.parse(JSON.stringify(takeLive(run, {}, null, null, g))) as ReturnType<typeof takeLive> };
  };

  it("규칙이 같으면 그 자리에서", () => {
    const { g, live } = save();
    const back = liveGame(readLive(live)!)!;
    expect(back.restored).toBe(true);
    expect(stateHash(back.g)).toBe(stateHash(g));
  });

  it("규칙 지문이 다르면 (수치를 바꾼 빌드, 지문이 없는 옛 저장) 스테이지를 처음부터", () => {
    const { live } = save();
    for (const rules of ["0", undefined as unknown as string]) {
      const back = liveGame(readLive({ ...live, rules })!)!;
      expect([back.restored, back.g.tick]).toEqual([false, 0]);
    }
  });

  it("게임 상태를 손으로 고쳤거나 깨졌으면 스테이지를 처음부터 (되살린 뒤 화면을 그리다 죽던 것)", () => {
    const { live } = save();
    const nodes = live.snap.nodes.map((n) => (n[0] === "o" ? (["o", n[1].map(([k, v]) => [k, k === "color" ? "constructor" : v])] as typeof n) : n));
    for (const bad of [{ ...live, snap: { ...live.snap, nodes } }, { ...live, sum: undefined as unknown as string }, { ...live, mission: { kind: "toString" } }]) {
      const back = liveGame(readLive(bad)!)!;
      expect([back.restored, back.g.tick]).toEqual([false, 0]);
    }
  });

  it("수치가 바뀌면 지문이 바뀌고, 보이는 글만 바뀌면 그대로", () => {
    const g = startStage(1, "olly", "stage01", null, null, false, true);
    const mark = rulesMark(g);
    const hz = RULES.stage as { betweenHeal: number };
    const was = hz.betweenHeal;
    hz.betweenHeal = was + 0.01;
    expect(rulesMark(g)).not.toBe(mark);
    hz.betweenHeal = was;
    const st = g.stage as { name: string };
    st.name = "다른 이름";
    expect(rulesMark(g)).toBe(mark);
  });

  it("쓰러진 순간을 적으면 되살린 게임도 쓰러져 있다", () => {
    const { g } = save();
    g.player.hp = 0;
    g.player.dead = true;
    const live = JSON.parse(JSON.stringify(takeLive(run, {}, null, null, g)));
    expect(liveGame(readLive(live)!)!.g.player.dead).toBe(true);
  });
});
