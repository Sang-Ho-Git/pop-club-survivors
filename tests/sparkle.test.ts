/** 팡 반짝이: 캐릭터마다 사서 켜는 보이는 것뿐인 꾸미기 */
import { describe, expect, it } from "vitest";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import { buySparkle, SPARKLES, sparkleOf, toggleSparkle } from "../src/progression/sparkle.ts";

/** 꾸미기가 열린 세이브 (영구 강화 10번) */
const rich = (coins: number): SaveData => ({ ...newSave(), coins, meta: { olly: { sturdy: 10 } } });
const back = (s: SaveData): SaveData => {
  const r = parseSave(serializeSave(s));
  if (!r.ok) throw new Error(r.error);
  return r.save;
};

describe("팡 반짝이", () => {
  it("캐릭터당 모두 900코인", () => {
    expect(SPARKLES.reduce((a, s) => a + s.price, 0)).toBe(900);
  });

  it("사면 바로 켜지고, 캐릭터마다 따로, 한 번에 하나", () => {
    let s = buySparkle(rich(1000), "olly", "star");
    expect(s.coins).toBe(800);
    expect(sparkleOf(s, "olly")?.id).toBe("star");
    expect(sparkleOf(s, "cue")).toBeNull();
    s = buySparkle(s, "olly", "heart");
    expect(sparkleOf(s, "olly")?.id).toBe("heart");
    s = toggleSparkle(s, "olly", "star");
    expect(sparkleOf(s, "olly")?.id).toBe("star");
    s = toggleSparkle(s, "olly", "star");
    expect(sparkleOf(s, "olly")).toBeNull();
    expect(s.coins).toBe(500);
  });

  it("코인이 모자라거나, 이미 있거나, 아직 안 열렸으면 그대로", () => {
    expect(buySparkle(rich(100), "olly", "star").coins).toBe(100);
    const s = buySparkle(rich(1000), "olly", "star");
    expect(buySparkle(s, "olly", "star").coins).toBe(800);
    const early = { ...newSave(), coins: 1000 };
    expect(buySparkle(early, "olly", "star")).toBe(early);
  });

  it("저장하고 불러와도 남고, 옛 세이브는 칸이 없다. 모르는 값은 버린다", () => {
    const s = buySparkle(rich(1000), "olly", "flower");
    expect(sparkleOf(back(s), "olly")?.id).toBe("flower");
    expect(back(newSave()).sparkles).toBeUndefined();
    const bad = back({ ...newSave(), sparkles: { olly: { owned: ["star", "x"], on: "heart" }, cue: { owned: [] } } } as SaveData);
    expect(bad.sparkles).toEqual({ olly: { owned: ["star"] } });
  });
});
