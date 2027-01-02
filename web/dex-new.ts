/**
 * 도감에서 지난번에 본 뒤로 새로 모은 칸을 가려낸다.
 * 무엇을 봤는지는 화면 표시일 뿐이라 세이브가 아니라 이 기기의 저장소에 따로 적는다 (없어져도 표시만 안 뜬다).
 */
import { renameOldIdText } from "../src/progression/old-ids.ts";
import { earned } from "../src/progression/achievements.ts";
import { knownDex } from "../src/progression/dex.ts";
import type { SaveData } from "../src/progression/save.ts";

export const DEX_SEEN_KEY = "pop-club-survivors-dex-seen";
export type DexTab = "characters" | "weapons" | "enemies" | "achievements";

/** 모은 것마다 "탭:칸:무엇" */
export function dexKeys(save: SaveData): string[] {
  const d = knownDex(save);
  return [
    ...save.unlocked.flatMap((c) => [`characters:${c}:open`, ...((save.characters[c]?.wins ?? 0) > 0 ? [`characters:${c}:win`] : []), ...(save.feats.hardWinners.includes(c) ? [`characters:${c}:hard`] : [])]),
    ...d.used.map((w) => `weapons:${w}:used`),
    ...save.feats.evolved.map((w) => `weapons:${w}:evo`),
    ...d.branches.map((b) => `weapons:${b}`),
    ...d.seen.map((e) => `enemies:${e}:seen`),
    ...[...new Set([...save.achieved, ...earned(save)])].map((a) => `achievements:${a}:got`),
  ];
}

/** 새 칸의 "탭:칸" 모음. 본 기록이 없으면(처음 켠 옛 세이브) 새것도 없다 */
export function freshCards(save: SaveData, seen: readonly string[] | null): Set<string> {
  if (!seen) return new Set();
  const had = new Set(seen);
  return new Set(dexKeys(save).filter((k) => !had.has(k)).map((k) => k.split(":").slice(0, 2).join(":")));
}

function read(): string[] | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(DEX_SEEN_KEY) ?? "null");
    // 옛 이름의 id로 적힌 기록도 본 것으로 친다
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map(renameOldIdText) : null;
  } catch {
    return null;
  }
}
function write(save: SaveData): void {
  try {
    localStorage.setItem(DEX_SEEN_KEY, JSON.stringify(dexKeys(save)));
  } catch {
    // 못 적으면 다음에 표시가 안 뜰 뿐이다
  }
}

let fresh = new Set<string>();
/** 켤 때 한 번: 본 기록이 없으면 지금 가진 것은 본 것으로 친다 */
export function startDexSeen(save: SaveData): void {
  if (!read()) write(save);
}
/** 도감을 열 때: 새 칸을 가려 두고 지금 것을 모두 본 것으로 적는다 */
export function openDexSeen(save: SaveData): void {
  fresh = freshCards(save, read());
  write(save);
}
/** 세이브를 가져왔을 때: 거기 든 것은 새로 모은 것이 아니다 (안 적으면 가져온 도감 전체에 '새로'가 붙었다) */
export const markDexSeen = (save: SaveData): void => write(save);
export const isFresh = (tab: string, id: string): boolean => fresh.has(`${tab}:${id}`);
export const freshCount = (tab: string): number => [...fresh].filter((k) => k.startsWith(`${tab}:`)).length;
