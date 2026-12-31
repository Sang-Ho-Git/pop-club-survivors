import { describe, expect, it } from "vitest";
import { rollVisits } from "../src/combat/visits.ts";
import { traitOnDeath } from "../src/combat/traits.ts";
import { spawnEnemy } from "../src/combat/spawner.ts";
import { stateHash, step } from "../src/core/game.ts";
import { RULES } from "../src/core/rules.ts";
import type { Game } from "../src/core/types.ts";
import { CHARACTERS } from "../src/data/index.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";

const still = { moveX: 0, moveY: 0, whistle: false };
const HZ = RULES.tickHz;
const game = (stage: string, visits = { friend: 4, gift: 6, who: "frost" }): Game => {
  const g = startStage(7, "olly", stage, { level: 5, xp: 0, hp: 100, passives: {}, weapons: [{ id: "kick", lv: 1, branch: null }], gold: 0, purchases: 0, revives: 0, visits }, null, false, true);
  g.player.hp = g.player.maxHp = 1e9;
  return g;
};
const run = (g: Game, sec: number, on?: (g: Game) => void): void => {
  for (let i = 0; i < sec * HZ && g.phase === "play"; i++) {
    step(g, still);
    on?.(g);
  }
};

describe("중반의 손님", () => {
  it("서로 다른 두 스테이지와, 내가 아닌 친구를 시드로 정한다", () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 200; seed++) {
      const v = rollVisits(seed, "olly");
      expect(RULES.visits.stages).toContain(v.friend);
      expect(RULES.visits.stages).toContain(v.gift);
      expect(v.friend).not.toBe(v.gift);
      expect(v.who).not.toBe("olly");
      expect(Object.keys(CHARACTERS)).toContain(v.who);
      expect(rollVisits(seed, "olly")).toEqual(v);
      seen.add(v.friend);
    }
    expect(seen.size).toBe(RULES.visits.stages.length);
  });

  it("판에서 정한 것은 carry에 실려 다음 스테이지에도 그대로다", () => {
    const first = startStage(3, "olly", "stage01", null, null, false, true);
    const carry = carryOf(first);
    expect(carry.visits).toEqual(rollVisits(3, "olly"));
    expect(startStage(999, "olly", "stage02", carry, null, false, true).player.visits).toEqual(carry.visits);
  });

  it("정한 스테이지에만 온다", () => {
    expect(game("stage04").visit).toBeDefined();
    expect(game("stage04").gift).toBeUndefined();
    expect(game("stage06").gift).toBeDefined();
    expect(game("stage07").visit ?? game("stage07").gift).toBeUndefined();
  });

  it("친구는 정한 시간만큼 곁에서 색 공을 던지고 간다", () => {
    const g = game("stage04");
    let thrown = 0;
    let come = 0;
    let bye = 0;
    run(g, g.visit!.at + RULES.visits.friend.secs + 2, (x) => {
      for (const e of x.events) {
        if (e.type === "friend-come") come++;
        if (e.type === "friend-bye") bye++;
      }
      thrown = Math.max(thrown, x.balls.filter((b) => b.by === "friend").length);
    });
    expect(come).toBe(1);
    expect(bye).toBe(1);
    expect(g.visit!.state).toBe("done");
    expect(thrown).toBeGreaterThan(0);
  });

  it("선물 방울은 같은 색 말랑 방울과 와서, 시간이 지나면 떠난다", () => {
    const g = game("stage06");
    g.gift!.at = 0;
    step(g, still);
    const e = g.enemies.find((o) => o.trait === "gift")!;
    expect(g.enemies.some((o) => o !== e && o.groupId === e.groupId && o.color === e.color)).toBe(true);
    g.gift!.left = 0.001;
    step(g, still);
    expect(g.enemies.some((o) => o.trait === "gift")).toBe(false);
    expect(g.events.some((x) => x.type === "gift-gone")).toBe(true);
    expect(g.gift!.state).toBe("done");
  });

  it("터뜨리면 선물 하나가 나온다 (세 가지가 다 나온다)", () => {
    const got = new Set<string>();
    for (let i = 0; i < 40 && got.size < 3; i++) {
      const g = game("stage06");
      g.player.hp = 1;
      for (let k = 0; k < i; k++) g.rng.next();
      const e = spawnEnemy(g, "jelly", "red", 500, 500);
      e.trait = "gift";
      g.gift = { at: 0, left: 5, id: e.id, state: "here" };
      const before = { gold: g.player.gold, hp: g.player.hp, bombs: g.bombs.length };
      traitOnDeath(g, e);
      const open = g.events.find((x) => x.type === "gift-open");
      expect(open?.type).toBe("gift-open");
      if (open?.type !== "gift-open") continue;
      got.add(open.reward);
      if (open.reward === "gold") expect(g.player.gold).toBe(before.gold + RULES.visits.gift.gold);
      if (open.reward === "milk") expect(g.player.hp).toBeGreaterThan(before.hp);
      if (open.reward === "bomb") expect(g.bombs.length).toBe(before.bombs + RULES.visits.gift.bombs);
      expect(g.gift!.state).toBe("done");
    }
    expect([...got].sort()).toEqual(["bomb", "gold", "milk"]);
  });

  it.each([
    ["stage04", "친구가 곁에 있는 도중"],
    ["stage06", "선물 방울이 있는 도중"],
  ])("%s: %s에 적어도 되살린 게임이 똑같이 굴러간다", (stage) => {
    const a = game(stage);
    const at = (a.visit ?? a.gift)!.at;
    run(a, at + 3);
    expect((a.visit ?? a.gift)!.state).toBe("here");
    const b = applySnapshot(game(stage), JSON.parse(JSON.stringify(takeSnapshot(a))));
    expect(stateHash(b)).toBe(stateHash(a));
    run(a, 12);
    run(b, 12);
    expect(stateHash(b)).toBe(stateHash(a));
    expect(JSON.stringify(takeSnapshot(b))).toBe(JSON.stringify(takeSnapshot(a)));
  }, 60_000);

  // 손님은 스테이지가 끝나기 전에 떠나서 봇 퍼즈로는 이 순간이 안 나온다: 끝 직전으로 옮겨 만든다
  it.each([["stage04"], ["stage06"]])("%s: 손님이 있는 채 스테이지가 끝나면 선물 없이 끝나고 다음 스테이지에 남지 않는다", (stage) => {
    const g = game(stage);
    run(g, (g.visit ?? g.gift)!.at + 2);
    expect((g.visit ?? g.gift)!.state).toBe("here");
    const gold = g.player.gold;
    let opened = 0;
    g.tick = Math.floor((g.stage!.duration - 0.2) * HZ);
    g.time = g.tick / HZ;
    run(g, 5, (x) => (opened += x.events.filter((e) => e.type === "gift-open").length));
    expect(g.phase).toBe("cleared");
    expect(opened).toBe(0);
    expect(g.player.gold - gold).toBeLessThan(RULES.visits.gift.gold);
    const next = startStage(7, "olly", "stage07", carryOf(g), null, false, true);
    expect(next.visit ?? next.gift).toBeUndefined();
  }, 60_000);
});
