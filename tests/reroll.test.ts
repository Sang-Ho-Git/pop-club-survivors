import { describe, expect, it } from "vitest";
import { RULES } from "../src/core/rules.ts";
import { canReroll, cardLabel, drawCards, rerollChoice } from "../src/progression/levelup.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";

const game = (seed = 1) => startStage(seed, "shepherd", "stage01", null, null, true, true, { news: false });
function ask(g: ReturnType<typeof game>) {
  g.choices.push({ kind: "levelup", level: 2, cards: drawCards(g) });
}
const labels = (g: ReturnType<typeof game>) => g.choices[0]!.cards.map(cardLabel).sort().join();

describe("레벨업 카드 다시 뽑기", () => {
  it("한 판에 정해진 횟수만 쓰고, 방금과 같은 세 장은 안 나온다", () => {
    const g = game();
    ask(g);
    for (let k = 0; k < RULES.cards.rerolls; k++) {
      const before = labels(g);
      expect(rerollChoice(g)).toBe(true);
      expect(labels(g)).not.toBe(before);
    }
    expect(g.player.cardRerolls).toBe(0);
    expect(canReroll(g)).toBe(false);
    const last = labels(g);
    expect(rerollChoice(g)).toBe(false);
    expect(labels(g)).toBe(last);
  });

  it("같은 시드면 다시 뽑은 것도 같다", () => {
    const [a, b] = [game(7), game(7)];
    for (const g of [a, b]) {
      ask(g);
      rerollChoice(g);
    }
    expect(labels(a)).toBe(labels(b));
  });

  it("상자 선택지는 다시 뽑지 않는다", () => {
    const g = game();
    g.choices.push({ kind: "chest", cards: drawCards(g) });
    expect(rerollChoice(g)).toBe(false);
    expect(g.player.cardRerolls).toBe(RULES.cards.rerolls);
  });

  it("남은 횟수는 다음 스테이지로 이어지고, 이 칸이 없는 옛 기록은 다 남은 것으로 본다", () => {
    const g = game();
    ask(g);
    rerollChoice(g);
    const carry = carryOf(g);
    expect(carry.cardRerolls).toBe(RULES.cards.rerolls - 1);
    expect(startStage(2, "shepherd", "stage02", carry).player.cardRerolls).toBe(RULES.cards.rerolls - 1);
    const { cardRerolls: _, ...old } = carry;
    expect(startStage(2, "shepherd", "stage02", old).player.cardRerolls).toBe(RULES.cards.rerolls);
  });
});
