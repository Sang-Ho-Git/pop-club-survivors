/**
 * 도감: 세이브에 남는 "본 것" 기록과 수집률. 목록은 모두 데이터에서 읽어, 캐릭터·무기·적·업적이 늘면 저절로 늘어난다.
 * 옛 세이브에는 dex가 없다. 남아 있는 기록(깬 스테이지, 해 본 캐릭터, 진화한 무기)으로 알 수 있는 것은 본 것으로 친다.
 */
import { CAMPAIGN, CHARACTERS, ENEMIES, STAGES, WEAPONS } from "../data/index.ts";
import { ACHIEVEMENTS, earned, prankBest, prankCrew, questTotal, THRESHOLD, winChars } from "./achievements.ts";
import { PRANK_IDS } from "./pranks.ts";
import { ENDLESS } from "./endless.ts";
import { DECOR } from "./decor.ts";
import { FULL_STARS, SHINE_STARS, starCount } from "./mastery.ts";
import { treeProgress } from "./save.ts";
import type { SaveData } from "./save.ts";
import { conditionProgress, UNLOCKS } from "./unlocks.ts";

export interface Dex {
  /** 들어 본 적 있는 무기 id */
  used: string[];
  /** Lv7(또는 진화)까지 키운 갈래 "무기:A" */
  branches: string[];
  /** 만난 적 */
  seen: string[];
  /** 적 종류별로 쓰러뜨린 수 */
  defeated: Record<string, number>;
  playSeconds: number;
  /** 지나온 소동 */
  commotions?: string[];
  /** 도감을 마지막으로 열었을 때 모은 칸 수 (제목의 "새 항목" 표시) */
  viewed?: number;
}

export function emptyDex(): Dex {
  return { used: [], branches: [], seen: [], defeated: {}, playSeconds: 0 };
}

const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])].sort();

export function mergeDex(a: Dex, b: Partial<Dex>): Dex {
  const defeated = { ...a.defeated };
  for (const [k, n] of Object.entries(b.defeated ?? {})) defeated[k] = (defeated[k] ?? 0) + Math.max(0, n);
  return {
    ...a,
    used: union(a.used, b.used ?? []),
    branches: union(a.branches, b.branches ?? []),
    seen: union(union(a.seen, b.seen ?? []), Object.keys(b.defeated ?? {})),
    defeated,
    ...(a.commotions || b.commotions ? { commotions: union(a.commotions ?? [], b.commotions ?? []) } : {}),
    playSeconds: a.playSeconds + Math.max(0, b.playSeconds ?? 0),
  };
}

/** 세이브에서 읽은 값 (모르는 필드는 그대로 둔다) */
export function readDex(v: unknown): Dex {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const list = (x: unknown): string[] => (Array.isArray(x) ? union(x.filter((s): s is string => typeof s === "string"), []) : []);
  const num = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const defeated: Record<string, number> = {};
  if (r.defeated && typeof r.defeated === "object") for (const [k, n] of Object.entries(r.defeated)) if (num(n) > 0) defeated[k] = num(n);
  return { ...r, ...(r.commotions !== undefined ? { commotions: list(r.commotions) } : {}), used: list(r.used), branches: list(r.branches), seen: list(r.seen), defeated, playSeconds: num(r.playSeconds) };
}

/** 한 스테이지에 나오는 적 종류 (데이터의 어느 자리에 적혀 있든 찾는다. 말랑은 늘, 잿빛은 비율이 있으면) */
export function stageKinds(stageId: string): string[] {
  const st = STAGES[stageId];
  if (!st) return [];
  const found = new Set<string>(["jelly"]);
  if (st.grayRatio > 0) found.add("gray");
  if (st.drum) found.add("drum");
  const walk = (v: unknown): void => {
    if (typeof v === "string") {
      if (ENEMIES[v]) found.add(v);
    } else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if (ENEMIES[k]) found.add(k);
        walk(x);
      }
    }
  };
  walk(st);
  // 아기 방울은 쌍둥이가 터져야 나온다
  if (found.has("twin")) found.add("baby");
  return [...found];
}

/** 캠페인이나 끝없는 밤에 나오는 적 (수집률은 이것만 센다) */
export function obtainableEnemies(): string[] {
  const all = new Set([...CAMPAIGN.flatMap(stageKinds), ...ENDLESS.kinds, ...(ENDLESS.kinds.includes("twin") ? ["baby"] : [])]);
  return Object.keys(ENEMIES).filter((id) => all.has(id));
}

/** 어느 캐릭터든 가질 수 있는 무기 */
export function obtainableWeapons(): string[] {
  const pool = new Set(Object.values(CHARACTERS).flatMap((c) => [c.startWeapon, ...(c.weaponPool ?? [])]));
  return Object.keys(WEAPONS).filter((id) => pool.has(id));
}

export const canEvolve = (weapon: string): boolean => !!WEAPONS[weapon]?.levels.some((l) => l.lv === "evo");
export const branchesOf = (weapon: string): string[] => [...new Set((WEAPONS[weapon]?.levels ?? []).flatMap((l) => (l.branch ? [l.branch] : [])))].sort();

/** 옛 기록까지 합쳐서 본 것 */
export function knownDex(save: SaveData): Dex {
  const played = Object.entries(save.characters).filter(([, c]) => c.runs > 0);
  return mergeDex(save.dex, {
    used: [...played.flatMap(([id]) => (CHARACTERS[id] ? [CHARACTERS[id]!.startWeapon] : [])), ...save.feats.evolved],
    seen: CAMPAIGN.slice(0, save.bestStage).flatMap(stageKinds),
  });
}

/** 업적 진행 [지금, 목표]. 진행을 알 수 없는 것은 달성 여부만 */
export function achievementProgress(save: SaveData, id: string): [number, number] {
  const done = save.achieved.includes(id) || earned(save).includes(id);
  const at = (v: number, n: number): [number, number] => [done ? n : Math.min(n, v), n];
  const chars = Object.keys(CHARACTERS);
  if (id.startsWith("UNLOCK_")) {
    const rule = UNLOCKS.characters[id.slice(7).toLowerCase()];
    return at(Math.floor(100 * Math.max(0, ...(rule?.any ?? []).map((c) => conditionProgress(save, c)))), 100);
  }
  // 목표는 판정(achievements.ts의 THRESHOLD)과 같은 상수에서 읽는다: id에 든 수는 옛 기준이라 다를 수 있다 (CHAIN_12는 10에서 달성)
  if (id === "CHAIN_6") return at(save.bests.maxChain, THRESHOLD.chainEasy);
  if (id === "CHAIN_12") return at(save.bests.maxChain, THRESHOLD.chainHard);
  if (id === "LEVEL_40") return at(save.feats.level, THRESHOLD.level);
  if (id === "POP_50000") return at(save.totals.poppedEnemies, THRESHOLD.popped);
  if (id === "ELITE_100") return at(save.feats.elites, THRESHOLD.elites);
  if (id === "MISSION_3") return at(save.feats.missions, THRESHOLD.missions);
  if (id === "META_FULL") return at(Math.floor(100 * Math.max(0, ...chars.map((c) => treeProgress(save, c)))), 100);
  if (id === "DAILY_7") return at(save.daily.days, 7);
  if (id === "WEEKLY_GOLD_4") return at(save.weekly.stamps[2], THRESHOLD.goldWeeks);
  if (id === "WEEKLY_STAMPS_10") return at(save.weekly.stamps.reduce((a, n) => a + n, 0), THRESHOLD.stamps);
  if (id === "DECOR_ALL") return at(DECOR.filter((d) => save.decor.owned.includes(d.id)).length, DECOR.length);
  if (id === "ENDLESS_20") return at(save.endlessBest, THRESHOLD.endlessFirst);
  if (id === "ENDLESS_25") return at(save.endlessBest, THRESHOLD.endlessSecond);
  if (id === "ENDLESS_30") return at(save.endlessBest, 30);
  if (id === "PRANK_3") return at(prankBest(save), THRESHOLD.pranks);
  if (id === "WIN_10") return at(winChars(save), THRESHOLD.winChars);
  if (id === "QUESTS_10") return at(questTotal(save), THRESHOLD.quests);
  if (id === "QUESTS_30") return at(questTotal(save), THRESHOLD.questsMany);
  if (id === "PRANK_CREW") return at(prankCrew(save, 2), THRESHOLD.prankCrew);
  if (id === "PRANK_ALL") return at(prankBest(save), PRANK_IDS.length);
  if (id === "ALL_EVOLVE") return at(Object.keys(WEAPONS).filter((w) => save.feats.evolved.includes(w)).length, Object.keys(WEAPONS).length);
  if (id === "ALL_WIN") return at(chars.filter((c) => (save.characters[c]?.wins ?? 0) > 0).length, chars.length);
  if (id === "ALL_HARD_WIN") return at(chars.filter((c) => save.feats.hardWinners.includes(c)).length, chars.length);
  if (id === "STAR_FIVE") return at(Math.max(0, ...chars.map((c) => starCount(save, c))), FULL_STARS);
  if (id === "STAR_ALL") return at(chars.filter((c) => starCount(save, c) >= SHINE_STARS).length, chars.length);
  return at(0, 1);
}

export interface Tally {
  have: number;
  total: number;
}

/** 수집 현황 (항목별). 새 항목을 더해도 percent에 저절로 들어간다 */
export function collection(save: SaveData): Record<"characters" | "weapons" | "enemies" | "achievements" | "decor" | "stamps", Tally> {
  const d = knownDex(save);
  const tally = (flags: boolean[]): Tally => ({ have: flags.filter(Boolean).length, total: flags.length });
  const chars = Object.keys(CHARACTERS);
  const weapons = obtainableWeapons();
  const got = new Set([...save.achieved, ...earned(save)]);
  return {
    // 열기, 완주, 하드 완주
    characters: tally(chars.flatMap((c) => [save.unlocked.includes(c), (save.characters[c]?.wins ?? 0) > 0, save.feats.hardWinners.includes(c)])),
    // 써 보기, 진화, 갈래 완성
    weapons: tally(weapons.flatMap((w) => [d.used.includes(w), ...(canEvolve(w) ? [save.feats.evolved.includes(w)] : []), ...branchesOf(w).map((b) => d.branches.includes(`${w}:${b}`))])),
    enemies: tally(obtainableEnemies().map((e) => d.seen.includes(e))),
    achievements: tally(ACHIEVEMENTS.map((a) => got.has(a.id))),
    decor: tally(DECOR.map((x) => save.decor.owned.includes(x.id))),
    // 주간 도전 도장: 종류마다 한 번
    stamps: tally(save.weekly.stamps.map((n) => n > 0)),
  };
}

/** 전체 수집률. 다 모아야 100 */
export function percent(save: SaveData): number {
  const t = Object.values(collection(save));
  const have = t.reduce((a, x) => a + x.have, 0);
  const total = t.reduce((a, x) => a + x.total, 0);
  return total > 0 ? Math.floor((100 * have) / total) : 0;
}

const haveCount = (save: SaveData): number => Object.values(collection(save)).reduce((a, x) => a + x.have, 0);

/** 도감을 연 뒤로 새로 모은 것이 있는가. 판을 한 번도 안 한 세이브는 아니다 */
export function dexHasNews(save: SaveData): boolean {
  return save.runs > 0 && haveCount(save) > (save.dex.viewed ?? 0);
}

/** 도감을 열어 봤다 */
export function markDexViewed(save: SaveData): SaveData {
  return { ...save, dex: { ...save.dex, viewed: haveCount(save) } };
}
