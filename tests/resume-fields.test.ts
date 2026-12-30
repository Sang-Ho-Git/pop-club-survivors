/**
 * 칸마다 왕복 시험: 판 기록·carry·세이브 누적의 어느 칸도 '이어 하기 저장 → 복원 → 판 끝 기록'에서 사라지지 않는다.
 * ('버틴 소동'이 이어 한 판에서 0이 되던 버그 같은 것.) 칸 목록은 타입과 빈 값에서 뽑으므로 새 칸도 자동으로 걸린다.
 */
import { describe, expect, it } from "vitest";
import { emptyFeats } from "../src/progression/achievements.ts";
import { emptyDex } from "../src/progression/dex.ts";
import { newSave, parseSave, recordRun, serializeSave } from "../src/progression/save.ts";
import { openShop } from "../src/progression/shop.ts";
import { emptyStory } from "../src/progression/story.ts";
import { emptyExtras, emptyRunStats, RUN_STAT_KEYS } from "../src/progression/unlocks.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import type { Carry } from "../src/sim/campaign.ts";
import { readResume, resumeGame, TALLY, tallyResult } from "../src/sim/resume.ts";
import type { Resume, RunTally } from "../src/sim/resume.ts";

/** 빈 값에 없는 0이 아닌 서로 다른 수를 채운다 */
const filled = <T extends object>(empty: T, from = 3): T => Object.fromEntries(Object.keys(empty).map((k, i) => [k, from + i])) as T;

const tally: Required<RunTally> = {
  popped: 101,
  bestChain: 102,
  cushionPops: 103,
  threeCushions: 104,
  extras: filled(emptyExtras()),
  elites: 105,
  missions: 106,
  noHit: true,
  boss: true,
  evolved: ["kick"],
  dex: { ...emptyDex(), used: ["kick"], playSeconds: 107 },
  weaponHits: 108,
  weaponFires: 109,
  thrown: 110,
  lowTime: 111,
  story: { ...emptyStory(), hits: { kick: 5 }, chain: 6, chainStage: 2, lowTime: 3 },
  tookPact: true,
  assisted: true,
};

const carry: Required<Carry> = {
  prisms: ["rain"],
  level: 9,
  xp: 321,
  hp: 44,
  passives: { thick_fleece: 2 },
  weapons: [{ id: "herd_dog", lv: 3, branch: null }],
  gold: 55,
  purchases: 2,
  revives: 1,
  cardRerolls: 1,
  bonusHp: 30,
  surge: { area: 2 },
  visits: { friend: 4, gift: 7, who: "frost" },
};

function saved(): Resume {
  const g = startStage(7, "olly", "stage01", carry, undefined, true, true);
  const shop = openShop(g);
  return { v: 1, run: { character: "olly", stageIndex: 0, seed: 7, ...tally } as never, profile: {}, carry, rng: g.rng.state(), shop, sold: shop.items.map(() => null), dare: null };
}

const roundTrip = (): Resume => {
  const s = parseSave(serializeSave({ ...newSave(), resume: saved() }));
  if (!s.ok) throw new Error(s.error);
  return readResume(s.save.resume)!;
};

describe("이어 하기: 칸마다 살아남는다", () => {
  it("판 기록의 모든 칸", () => {
    const run = roundTrip().run as unknown as Record<string, unknown>;
    for (const k of Object.keys(TALLY) as (keyof RunTally)[]) expect(run[k], k).toEqual(tally[k]);
  });

  it("carry의 모든 칸이 다시 만든 게임에 그대로", () => {
    const back = carryOf(resumeGame(roundTrip())) as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(carry)) {
      if (k === "surge") expect(back[k]).toMatchObject(v as object);
      else expect(back[k], k).toEqual(v);
    }
  });

  it("이어 한 판이 끝나면 런 기록의 모든 칸이 누적·최고에 들어간다", () => {
    const run = roundTrip().run as unknown as RunTally;
    const s = recordRun(newSave(), { character: "olly", reached: 1, won: false, coins: 0, ...tallyResult(run) });
    for (const k of RUN_STAT_KEYS) {
      expect(s.totals[k], k).toBeGreaterThan(0);
      expect(s.bests[k], k).toBeGreaterThan(0);
      expect(s.characters.olly!.bests![k], k).toBeGreaterThan(0);
    }
  });
});

describe("세이브: 칸마다 살아남는다", () => {
  it("누적 목록은 빈 기록의 칸을 모두 담는다", () => {
    expect([...RUN_STAT_KEYS].sort()).toEqual(Object.keys(emptyRunStats()).sort());
  });

  it("누적·최고·업적 기록의 모든 칸", () => {
    const base = newSave();
    const feats = Object.fromEntries(Object.entries(emptyFeats()).map(([k, v]) => [k, Array.isArray(v) ? ["kick"] : k === "noHit" || k === "boss" ? 1 : 4]));
    const save = { ...base, totals: filled(base.totals), bests: filled(base.bests, 40), feats: feats as never };
    const back = parseSave(serializeSave(save));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.save.totals).toEqual(save.totals);
    expect(back.save.bests).toEqual(save.bests);
    expect(back.save.feats).toEqual(save.feats);
  });
});
