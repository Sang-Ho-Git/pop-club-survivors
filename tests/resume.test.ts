import { recomputeStats } from "../src/progression/passives.ts";
import { describe, expect, it } from "vitest";
import { step, stateHash } from "../src/core/game.ts";
import { Rng } from "../src/core/rng.ts";
import { dailyMeta } from "../src/progression/daily.ts";
import { recordWeekly, weeklyChallenge } from "../src/progression/weekly.ts";
import { applyQuests, startWeaponUse } from "../src/progression/quests.ts";
import { applyMeta } from "../src/progression/meta.ts";
import { stageExtras } from "../src/progression/unlocks.ts";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";
import { buy, openShop, reroll } from "../src/progression/shop.ts";
import { settleChests } from "../src/progression/chest.ts";
import { CHARACTERS, SHOP } from "../src/data/index.ts";
import { botInput } from "../src/sim/bot.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import { readResume, resumeGame } from "../src/sim/resume.ts";
import type { Resume } from "../src/sim/resume.ts";
import type { Game } from "../src/core/types.ts";

const SEED = 4242;
const meta = applyMeta(CHARACTERS.olly!, {});

/** 스테이지를 봇으로 깨고 정비 상점까지 */
function clearStage(): Game {
  const g = startStage(SEED, "olly", "stage01", null, meta, false, true);
  g.player.maxHp = g.player.hp = 1e6;
  for (let t = 0; t < 60 * 400 && (g.phase === "play" || g.phase === "wrapup"); t++) step(g, botInput(g));
  expect(g.phase).toBe("cleared");
  settleChests(g);
  g.player.hp = 60;
  g.player.gold = 500;
  return g;
}

const snapshot = (g: Game, shop: ReturnType<typeof openShop>): Resume => ({
  v: 1,
  run: { character: "olly", stageIndex: 0, seed: SEED },
  profile: {},
  carry: carryOf(g),
  rng: g.rng.state(),
  shop,
  sold: shop.items.map(() => null),
  dare: null,
});

const roundTrip = (r: Resume): Resume => {
  const s = parseSave(serializeSave({ ...newSave(), resume: r }));
  if (!s.ok) throw new Error(s.error);
  const back = readResume(s.save.resume);
  if (!back) throw new Error("읽지 못함");
  return back;
};

/** 다음 스테이지를 처음부터 n틱 */
function nextStage(g: Game, ticks: number): Game {
  const n = startStage(SEED + 7919, "olly", "stage02", carryOf(g), meta, false, true);
  for (let t = 0; t < ticks; t++) step(n, botInput(n));
  return n;
}

describe("판 이어 하기", () => {
  it("판 기록의 칸을 하나도 빠뜨리지 않는다 (버틴 소동이 사라져 누적 기록까지 지워졌다)", () => {
    const g = clearStage();
    const s = snapshot(g, openShop(g));
    const extras = { bombPops: 1, bigPops: 2, longChains: 3, cherries: 4, cleanStages: 5, commotions: 6 };
    // 판 기록에 칸이 늘면 여기서 걸린다
    expect(Object.keys(stageExtras(g.stats, true)).sort()).toEqual(Object.keys(extras).sort());
    const back = roundTrip({ ...s, run: { ...s.run, extras } as Resume["run"] });
    expect((back.run as unknown as { extras: typeof extras }).extras).toEqual(extras);
  });

  it("난수 상태를 되살리면 그 자리부터 같은 수가 나온다", () => {
    const a = new Rng(7);
    for (let i = 0; i < 9; i++) a.next();
    const b = new Rng(1);
    b.restore(a.state());
    expect([b.next(), b.next(), b.next()]).toEqual([a.next(), a.next(), a.next()]);
  });

  it("닫았다 연 상점은 같은 물건·같은 새로고침이고, 이어 한 다음 스테이지는 끊지 않은 판과 같다", () => {
    const g = clearStage();
    const shop = openShop(g, { freeRerolls: 1 });
    const i = shop.items.findIndex((it) => it.price <= g.player.gold);
    buy(g, shop, i);
    const saved = roundTrip(snapshot(g, structuredClone(shop)));
    const back = resumeGame(saved);
    expect(back.player.gold).toBe(g.player.gold);
    expect(back.player.hp).toBeCloseTo(g.player.hp);
    expect(carryOf(back)).toEqual(carryOf(g));
    expect(saved.shop.items).toEqual(shop.items);
    // 새로고침을 두 번: 닫았다 열어도 같은 물건
    for (let k = 0; k < 2; k++) {
      reroll(g, shop, SHOP.slots);
      reroll(back, saved.shop, SHOP.slots);
      expect(saved.shop).toEqual(shop);
    }
    expect(stateHash(nextStage(back, 600))).toBe(stateHash(nextStage(g, 600)));
  }, 30_000);

  it("오늘·주간 도전의 판은 시작한 날짜의 조건으로 이어지고, 기록 규칙은 그대로다", () => {
    const c = weeklyChallenge("2027-01-04");
    const weekly: Resume = { ...snapshot(clearStage(), openShop(clearStage())), run: { character: c.character, stageIndex: 0, seed: c.seed, daily: c, pranks: c.pranks, locked: [] } };
    weekly.carry = carryOf(startStage(c.seed, c.character, "stage01", null, dailyMeta(c), false, true, { pranks: c.pranks }));
    weekly.shop = { items: [], freeRerolls: 0, evolved: [] };
    const back = readResume(JSON.parse(JSON.stringify(weekly)));
    expect(back?.run.daily).toEqual(c);
    const g = resumeGame(back!);
    expect(g.weapons.map((w) => w.def.id)).toEqual(weekly.carry.weapons.map((w) => w.id));
    // 기록은 판이 끝날 때 시작한 주의 것으로 남는다 (이어 한 것과 상관없다)
    const r = recordWeekly(newSave(), { date: back!.run.daily!.date, reached: 7, won: false, time: 1, pops: 1, character: c.character });
    expect(r.save.weekly.history[0]!.date).toBe("2027-01-04");
  }, 30_000);

  it("친구 미션 셈은 끊기지도 두 번 세지도 않는다: 실린 누적에 다음 스테이지 몫만 더해진다", () => {
    const g = clearStage();
    const first = startWeaponUse(g, "herd_dog");
    expect(first.weaponFires).toBeGreaterThan(0);
    const saved = roundTrip({ ...snapshot(g, openShop(g)), run: { character: "olly", stageIndex: 0, seed: SEED, ...first } as Resume["run"] });
    // 되살린 상점의 무기에는 지난 스테이지의 몫이 없다 (다시 더해지지 않는다)
    const back = resumeGame(saved);
    expect(startWeaponUse(back, "herd_dog")).toEqual({ weaponHits: 0, weaponFires: 0 });
    const run = saved.run as unknown as typeof first;
    expect([run.weaponHits, run.weaponFires]).toEqual([first.weaponHits, first.weaponFires]);
    // 다음 스테이지의 몫은 끊지 않은 판과 같고, 판 끝에 한 번 셈하면 같은 진행이다
    const next = (from: Game): number => startWeaponUse(nextStage(from, 900), "herd_dog").weaponFires;
    const whole = first.weaponFires + next(g);
    const resumed = run.weaponFires + next(back);
    expect(resumed).toBe(whole);
    const done = (fires: number) => applyQuests(newSave(), { character: "olly", reached: 2, won: false, coins: 0, weaponHits: fires, maxChain: 3 }).quests;
    expect(done(resumed)).toEqual(done(whole));
  }, 30_000);

  it("없거나 모양이 다르거나 데이터에 없는 것이 들어 있으면 버린다", () => {
    const g = clearStage();
    const r = snapshot(g, openShop(g));
    expect(readResume(r)).not.toBeNull();
    const bad = (change: (x: any) => void): Resume | null => {
      const x = JSON.parse(JSON.stringify(r));
      change(x);
      return readResume(x);
    };
    expect(readResume(undefined)).toBeNull();
    expect(bad((x) => (x.v = 2))).toBeNull();
    expect(bad((x) => (x.run.character = "없음"))).toBeNull();
    expect(bad((x) => (x.run.stageIndex = 14))).toBeNull();
    expect(bad((x) => (x.carry.weapons[0].id = "없는무기"))).toBeNull();
    expect(bad((x) => (x.carry.weapons[0].lv = 99))).toBeNull();
    expect(bad((x) => (x.carry.passives.없음 = 1))).toBeNull();
    expect(bad((x) => (x.profile.없는강화 = 1))).toBeNull();
    expect(bad((x) => x.shop.items.push({ card: { kind: "newWeapon", id: "x" }, price: 1 }))).toBeNull();
    // 산 물건의 글이 깨진 것은 판을 버리지 않고 글만 버린다
    expect(bad((x) => (x.sold = [0.5, { title: "a" }, { title: "a", body: "b", tag: "c" }]))!.sold).toEqual([null, null, { title: "a", body: "b", tag: "c" }]);
    expect(bad((x) => (x.rng = [1]))).toBeNull();
    // 옛 세이브에는 필드가 없다
    const old = parseSave('{"version":2}');
    expect(old.ok && "resume" in old.save).toBe(false);
  }, 30_000);
});

it("갈림길을 방금 고른 상점을 이어 해도 체력과 회복이 끊지 않은 판과 같다", () => {
  const g = clearStage();
  // clearStage의 튼튼한 체력을 걷고, 고른 패시브까지 반영한 원래 최대 체력으로 (레벨업에서 체력 패시브를 고를 수 있다)
  recomputeStats(g);
  g.player.hp = 60;
  // 5스테이지 뒤처럼: 이 스테이지에는 길이 없었고, 상점 앞에서 '대가를 치르는 길'을 골랐다
  const fork = { id: "pact" as const, until: 6 };
  const shop = openShop(g);
  const saved = roundTrip({ ...snapshot(g, structuredClone(shop)), run: { character: "olly", stageIndex: 0, seed: SEED, fork, stageFork: null } });
  const back = resumeGame(saved);
  expect([back.player.maxHp, back.player.hp]).toEqual([g.player.maxHp, g.player.hp]);
}, 30_000);

it("판 기록 칸이 빠지거나 이상해도 기본값으로 채워 읽는다 (정산에서 오류가 나 끝낼 수 없었다)", () => {
  const g = clearStage();
  const r = snapshot(g, openShop(g));
  const back = readResume<any>(JSON.parse(JSON.stringify({ ...r, run: { ...r.run, extras: null, dex: 5, evolved: "x", fork: { id: "x" }, story: { hits: 1 } } })))!;
  expect(back.run).toMatchObject({ popped: 0, bestChain: 0, elites: 0, weaponHits: 0, noHit: false, evolved: [], extras: { bombPops: 0, cleanStages: 0 } });
  expect(back.run.dex.defeated).toEqual({});
  expect([back.run.fork, back.run.story]).toEqual([undefined, undefined]);
}, 30_000);

it("박수·모래시계 판도 무기·갈래·레벨째 이어진다", () => {
  for (const [character, weapon] of [["clap", "hand_clap"], ["sand", "hour_glass"]] as const) {
    const g = clearStage();
    const base = snapshot(g, openShop(g));
    const weapons = [{ id: weapon, lv: "evo" as const, branch: "B" }];
    const r: Resume = { ...base, run: { ...base.run, character }, carry: { ...base.carry, weapons, passives: {} }, shop: { ...base.shop, items: [] }, sold: [] };
    expect(carryOf(resumeGame(roundTrip(r))).weapons).toEqual(weapons);
  }
}, 60_000);
