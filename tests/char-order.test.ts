import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/data/index.ts";
import { UNLOCKS } from "../src/progression/unlocks.ts";

describe("캐릭터를 늘어놓는 차례", () => {
  it("처음부터 열린 친구가 맨 앞이고, 모든 캐릭터가 한 번씩 있다", () => {
    expect(UNLOCKS.order.slice(0, UNLOCKS.start.length)).toEqual(UNLOCKS.start);
    expect([...UNLOCKS.order].sort()).toEqual(Object.keys(CHARACTERS).sort());
  });

  it("잰 해금 순서(보통·서툰 봇 평균)와 같다", () => {
    expect(Object.keys(UNLOCKS.measured).sort()).toEqual(Object.keys(UNLOCKS.characters).sort());
    const rest = UNLOCKS.order.slice(UNLOCKS.start.length);
    const mean = rest.map((id) => (UNLOCKS.measured[id]![0] + UNLOCKS.measured[id]![1]) / 2);
    expect(mean).toEqual([...mean].sort((a, b) => a - b));
  });

  it("'다음에 열릴 친구'를 고르는 at은 잰 값의 평균이라, 새 세이브에서는 차례대로 안내한다", () => {
    for (const [id, [normal, clumsy]] of Object.entries(UNLOCKS.measured)) expect(UNLOCKS.characters[id]!.at).toBe(Math.round((normal + clumsy) / 2));
  });
});
