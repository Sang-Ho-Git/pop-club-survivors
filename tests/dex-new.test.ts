import { expect, test } from "vitest";
import { dexKeys, freshCards } from "../web/dex-new.ts";
import { newSave, recordRun } from "../src/progression/save.ts";

test("본 기록이 없으면 새 칸도 없고, 본 뒤에 모은 칸만 새것이다", () => {
  const a = newSave();
  expect(freshCards(a, null).size).toBe(0);
  const b = recordRun(a, { character: "olly", reached: 1, won: false, coins: 0, dex: { used: ["kick"], branches: ["kick:A"], seen: ["jelly"] } });
  const fresh = freshCards(b, dexKeys(a));
  expect(fresh.has("weapons:kick")).toBe(true);
  expect(fresh.has("enemies:jelly")).toBe(true);
  expect(freshCards(b, dexKeys(b)).size).toBe(0);
});
