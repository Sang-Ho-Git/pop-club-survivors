import { describe, expect, it } from "vitest";
import { RULES } from "../src/core/rules.ts";
import { step } from "../src/core/game.ts";
import { botInput } from "../src/sim/bot.ts";
import { startStage } from "../src/sim/campaign.ts";
import { applySnapshot, takeSnapshot } from "../src/sim/snapshot.ts";
import type { Game } from "../src/core/types.ts";

const start = (stage: string, friend = 4, gift = 7): Game =>
  startStage(3, "olly", stage, { level: 1, xp: 0, hp: 999, passives: {}, weapons: [{ id: "herd_dog", lv: 1, branch: null }], gold: 0, purchases: 0, revives: 0, cardRerolls: 2, visits: { friend, gift, who: "frost" } }, null, false, true, { news: false });

describe("뜸한 때의 작은 무리", () => {
  it("6~9스테이지에만 걸고, 손님이 오는 스테이지는 뺀다", () => {
    expect(start("stage06").lull).toBeDefined();
    expect(start("stage05").lull).toBeUndefined();
    expect(start("stage06", 6, 7).lull).toBeUndefined();
    expect(start("stage07", 4, 7).lull).toBeUndefined();
  });

  it("secs초 동안 연쇄가 없으면 든 공 색의 무리를 보낸다", () => {
    const g = start("stage06");
    step(g, { moveX: 0, moveY: 0, whistle: false });
    g.time = RULES.lull.secs;
    const before = g.enemies.length;
    const color = g.ball!.current;
    step(g, { moveX: 0, moveY: 0, whistle: false });
    const added = g.enemies.slice(before).filter((e) => e.color === color);
    expect(added.length).toBeGreaterThanOrEqual(RULES.lull.size);
    expect(g.lull!.at).toBeGreaterThanOrEqual(RULES.lull.secs);
  });

  it("판에서 연쇄가 나면 그때부터 다시 센다", () => {
    const g = start("stage06");
    let chains = 0;
    for (let i = 0; i < 60 * RULES.tickHz && g.phase === "play"; i++) {
      const at = g.time;
      g.choices = [];
      step(g, botInput(g));
      if (!g.events.some((e) => e.type === "pop" && e.chainDepth >= 1)) continue;
      chains++;
      expect(g.lull!.at).toBe(at);
    }
    expect(chains).toBeGreaterThan(0);
  });

  it("도중 저장·이어 하기에 시각이 남는다", () => {
    const a = start("stage06");
    for (let i = 0; i < 25 * RULES.tickHz && a.phase === "play"; i++) step(a, botInput(a));
    const b = start("stage06");
    applySnapshot(b, JSON.parse(JSON.stringify(takeSnapshot(a))));
    expect(b.lull).toEqual(a.lull);
  });
});
