import { describe, expect, it } from "vitest";
import { ENEMIES, STAGES } from "../src/data/index.ts";
import { RULES } from "../src/core/rules.ts";
import { spawnEnemy } from "../src/combat/spawner.ts";
import { drumHaste, traitOnDeath } from "../src/combat/traits.ts";
import { hurtPlayer } from "../src/combat/hurt.ts";
import { step } from "../src/core/game.ts";
import { applyCard, drawCards } from "../src/progression/levelup.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";

const still = { moveX: 0, moveY: 0, whistle: false };
const game = (stage = "stage13") => startStage(7, "olly", stage, null);

describe("둥둥 방울", () => {
  it("13~15스테이지에만 일정이 있고 도감에 설명이 있다", () => {
    expect(Object.values(STAGES).filter((s) => s.drum).map((s) => s.id)).toEqual(["stage13", "stage14", "stage15"]);
    expect(ENEMIES.drum!.trait).toBe("drum");
  });

  it("곁의 방울을 빨리 걷게 하고, 없어지면 멈춰 세운다", () => {
    const g = game();
    const d = spawnEnemy(g, "drum", "red", 400, 400);
    const near = spawnEnemy(g, "jelly", "blue", 400 + RULES.traits.drum.radius - 5, 400);
    const far = spawnEnemy(g, "jelly", "blue", 400 + RULES.traits.drum.radius + 40, 400);
    g.drums.push(d);
    expect(drumHaste(g, near)).toBe(RULES.traits.drum.haste);
    expect(drumHaste(g, far)).toBe(1);
    expect(drumHaste(g, d)).toBe(1);
    d.dead = true;
    traitOnDeath(g, d);
    expect(near.state).toBe("stunned");
    expect(near.stunT).toBe(RULES.traits.drum.stun);
    expect(far.state).toBe("walk");
  });

  it("일정한 시각에 같은 색 말랑 방울과 함께 하나만 온다", () => {
    const g = game();
    g.drumAt = 0;
    g.player.iframes = 999;
    step(g, still);
    const drums = g.enemies.filter((e) => e.trait === "drum");
    expect(drums).toHaveLength(1);
    expect(g.enemies.some((e) => e.kind === "jelly" && e.groupId === drums[0]!.id && e.color === drums[0]!.color)).toBe(true);
    g.drumAt = 0;
    step(g, still);
    expect(g.enemies.filter((e) => e.trait === "drum")).toHaveLength(1);
  });
});

describe("무지개 카드", () => {
  it("정해진 레벨에만 셋째 자리에 하나 나오고, 가진 것은 다시 나오지 않는다", () => {
    const g = game("stage03");
    const [first] = RULES.cards.prism.levels;
    expect(drawCards(g, undefined, first! - 1).some((c) => c.kind === "prism")).toBe(false);
    const cards = drawCards(g, undefined, first);
    expect(cards).toHaveLength(RULES.cards.count);
    expect(cards.filter((c) => c.kind === "prism")).toHaveLength(1);
    g.player.prisms = ["rain", "shield"];
    expect(drawCards(g, undefined, first)[2]).toEqual({ kind: "prism", id: "boom" });
  });

  it("고르면 다음 스테이지로 이어진다", () => {
    const g = game("stage03");
    applyCard(g, { kind: "prism", id: "rain" });
    const next = startStage(8, "olly", "stage04", carryOf(g));
    expect(next.player.prisms).toEqual(["rain"]);
  });

  it("방패는 한 대를 막고 정한 시간 뒤에 다시 찬다", () => {
    const g = game("stage03");
    applyCard(g, { kind: "prism", id: "shield" });
    const hp = g.player.hp;
    hurtPlayer(g, 10);
    expect(g.player.hp).toBe(hp);
    hurtPlayer(g, 10);
    expect(g.player.hp).toBe(hp - 10);
    g.time = RULES.cards.prism.shield.every + 1;
    hurtPlayer(g, 10);
    expect(g.player.hp).toBe(hp - 10);
  });
});
