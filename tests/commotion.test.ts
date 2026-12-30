import { describe, expect, it } from "vitest";
import { stateHash, step } from "../src/core/game.ts";
import { RULES } from "../src/core/rules.ts";
import { COMMOTION_IDS, rollCommotion, tickCommotion } from "../src/combat/commotion.ts";
import { stage } from "../src/data/index.ts";
import { mergeDex, readDex, emptyDex } from "../src/progression/dex.ts";
import { botInput } from "../src/sim/bot.ts";
import { startStage } from "../src/sim/campaign.ts";
import type { Game } from "../src/core/types.ts";

const start = (seed: number, id = "stage06"): Game => startStage(seed, "olly", id, null, null, false, true, { commotion: true, news: false });

describe("소동", () => {
  it("버티기 스테이지 6~9·11~14에만, 시드로 정하고 여섯 가지가 모두 나온다", () => {
    for (const n of [1, 5, 10, 15]) expect(rollCommotion(1, n, stage(`stage${String(n).padStart(2, "0")}`))).toBeUndefined();
    const seen = new Set(Array.from({ length: 80 }, (_, i) => rollCommotion(i, 6, stage("stage06"))!.id));
    expect([...seen].sort()).toEqual([...COMMOTION_IDS].sort());
    expect(rollCommotion(3, 7, stage("stage07"))).toEqual(rollCommotion(3, 7, stage("stage07")));
    expect(startStage(1, "olly", "stage06", null).commotion).toBeUndefined();
  });

  it("예고 뒤에 시작하고, 길이가 지나면 끝나며 골드를 준다. 스테이지 길이는 그대로", () => {
    for (const id of COMMOTION_IDS) {
      const g = start(9);
      g.commotion!.id = id;
      const at = g.commotion!.at;
      const before = g.enemies.length + g.milks.length;
      const seen: string[] = [];
      const run = (time: number): void => {
        g.time = time;
        g.events.length = 0;
        tickCommotion(g);
        for (const e of g.events) if (e.type === "commotion") seen.push(e.what);
      };
      run(at - RULES.commotion.warn);
      run(at);
      if (id === "march" || id === "ring" || id === "cherry") expect(g.enemies.length + g.milks.length, id).toBeGreaterThan(before);
      const gold = g.player.gold;
      run(at + RULES.commotion.duration);
      expect(seen, id).toEqual(["warn", "start", "end"]);
      expect(g.player.gold - gold).toBe(RULES.commotion.gold);
      expect(g.stage!.duration).toBe(stage("stage06").duration);
    }
  });

  it("한 색 소나기 동안 소환되는 짝은 그 색뿐이다", () => {
    const g = start(9);
    g.commotion = { id: "mono", at: 1, color: "blue", state: "on" };
    g.time = 2;
    g.enemies.length = 0;
    g.spawnTimer = 0;
    step(g, { moveX: 0, moveY: 0, whistle: false });
    expect(new Set(g.enemies.filter((e) => e.kind !== "gray" && e.color !== "rainbow").map((e) => e.color))).toEqual(new Set(["blue"]));
  });

  it("같은 시드면 같은 판이다", () => {
    const run = (): string => {
      const g = start(21);
      // 레벨업 패시브가 능력치를 다시 계산해도 쓰러지지 않게 바탕값도 올린다
      g.player.baseStats = { ...g.player.baseStats, max_hp: 1e6 };
      g.player.maxHp = g.player.hp = 1e6;
      for (let i = 0; i < 60 * 80; i++) step(g, botInput(g));
      expect(g.commotion!.state).toBe("done");
      return stateHash(g);
    };
    expect(run()).toBe(run());
  }, 30_000);

  it("도감에 지나간 소동이 남는다", () => {
    const d = mergeDex(mergeDex(emptyDex(), { commotions: ["dark"] }), { commotions: ["ring", "dark"] });
    expect(d.commotions).toEqual(["dark", "ring"]);
    expect(readDex(JSON.parse(JSON.stringify(d))).commotions).toEqual(["dark", "ring"]);
    expect("commotions" in readDex({})).toBe(false);
  });
});
