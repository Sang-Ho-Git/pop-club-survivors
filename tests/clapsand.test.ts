import { describe, expect, it } from "vitest";
import { step } from "../src/core/game.ts";
import { NO_INPUT } from "../src/core/types.ts";
import { makeWeapon } from "../src/weapons/weapons.ts";
import { character, ENEMIES, weapon } from "../src/data/index.ts";
import { createGame } from "../src/core/game.ts";
import { newSave } from "../src/progression/save.ts";
import { statValue, UNLOCKS } from "../src/progression/unlocks.ts";
import { put, run } from "./helpers.ts";

const game = (w: string, lv: number | "evo" = 1, branch: string | null = null) =>
  createGame({ seed: 1, character: character(w === "hand_clap" ? "clap" : "sand"), enemyDefs: ENEMIES, stage: null, weapons: [makeWeapon(weapon(w), lv, branch)], ballMode: true });

describe("박수 (신나)", () => {
  it("가까운 같은 색 방울이 한 걸음 다가간다. 다른 색은 그대로", () => {
    const g = game("hand_clap");
    const { x, y } = g.player;
    const a = put(g, "red", x + 100, y);
    const b = put(g, "red", x + 100, y + 80);
    const c = put(g, "blue", x - 120, y);
    const before = { gap: Math.hypot(a.x - b.x, a.y - b.y), cx: c.x };
    run(g, 2);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(before.gap - 30);
    expect(Math.abs(c.x - before.cx)).toBeLessThan(10);
    expect(g.weapons[0]!.hits).toBeGreaterThan(0);
  });

  it("다가갈 짝이 없으면 기다린다", () => {
    const g = game("hand_clap");
    put(g, "red", g.player.x + 100, g.player.y);
    run(g, 2);
    expect(g.weapons[0]!.fires).toBe(0);
  });
});

describe("모래시계 (느긋)", () => {
  it("모래 자리 안의 방울은 느려지고, 자리는 시간이 지나면 사라진다", () => {
    const g = game("hour_glass");
    const e = put(g, "red", g.player.x + 150, g.player.y);
    put(g, "red", e.x + e.radius * 2, e.y);
    step(g, NO_INPUT);
    expect(g.weapons[0]!.sands).toHaveLength(1);
    run(g, 2);
    expect(e.slowT ?? 0).toBeGreaterThan(0);
    g.enemies.length = 0;
    run(g, 240);
    expect(g.weapons[0]!.sands).toHaveLength(0);
  });
});

describe("새 해금 조건", () => {
  it("버틴 소동은 누적 기록, 도전 도장은 주간 도장과 오늘의 도전 날 수를 합친다", () => {
    const s = newSave();
    s.totals.commotions = 7;
    s.weekly.stamps = [2, 1, 1];
    s.daily.days = 3;
    expect(statValue(s, "total", "commotions")).toBe(7);
    expect(statValue(s, "total", "stamps")).toBe(7);
    expect(UNLOCKS.characters.clap!.any[0]!.stat).toBe("commotions");
    expect(UNLOCKS.characters.sand!.any.map((c) => c.stat)).toEqual(["stamps", "hardWins", "reached"]);
  });
});
