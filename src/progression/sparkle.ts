/**
 * 팡 반짝이: 캐릭터마다 코인으로 사는 보이는 것뿐인 꾸미기. 방울이 터질 때 고른 모양이 함께 흩날린다.
 * 판 안의 규칙은 바꾸지 않는다. 값의 합은 캐릭터당 900코인. 메뉴 꾸미기(decor.ts)와 같은 때에 열린다:
 * 영구 강화를 덜 찍은 초반에 여기에 코인을 써서 강해지는 것이 늦어지지 않게.
 * 모양은 색으로 구별하지 않는다 (별·하트·꽃). 색약 보조를 켜면 모두 흰색으로 그린다.
 */
import { decorOpen } from "./decor.ts";
import type { SaveData } from "./save.ts";

export const SPARKLES = [
  { id: "star", name: "별 반짝이", shape: "fizzy", color: "#ffe14d", price: 200 },
  { id: "heart", name: "하트 반짝이", shape: "thump", color: "#ff9ecb", price: 300 },
  { id: "flower", name: "꽃 반짝이", shape: "sprout", color: "#fff8e7", price: 400 },
] as const;

export type SparkleId = (typeof SPARKLES)[number]["id"];

export interface SparkleSave {
  owned: string[];
  /** 지금 켠 것 (없으면 끔) */
  on?: string;
}

const ids = (): string[] => SPARKLES.map((s) => s.id as string);

/** 세이브에서 읽기: 모르는 것은 버린다. 칸이 없던 세이브는 빈 것 */
export function readSparkles(v: unknown): Record<string, SparkleSave> {
  const out: Record<string, SparkleSave> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [char, raw] of Object.entries(v as Record<string, unknown>)) {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const owned = ids().filter((id) => Array.isArray(r.owned) && r.owned.includes(id));
    if (owned.length === 0) continue;
    out[char] = { owned, ...(typeof r.on === "string" && owned.includes(r.on) ? { on: r.on } : {}) };
  }
  return out;
}

const of = (save: SaveData, char: string): SparkleSave => save.sparkles?.[char] ?? { owned: [] };

/** 이 캐릭터가 지금 켠 반짝이 */
export const sparkleOf = (save: SaveData, char: string): (typeof SPARKLES)[number] | null => SPARKLES.find((s) => s.id === of(save, char).on) ?? null;

/** 사면 바로 켠다. 아직 안 열렸거나, 이미 있거나, 코인이 모자라면 그대로 */
export function buySparkle(save: SaveData, char: string, id: string): SaveData {
  const s = SPARKLES.find((x) => x.id === id);
  const mine = of(save, char);
  if (!s || !decorOpen(save) || mine.owned.includes(id) || save.coins < s.price) return save;
  return { ...save, coins: save.coins - s.price, sparkles: { ...save.sparkles, [char]: { owned: [...mine.owned, id], on: id } } };
}

/** 가진 것을 켜고 끈다 (한 번에 하나) */
export function toggleSparkle(save: SaveData, char: string, id: string): SaveData {
  const mine = of(save, char);
  if (!mine.owned.includes(id)) return save;
  const next: SparkleSave = mine.on === id ? { owned: mine.owned } : { owned: mine.owned, on: id };
  return { ...save, sparkles: { ...save.sparkles, [char]: next } };
}
