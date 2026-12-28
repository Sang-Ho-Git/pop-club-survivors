/**
 * 판 이어 하기: 스테이지 사이(정비 상점)의 판 상태를 세이브에 적고 다시 만든다.
 *
 * 다음 스테이지는 판 시드·스테이지 번호·carry만으로 만들어지므로(startStage), 저장할 것은
 * 판 기록(run), carry, 상점의 물건과 난수 상태, 걸어 둔 도전 카드면 된다.
 * 난수 상태까지 적으므로 닫았다가 다시 열어 새로고침해도 같은 물건이 나온다.
 * 판 도중에 닫으면 그 스테이지를 처음(정비 화면)부터 다시 한다.
 */
import { RULES } from "../core/rules.ts";
import type { CharacterDef, Game } from "../core/types.ts";
import { CAMPAIGN, CHARACTERS, PASSIVES, WEAPONS } from "../data/index.ts";
import { dailyMeta } from "../progression/daily.ts";
import { readDex } from "../progression/dex.ts";
import { FORK_IDS } from "../progression/fork.ts";
import type { DailyChallenge } from "../progression/daily.ts";
import type { ForkState } from "../progression/fork.ts";
import { applyMeta } from "../progression/meta.ts";
import type { MetaProfile, MetaSpecials } from "../progression/meta.ts";
import type { PrankId } from "../progression/pranks.ts";
import { PRANK_IDS } from "../progression/pranks.ts";
import type { ShopState } from "../progression/shop.ts";
import { startStage } from "./campaign.ts";
import type { Carry } from "./campaign.ts";

export const RESUME_VERSION = 1;

/** 판 기록 가운데 게임을 다시 만드는 데 쓰는 칸. 나머지 칸은 그대로 실어 나른다 */
export interface ResumeRun {
  character: string;
  /** 방금 깬 스테이지 (0부터) */
  stageIndex: number;
  seed: number;
  hard?: boolean;
  endless?: boolean;
  locked?: string[];
  pranks?: PrankId[];
  daily?: DailyChallenge;
  fork?: ForkState;
  /** 방금 깬 스테이지를 돌 때 걸려 있던 길 (상점은 그 게임이다. 상점 앞에서 새로 고른 길은 다음 스테이지부터) */
  stageFork?: ForkState | null;
}

export interface SoldText {
  title: string;
  body: string;
  tag: string;
}

export interface Resume<R extends ResumeRun = ResumeRun> {
  v: number;
  run: R;
  /** 시작할 때의 영구 강화 (닫은 뒤 강화를 더 사도 이 판은 그대로) */
  profile: MetaProfile;
  carry: Carry;
  /** 상점 난수 상태, 물건, 산 물건의 글 (물건과 같은 차례) */
  rng: number[];
  shop: ShopState;
  sold: (SoldText | null)[];
  dare: "tough" | "spicy" | null;
}

export const resumeMeta = (run: ResumeRun, profile: MetaProfile): { character: CharacterDef; specials: MetaSpecials } =>
  run.daily ? dailyMeta(run.daily) : applyMeta(CHARACTERS[run.character]!, profile);

const stageName = (n: number): string => `stage${String(n).padStart(2, "0")}`;

/** 정비 상점에 쓰는 게임을 다시 만든다 (방금 깬 스테이지의 자리에 carry를 얹는다) */
export function resumeGame(r: Resume, manual = true, ballMode = true): Game {
  const { run } = r;
  const id = run.endless ? stageName(run.stageIndex + 1) : CAMPAIGN[run.stageIndex]!;
  const g = startStage(run.seed + run.stageIndex * 7919, run.character, id, r.carry, resumeMeta(run, r.profile), manual, ballMode, {
    lockedWeapons: run.locked,
    hard: run.hard,
    news: false,
    endless: run.endless ? { seed: run.seed } : undefined,
    pranks: run.pranks,
    prankScale: run.daily ? RULES.pranks.dailyPower : 1,
    // 이 값이 없는 저장(이 칸이 생기기 전)은 고른 길로
    fork: run.stageFork === undefined ? run.fork : (run.stageFork ?? undefined),
  });
  g.rng.restore(r.rng);
  return g;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

const count = (v: unknown): number => (isNum(v) && v > 0 ? v : 0);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const readFork = (v: unknown): boolean => isObj(v) && (FORK_IDS as readonly unknown[]).includes(v.id) && isNum(v.until);

/**
 * 판 기록 칸을 지금 모양으로 채운다. 칸이 빠지거나 이상한 저장(칸이 늘기 전의 것)을 이어 하면
 * 다음 정산에서 오류가 나 판을 끝낼 수 없었다.
 */
function repairRun(run: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...run };
  for (const k of ["popped", "bestChain", "cushionPops", "threeCushions", "elites", "missions", "thrown", "lowTime", "weaponHits", "weaponFires"]) out[k] = count(run[k]);
  out.noHit = run.noHit === true;
  out.boss = run.boss === true;
  out.evolved = strings(run.evolved);
  const extras = isObj(run.extras) ? run.extras : {};
  out.extras = { bombPops: count(extras.bombPops), bigPops: count(extras.bigPops), longChains: count(extras.longChains), cherries: count(extras.cherries), cleanStages: count(extras.cleanStages), commotions: count(extras.commotions) };
  out.dex = readDex(run.dex);
  const story = run.story;
  if (!(isObj(story) && isObj(story.hits) && isNum(story.chain) && isNum(story.chainStage) && isNum(story.lowTime))) delete out.story;
  if (!readFork(run.fork)) delete out.fork;
  if (run.stageFork !== null && !readFork(run.stageFork)) delete out.stageFork;
  if (!Array.isArray(run.forked) || !run.forked.every(isNum)) delete out.forked;
  return out;
}

/**
 * 세이브에서 읽은 것을 검사한다. 모양이 다르거나, 캐릭터·무기·패시브·강화가 지금 데이터에 없으면 null
 * (옛 판의 이어 하기를 새 버전이 읽을 때).
 */
export function readResume<R extends ResumeRun = ResumeRun>(v: unknown): Resume<R> | null {
  if (!isObj(v) || v.v !== RESUME_VERSION) return null;
  const { run, carry, shop, profile, rng, sold, dare } = v;
  if (!isObj(run) || !isObj(carry) || !isObj(shop) || !isObj(profile) || !Array.isArray(rng) || !Array.isArray(sold)) return null;
  if (typeof run.character !== "string" || !Object.hasOwn(CHARACTERS, run.character)) return null;
  if (!isNum(run.seed) || !isNum(run.stageIndex) || !Number.isInteger(run.stageIndex) || run.stageIndex < 0) return null;
  // 마지막 스테이지 뒤에는 상점이 없다
  if (!run.endless && run.stageIndex >= CAMPAIGN.length - 1) return null;
  if (run.pranks !== undefined && !(Array.isArray(run.pranks) && run.pranks.every((p) => PRANK_IDS.includes(p as PrankId)))) return null;
  if (rng.length !== 4 || !rng.every(isNum)) return null;
  if (dare !== null && dare !== "tough" && dare !== "spicy") return null;
  if (![carry.level, carry.xp, carry.hp, carry.gold, carry.purchases, carry.revives].every(isNum)) return null;
  if (!Array.isArray(carry.weapons) || !isObj(carry.passives) || !Array.isArray(shop.items) || !isNum(shop.freeRerolls)) return null;
  if (!Object.keys(carry.passives).every((id) => Object.hasOwn(PASSIVES, id))) return null;
  if (!carry.weapons.every((w) => isObj(w) && typeof w.id === "string" && Object.hasOwn(WEAPONS, w.id))) return null;
  for (const it of shop.items) {
    if (!isObj(it) || !isObj(it.card) || !isNum(it.price)) return null;
    const { kind, id } = it.card;
    if (kind === "weaponUp" || kind === "newWeapon") {
      if (typeof id !== "string" || !Object.hasOwn(WEAPONS, id)) return null;
    } else if (kind === "passiveUp" || kind === "newPassive") {
      if (typeof id !== "string" || !Object.hasOwn(PASSIVES, id)) return null;
    } else if (kind !== "heal" && kind !== "vigor") return null;
  }
  const out = { ...v, run: repairRun(run) } as unknown as Resume<R>;
  try {
    resumeGame(out);
  } catch {
    return null;
  }
  return out;
}
