import { describe, expect, it } from "vitest";
import { RULES } from "../src/core/rules.ts";
import { META, PASSIVES } from "../src/data/index.ts";

describe("색 공 던지는 간격", () => {
  it("설명 글의 하한이 규칙과 같다", () => {
    const floor = `${RULES.ball.minCooldown}초`;
    expect(PASSIVES.mirror_shard!.note).toContain(floor);
    for (const n of META.nodes.filter((n) => n.effect.ballCooldown)) expect(n.note, n.id).toContain(floor);
  });

  it("영구 강화(집중·빠른 장전)만으로는 하한에 거의 닿는 데까지다", () => {
    const focus = META.nodes.find((n) => n.id === "focus")!;
    const rack = META.nodes.find((n) => n.id === "quick_rack")!;
    const cd = RULES.ball.cooldown * (1 - focus.maxLevel * focus.effect.cooldown!) * (1 - rack.maxLevel * rack.effect.ballCooldown!);
    expect(cd).toBeGreaterThan(RULES.ball.minCooldown - 0.01);
  });
});
