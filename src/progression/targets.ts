import { CHARACTERS, WEAPONS } from "../data/index.ts";
import { ACHIEVEMENTS, THRESHOLD } from "./achievements.ts";
import { SHINE_STARS, starCount, starsOf } from "./mastery.ts";
import { questsOf } from "./quests.ts";
import type { SaveData } from "./save.ts";
import { statValue, UNLOCKS, type UnlockCondition } from "./unlocks.ts";

/**
 * 결과 화면의 '다음에 노릴 것': 이미 있는 긴 목표 가운데 거의 다 온 것을 종류마다 하나씩, 많아야 셋.
 * 이번 판에 나아간 것(delta > 0)을 먼저, 그다음은 많이 채운 것. 값과 해금 조건은 바꾸지 않고 보여 주기만 한다.
 */
export interface Target {
  kind: "quest" | "unlock" | "star" | "award";
  /** 캐릭터 (unlock은 열릴 캐릭터, quest·star는 판을 한 캐릭터) */
  char: string;
  /** quest·star·award의 할 일 글 */
  text?: string;
  cond?: UnlockCondition;
  value: number;
  goal: number;
  /** 이번 판에 나아간 양 */
  delta: number;
}

const chars = (): string[] => Object.keys(CHARACTERS);
const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);

/** 수를 세는 업적 (해금 업적은 '새 친구' 줄과 겹쳐 뺀다) */
const AWARDS: Record<string, [(s: SaveData) => number, number]> = {
  CHAIN_6: [(s) => s.bests.maxChain, THRESHOLD.chainEasy],
  CHAIN_12: [(s) => s.bests.maxChain, THRESHOLD.chainHard],
  LEVEL_40: [(s) => s.feats.level, THRESHOLD.level],
  POP_50000: [(s) => s.totals.poppedEnemies, THRESHOLD.popped],
  ELITE_100: [(s) => s.feats.elites, THRESHOLD.elites],
  ALL_EVOLVE: [(s) => s.feats.evolved.length, Object.keys(WEAPONS).length],
  ALL_WIN: [(s) => chars().filter((c) => (s.characters[c]?.wins ?? 0) > 0).length, chars().length],
  ALL_HARD_WIN: [(s) => s.feats.hardWinners.length, chars().length],
  STAR_ALL: [(s) => chars().filter((c) => starCount(s, c) >= SHINE_STARS).length, chars().length],
  ENDLESS_20: [(s) => s.endlessBest, THRESHOLD.endlessFirst],
  ENDLESS_25: [(s) => s.endlessBest, THRESHOLD.endlessSecond],
  DAILY_7: [(s) => s.daily.days, 7],
  WEEKLY_STAMPS_10: [(s) => sum(s.weekly.stamps), THRESHOLD.stamps],
};

type Cand = Omit<Target, "delta"> & { delta?: number };

function pick(list: Target[]): Target | undefined {
  const ratio = (t: Target): number => t.value / t.goal;
  return list.filter((t) => t.value < t.goal).sort((a, b) => Number(b.delta > 0) - Number(a.delta > 0) || ratio(b) - ratio(a))[0];
}

export function nextTargets(before: SaveData, after: SaveData, char: string): Target[] {
  const of = (c: Cand, was: number): Target => ({ ...c, delta: Math.max(0, c.value - was) });
  const oldQuests = questsOf(before, char);
  const quests = questsOf(after, char).map((q, i) => of({ kind: "quest", char, text: q.text, value: q.value, goal: q.n }, oldQuests[i]!.value));

  const locked: Target[] = [];
  for (const [id, rule] of Object.entries(UNLOCKS.characters)) {
    if (!CHARACTERS[id] || after.unlocked.includes(id)) continue;
    for (const cond of rule.any) {
      const at = (s: SaveData): number => Math.min(cond.n, statValue(s, cond.kind, cond.stat, cond.char));
      locked.push(of({ kind: "unlock", char: id, cond, value: at(after), goal: cond.n }, at(before)));
    }
  }

  // 솜씨 별(수를 세는 것)과 업적은 한 자리를 나눠 쓴다
  const oldStars = starsOf(before, char);
  const marks: Target[] = [];
  starsOf(after, char).forEach((s, i) => {
    if (s.done || s.goal === undefined) return;
    marks.push(of({ kind: "star", char, text: s.text, value: s.value ?? 0, goal: s.goal }, oldStars[i]!.value ?? 0));
  });
  for (const a of ACHIEVEMENTS) {
    const p = AWARDS[a.id];
    if (!p || a.met(after)) continue;
    const at = (s: SaveData): number => Math.min(p[1], p[0](s));
    marks.push(of({ kind: "award", char, text: a.desc, value: at(after), goal: p[1] }, at(before)));
  }
  return [pick(quests), pick(locked), pick(marks)].filter((t): t is Target => t !== undefined);
}
