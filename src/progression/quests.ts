import questsJson from "../../data/quests.json" with { type: "json" };
import type { Game } from "../core/types.ts";
import type { RunResult, SaveData } from "./save.ts";

export type QuestStat = "weaponHits" | "weaponFires" | "poppedEnemies" | "cushionPops" | "threeCushions" | "maxChain" | "bombPops" | "bigPops" | "longChains" | "cherries" | "cleanStages";
export interface Quest {
  stat: QuestStat;
  n: number;
  /** total: 그 캐릭터의 판마다 더한다, best: 한 판 최고 */
  mode: "total" | "best";
  text: string;
}
export const QUESTS = questsJson as unknown as { rewards: number[]; chars: Record<string, { color: string; quests: Quest[] }> };

/** 이 스테이지에서 시작 무기가 맞힌 수와 움직인 횟수 */
export function startWeaponUse(g: Game, startId: string): { weaponHits: number; weaponFires: number } {
  const w = g.weapons.find((x) => x.def.id === startId);
<<<<<<< HEAD
  // 짝 과제 글이 말하는 일만 센다 (막기·잇기·붙잡기·물들이기)
  return { weaponHits: (w?.hits ?? 0) - (w?.extraHits ?? 0), weaponFires: w?.fires ?? 0 };
=======
  // 두근 밀어내기는 막은 것이 아니다
  return { weaponHits: (w?.hits ?? 0) - (w?.beatHits ?? 0), weaponFires: w?.fires ?? 0 };
>>>>>>> 50de839bfa9b657481b8315edcf85e59c2d60ddd
}

export interface QuestState extends Quest {
  value: number;
  done: boolean;
}
export function questsOf(save: SaveData, char: string): QuestState[] {
  const saved = save.quests?.[char] ?? [];
  return (QUESTS.chars[char]?.quests ?? []).map((q, i) => {
    const value = Math.min(q.n, saved[i] ?? 0);
    return { ...q, value, done: value >= q.n };
  });
}
export const questsDone = (save: SaveData, char: string): number => questsOf(save, char).filter((q) => q.done).length;

/** 꾸미기: 하나 깨면 이름표 색, 둘이면 발자국, 셋이면 빛무리 (장식뿐) */
export function perksOf(save: SaveData, char: string): { name: string | null; steps: string | null; glow: string | null } {
  const n = questsDone(save, char);
  const color = QUESTS.chars[char]?.color ?? "#ffffff";
  return { name: n >= 1 ? color : null, steps: n >= 2 ? color : null, glow: n >= 3 ? color : null };
}

/** 한 판의 기록을 그 캐릭터의 짝 과제에 더한다. 새로 깬 과제만큼 코인을 준다. 기록이 없는 결과(0)는 아무것도 안 바꾼다 */
export function applyQuests(save: SaveData, r: RunResult): SaveData {
  const list = QUESTS.chars[r.character]?.quests;
  if (!list) return save;
  const before = questsOf(save, r.character);
  const next = list.map((q, i) => {
    const got = Math.max(0, r[q.stat] ?? 0);
    const prev = before[i]!.value;
    return Math.min(q.n, q.mode === "total" ? prev + got : Math.max(prev, got));
  });
  if (next.every((v, i) => v === before[i]!.value)) return save;
  const fresh = next.filter((v, i) => v >= list[i]!.n && !before[i]!.done).length;
  const doneBefore = before.filter((q) => q.done).length;
  const coins = QUESTS.rewards.slice(doneBefore, doneBefore + fresh).reduce((a, b) => a + b, 0);
  return { ...save, coins: save.coins + coins, quests: { ...save.quests, [r.character]: next } };
}
