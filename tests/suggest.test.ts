import { describe, expect, it } from "vitest";
import { costFor, isUnlocked, nodesFor, suggestNode } from "../src/progression/meta.ts";
import type { MetaBook } from "../src/progression/meta.ts";

describe("영구 강화의 '다음 하나' 강조", () => {
  it("첫 판 선물(90코인)로는 가장 싼 경제가 아니라 오래 버티는 것을 권한다", () => {
    expect(suggestNode({}, "olly", 90)).toEqual({ id: "sturdy", cost: 75, buy: true });
  });
  it("조금 모자라면 돈 갈래로 새지 않고 버티는 힘을 목표로 삼는다", () => {
    expect(suggestNode({}, "olly", 10)).toEqual({ id: "sturdy", cost: 75, buy: false });
    expect(suggestNode({}, "olly", 70)).toEqual({ id: "sturdy", cost: 75, buy: false });
  });
  it("권한 것은 늘 지금 살 수 있고, 권한 대로 사면 트리가 다 찬다", () => {
    const book: MetaBook = {};
    for (let i = 0; i < 200; i++) {
      const s = suggestNode(book, "cue", 1e6);
      if (!s) break;
      const p = (book.cue ??= {});
      expect(isUnlocked(p, s.id)).toBe(true);
      expect(costFor(book, "cue", s.id)!.cost).toBe(s.cost);
      p[s.id] = (p[s.id] ?? 0) + 1;
    }
    expect(suggestNode(book, "cue", 1e6)).toBeNull();
    for (const n of nodesFor("cue")) expect(book.cue![n.id]).toBe(n.maxLevel);
  });
});
