/** 시험이 한 번도 안 지나던 곳: 벽·공의 각도 보정, 끝없는 밤 이어 하기, 브라우저 저장소, 업적 이름 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { launchAuxBall } from "../src/combat/ball.ts";
import { createGame, step } from "../src/core/game.ts";
import type { Game } from "../src/core/types.ts";
import { character, CHARACTERS, ENEMIES, WEAPONS } from "../src/data/index.ts";
import { ACHIEVEMENTS, achievementName } from "../src/progression/achievements.ts";
import { applyMeta } from "../src/progression/meta.ts";
import { browserStore } from "../src/progression/save.ts";
import { openShop } from "../src/progression/shop.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import { resumeGame } from "../src/sim/resume.ts";
import { makeWeapon, tickWalls } from "../src/weapons/weapons.ts";
import { put, run } from "./helpers.ts";

const empty = (): Game => {
  const g = createGame({ seed: 1, character: character("shepherd"), enemyDefs: ENEMIES, stage: null, ballMode: true });
  g.player.hp = g.player.maxHp = 1e9;
  run(g, 1);
  return g;
};

describe("반사벽 각도 보정", () => {
  /** 세로 벽에 오른쪽으로 날아온 적. 같은 색은 벽 앞 왼쪽 아래에 있다 */
  const bounce = (aimAssist: boolean): { vx: number; vy: number } => {
    const g = empty();
    const { x, y } = g.player;
    const w = makeWeapon(WEAPONS.reflect_wall!, 7, "A");
    g.walls.push({ x1: x + 200, y1: y - 100, x2: x + 200, y2: y + 100, t: 5, weapon: w, boost: 1, aimAssist, shock: 0 });
    put(g, "red", x + 80, y + 90);
    const e = put(g, "red", x + 195, y);
    e.state = "launched";
    e.vx = 500;
    e.vy = 0;
    tickWalls(g);
    return { vx: e.vx, vy: e.vy };
  };

  it("보정이 있으면 튕긴 적이 같은 색 쪽으로 꺾이고 속도는 그대로다", () => {
    const plain = bounce(false);
    const aimed = bounce(true);
    expect(plain.vy).toBeCloseTo(0);
    expect(aimed.vx).toBeLessThan(0);
    expect(aimed.vy).toBeGreaterThan(0);
    expect(Math.hypot(aimed.vx, aimed.vy)).toBeCloseTo(Math.hypot(plain.vx, plain.vy));
  });
});

describe("스스로 꺾이는 보조 공", () => {
  /** 오른쪽 벽에 쏜 공이 쿠션에서 튕긴 직후의 방향. 같은 색 무리는 왼쪽 아래 */
  const afterCushion = (steer: number): number => {
    const g = empty();
    g.player.x = g.arena.w - 200;
    g.player.y = g.arena.h / 2;
    put(g, "red", g.arena.w - 450, g.player.y + 200);
    put(g, "red", g.arena.w - 422, g.player.y + 200);
    launchAuxBall(g, 0, "red", "break_shot", 1, steer);
    for (let t = 0; t < 60; t++) {
      step(g, { moveX: 0, moveY: 0, whistle: false });
      const b = g.balls[0];
      if (b && b.bounces > 0) return b.vy / Math.hypot(b.vx, b.vy);
    }
    throw new Error("쿠션에 닿지 않음");
  };

  it("steer가 있는 공만 쿠션에서 같은 색 무리 쪽으로 꺾인다", () => {
    expect(afterCushion(0)).toBeCloseTo(0);
    expect(afterCushion(0.5)).toBeGreaterThan(0.3);
  });
});

describe("끝없는 밤 이어 하기", () => {
  it("캠페인 길이를 넘은 스테이지도 그 번호의 스테이지로 다시 만든다", () => {
    const n = 23;
    const meta = applyMeta(CHARACTERS.olly!, {});
    const carry = carryOf(startStage(1, "olly", "stage01", null, meta, false, true));
    const rng = [1, 2, 3, 4];
    const g = resumeGame({ v: 1, run: { character: "olly", stageIndex: n, seed: 7, endless: true }, profile: {}, carry, rng, shop: openShop(empty()), sold: [], dare: null });
    const want = startStage(7 + n * 7919, "olly", `stage${n + 1}`, carry, meta, true, true, { endless: { seed: 7 } });
    expect(g.stage).toEqual(want.stage);
    expect(g.rng.state()).toEqual(rng);
    expect(g.stage!.enemyHpMul).toBeGreaterThan(startStage(7, "olly", "stage01", carry, meta, true, true, { endless: { seed: 7 } }).stage!.enemyHpMul);
  });
});

describe("브라우저 저장소", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("읽고 쓴다", () => {
    const box = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v) });
    const s = browserStore("k");
    expect(s.read()).toBeNull();
    s.write("a");
    expect(s.read()).toBe("a");
  });

  it("저장 공간이 막혀 있어도 오류를 내지 않는다", () => {
    const boom = (): never => {
      throw new Error("막힘");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom });
    const s = browserStore();
    expect(s.read()).toBeNull();
    expect(() => s.write("a")).not.toThrow();
  });
});

describe("업적 이름", () => {
  it("id를 이름으로 바꾸고 모르는 id는 그대로 보여 준다", () => {
    const a = ACHIEVEMENTS[0]!;
    expect(achievementName(a.id)).toBe(a.name);
    expect(achievementName("없는_업적")).toBe("없는_업적");
  });
});

