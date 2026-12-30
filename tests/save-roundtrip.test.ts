/** 내보내기 → 새 프로필에서 가져오기: 스무 명·업적 52·친구 미션·이어 할 판까지 그대로 */
import { expect, it } from "vitest";
import { step } from "../src/core/game.ts";
import { CAMPAIGN, CHARACTERS } from "../src/data/index.ts";
import { ACHIEVEMENTS } from "../src/progression/achievements.ts";
import { settleChests } from "../src/progression/chest.ts";
import { applyMeta, nodesFor } from "../src/progression/meta.ts";
import { QUESTS } from "../src/progression/quests.ts";
import { newSave, parseSave, recordRun, serializeSave } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import { openShop } from "../src/progression/shop.ts";
import { botInput } from "../src/sim/bot.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import { readResume, type Resume } from "../src/sim/resume.ts";

/** 정비 상점에서 멈춘 판 하나 */
function resume(): Resume {
  const g = startStage(4242, "sand", "stage01", null, applyMeta(CHARACTERS.sand!, {}), false, true);
  g.player.maxHp = g.player.hp = 1e6;
  for (let t = 0; t < 60 * 400 && (g.phase === "play" || g.phase === "wrapup"); t++) step(g, botInput(g));
  settleChests(g);
  const shop = openShop(g);
  return { v: 1, run: { character: "sand", stageIndex: 0, seed: 4242 }, profile: {}, carry: carryOf(g), rng: g.rng.state(), shop, sold: shop.items.map(() => null), dare: null };
}

function full(): SaveData {
  let save = newSave();
  const chars = Object.keys(CHARACTERS);
  for (const c of chars) save = recordRun(save, { character: c, reached: CAMPAIGN.length, won: true, coins: 500, hard: true, endless: false });
  return {
    ...save,
    unlocked: chars,
    achieved: ACHIEVEMENTS.map((a) => a.id),
    quests: Object.fromEntries(chars.map((c) => [c, QUESTS.chars[c]!.quests.map((q) => q.n)])),
    meta: Object.fromEntries(chars.map((c) => [c, Object.fromEntries(nodesFor(c).map((n) => [n.id, n.maxLevel]))])),
    lang: "en",
    guides: [...chars, "@chest", "@shop"],
    skins: ["olly", "sand"],
    decor: { owned: ["flags"], off: [] },
    resume: resume(),
  };
}

it("내보낸 글을 새 프로필에서 읽으면 빠지는 것이 없다", () => {
  const save = full();
  expect(save.unlocked.length).toBe(20);
  expect(save.achieved.length).toBe(52);
  const back = parseSave(serializeSave(save));
  if (!back.ok) throw new Error(back.error);
  // 열린 캐릭터는 순서만 정돈된다. 나머지는 글자 그대로
  const sorted = (v: SaveData) => ({ ...v, unlocked: [...v.unlocked].sort() });
  expect(sorted(back.save)).toEqual(sorted(JSON.parse(serializeSave(save)) as SaveData));
  // 한 번 더 내보내도 같은 글 (옮길 때마다 달라지지 않는다)
  const second = parseSave(serializeSave(back.save));
  expect(second.ok && serializeSave(second.save)).toBe(serializeSave(back.save));
  const again = readResume(back.save.resume);
  expect(again?.run.character).toBe("sand");
  expect(again?.carry.weapons.map((w) => w.id)).toContain("hour_glass");
}, 60_000);
