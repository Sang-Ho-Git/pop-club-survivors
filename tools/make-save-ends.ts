/**
 * 화면 점검용 세이브 둘을 만든다: 할 것을 다 한 세이브(done.json)와 열 판쯤 한 세이브(mid.json).
 *   npx tsx tools/make-save-ends.ts
 * 데이터(캐릭터·무기·업적·과제)가 늘면 다시 돌린다. 기록은 화면을 보려고 채운 값이지 실제로 한 판이 아니다.
 */
import { writeFileSync } from "node:fs";
import { COMMOTION_IDS } from "../src/combat/commotion.ts";
import { CHARACTERS, ENEMIES, WEAPONS } from "../src/data/index.ts";
import { ACHIEVEMENTS, earned } from "../src/progression/achievements.ts";
import { DECOR } from "../src/progression/decor.ts";
import { percent } from "../src/progression/dex.ts";
import { FULL_STARS, MASTERY, starCount } from "../src/progression/mastery.ts";
import { nodesFor } from "../src/progression/meta.ts";
import { PRANK_IDS } from "../src/progression/pranks.ts";
import { QUESTS, questsDone } from "../src/progression/quests.ts";
import { recordRun, spendOnMeta, newSave, parseSave, serializeSave, type SaveData } from "../src/progression/save.ts";
import { suggestNode } from "../src/progression/meta.ts";
import { RUN_STAT_KEYS } from "../src/progression/unlocks.ts";

const chars = Object.keys(CHARACTERS);
const weapons = Object.keys(WEAPONS);
const branches = weapons.flatMap((id) => [`${id}:A`, `${id}:B`]);
const all = (n: number): Record<(typeof RUN_STAT_KEYS)[number], number> => Object.fromEntries(RUN_STAT_KEYS.map((k) => [k, n])) as never;

const build = ["shockwave", "kick", "lasso", "paint_gun", "whirlwind", "reflect_wall"].map((id) => `${id}:evo:A`);
const done: SaveData = {
  ...newSave(),
  coins: 98765,
  runs: 1284,
  wins: 640,
  bestStage: 15,
  hardWins: 212,
  hardBest: 15,
  endlessBest: 104,
  meta: Object.fromEntries(chars.map((c) => [c, Object.fromEntries(nodesFor(c).map((n) => [n.id, n.maxLevel]))])),
  characters: Object.fromEntries(chars.map((c, i) => [c, { runs: 64 + i, wins: 32, bestStage: 15, endlessBest: 104 - i, endlessBuild: build, prankBest: PRANK_IDS.length, bests: { ...all(9999), maxChain: 48, [MASTERY.own[c]!.stat]: Math.max(9999, MASTERY.own[c]!.n) } }])),
  unlocked: chars,
  totals: { ...all(1234567), maxChain: 48, reached: 18240 },
  bests: { ...all(9999), maxChain: 48 },
  feats: { elites: 12345, level: 88, missions: 5, noHit: 1, boss: 1, evolved: weapons, evolutions: 4321, evoBranches: branches, prankKinds: [...PRANK_IDS], hardWinners: chars, pactWins: 40 },
  achieved: ACHIEVEMENTS.map((a) => a.id),
  dex: { used: weapons, branches, seen: Object.keys(ENEMIES), defeated: Object.fromEntries(Object.keys(ENEMIES).map((id) => [id, 123456])), playSeconds: 1234567, commotions: [...COMMOTION_IDS], viewed: 9999 },
  quests: Object.fromEntries(chars.map((c) => [c, QUESTS.chars[c]!.quests.map((q) => q.n)])),
  weekly: { history: [], stamps: [30, 26, 21] },
  daily: { history: [], days: 88, bonusDate: "" },
  decor: { owned: DECOR.map((d) => d.id), off: [] },
};
/** 게임이 읽을 때처럼 한 번 거른다 */
const clean = (s: SaveData): SaveData => {
  const r = parseSave(serializeSave(s));
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const full = clean(done);
const left = {
  업적: ACHIEVEMENTS.length - earned(full).length,
  별: chars.filter((c) => starCount(full, c) < FULL_STARS).length,
  과제: chars.filter((c) => questsDone(full, c) < 3).length,
  도감: 100 - percent(full),
};
if (Object.values(left).some((n) => n > 0)) throw new Error(`다 채우지 못했다: ${JSON.stringify(left)}`);
writeFileSync(new URL("./saves/done.json", import.meta.url), serializeSave(full));

// 열 판: 몽글로 넷, 뽀글로 셋, 통통으로 셋. 번 코인은 추천 강화에 쓴다
let mid = newSave();
const runs: [string, number][] = [["olly", 2], ["olly", 4], ["olly", 5], ["shepherd", 5], ["shepherd", 7], ["olly", 9], ["cue", 6], ["cue", 10], ["shepherd", 11], ["cue", 13]];
for (const [character, reached] of runs) {
  const r = reached;
  mid = recordRun(mid, {
    character, reached: r, won: false, coins: 40 + r * 22, firstGift: true,
    poppedEnemies: r * 190, cushionPops: r * 12, threeCushions: r, maxChain: Math.min(11, 3 + r), bombPops: r * 5, bigPops: r * 22, longChains: r, cherries: r * 7, cleanStages: r > 6 ? 1 : 0, commotions: r > 2 ? 2 : 0,
    weaponHits: r * 260, weaponFires: r * 60, elites: r * 3, level: 6 + r * 2, missions: r > 6 ? 1 : 0, noHit: r > 6, boss: r >= 5, evolved: r > 9 ? ["shockwave"] : [], evoBranches: r > 9 ? ["shockwave:A"] : [],
    dex: { used: ["shockwave", "kick", "magnet_totem", CHARACTERS[character]!.startWeapon], branches: r > 9 ? ["shockwave:A"] : [], seen: ["jelly", "gray", "spiky", "runner"], defeated: { jelly: r * 150, gray: r * 20, spiky: r * 12, runner: r * 8 }, playSeconds: r * 110 },
  });
  for (let n = suggestNode(mid.meta, character, mid.coins); n?.buy; n = suggestNode(mid.meta, character, mid.coins)) mid = spendOnMeta(mid, character, n.id);
}
mid = clean({ ...mid, achieved: earned(mid) });
writeFileSync(new URL("./saves/mid.json", import.meta.url), serializeSave(mid));
console.log(`done.json: 업적 ${full.achieved.length}, 도감 ${percent(full)}%. mid.json: ${mid.runs}판, 열린 친구 ${mid.unlocked.join("·")}, 코인 ${mid.coins}`);
