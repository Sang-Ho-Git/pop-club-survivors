import { describe, expect, it } from "vitest";
import { initBall } from "../src/combat/ball.ts";
import { createGame } from "../src/core/game.ts";
import type { Color, Game } from "../src/core/types.ts";
import { character, ENEMIES } from "../src/data/index.ts";
import { put, run } from "./helpers.ts";

/** 길잡이 별 ±80°를 단 판에서 오른쪽(0°)으로 던진 공의 각도 (도) */
function throwRight(place: (g: Game, at: (deg: number, dist: number, color: Color) => void) => void): number {
  const g = createGame({ seed: 1, character: character("shepherd"), enemyDefs: ENEMIES, stage: null, ballMode: true });
  initBall(g);
  g.player.stats.aim_assist = 80;
  place(g, (deg, dist, color) => void put(g, color, g.player.x + Math.cos((deg * Math.PI) / 180) * dist, g.player.y + Math.sin((deg * Math.PI) / 180) * dist));
  const { x, y } = g.player;
  g.ball!.current = "red";
  run(g, 1, { moveX: 0, moveY: 0, whistle: false, throwBall: true, aimX: x + 100, aimY: y });
  const b = g.balls[0]!;
  return (Math.atan2(b.vy, b.vx) * 180) / Math.PI;
}

describe("길잡이 별", () => {
  it("빗나갈 공은 가장 가까운 거리가 아니라 가장 가까운 각도의 같은 색으로 꺾인다", () => {
    const a = throwRight((_, at) => {
      at(20, 500, "red");
      at(-60, 150, "red");
    });
    expect(a).toBeCloseTo(20, 0);
  });

  it("조준 그대로 같은 색에 맞으면 꺾지 않는다", () => {
    const a = throwRight((_, at) => {
      at(2, 400, "red");
      at(30, 150, "red");
    });
    expect(a).toBeCloseTo(0, 5);
  });

  it("쿠션을 노린 조준은 꺾지 않는다", () => {
    const a = throwRight((g, at) => {
      g.player.x = g.arena.w - 100;
      at(120, 200, "red");
    });
    expect(a).toBeCloseTo(0, 5);
  });

  it("조준 선의 첫 방울이 다른 색이면 꺾는다", () => {
    const a = throwRight((_, at) => {
      at(0, 200, "blue");
      at(30, 300, "red");
    });
    expect(a).toBeCloseTo(30, 0);
  });
});
