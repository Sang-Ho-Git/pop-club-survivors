import { CHARACTERS, WEAPONS } from "../data/index.ts";
import { ACHIEVEMENTS, THRESHOLD } from "./achievements.ts";
import { SHINE_STARS, starCount, starsOf, MASTERY } from "./mastery.ts";
import { questsOf } from "./quests.ts";
import type { SaveData } from "./save.ts";
import { isWeeklyUnlocked, stampsOf } from "./weekly.ts";
import { nextUnlock, statValue, type UnlockCondition } from "./unlocks.ts";

/**
 * 결과 화면의 '다음에 노릴 것': 이미 있는 긴 목표 가운데 가까운 것을 종류마다 하나씩, 많아야 셋.
 * 새 친구는 제목·선택 화면의 '다음 목표'와 같은 것(nextUnlock)을 가리킨다.
 * 나머지는 앞으로 걸릴 판 수가 가장 적어 보이는 것을 고른다. 값과 해금 조건은 바꾸지 않고 보여 주기만 한다.
 */
export interface Target {
  /** record: 끝없는 밤 기록, weekly: 이번 주 도장 (셋이 안 찰 때만) */
  kind: "quest" | "unlock" | "star" | "award" | "record" | "weekly";
  /** 캐릭터 (unlock은 열릴 캐릭터, quest·star는 판을 한 캐릭터) */
  char: string;
  /** quest·star·award의 할 일 글 */
  text?: string;
  cond?: UnlockCondition;
  /** 지금까지 쌓은 값(누적) 또는 최고 기록 */
  value: number;
  goal: number;
  /** 한 판 안 최고 기록으로 세는 목표 (누적이 아니다) */
  best: boolean;
  /** 최고 기록형: 이번 판의 값 (알 수 있을 때만) */
  run?: number;
  /** 이번 판에 나아간 양. 최고 기록형은 기록을 넘긴 만큼 */
  delta: number;
  /** 판당 평균 진전으로 어림한 남은 판 수 (누적형만) */
  eta?: number;
  /** quest: 그 캐릭터가 이미 끝낸 과제 수 */
  done?: number;
}

/** 이번 판의 값 (최고 기록형 줄에 보인다) */
export type RunValues = Partial<Record<string, number>>;

const chars = (): string[] => Object.keys(CHARACTERS);
const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
/** 판 수를 어림할 수 없는 목표는 남은 비율에 이 판 수를 곱해 견준다 */
const UNKNOWN_RUNS = 10;

interface Award {
  at: (s: SaveData) => number;
  goal: number;
  best?: string;
}
/** 수를 세는 업적 (해금 업적은 '새 친구' 줄과 겹쳐 뺀다) */
const AWARDS: Record<string, Award> = {
  CHAIN_6: { at: (s) => s.bests.maxChain, goal: THRESHOLD.chainEasy, best: "maxChain" },
  CHAIN_12: { at: (s) => s.bests.maxChain, goal: THRESHOLD.chainHard, best: "maxChain" },
  // 레벨 1로 시작하니 1까지는 기록이 아니다
  LEVEL_40: { at: (s) => Math.max(1, s.feats.level), goal: THRESHOLD.level, best: "level" },
  POP_50000: { at: (s) => s.totals.poppedEnemies, goal: THRESHOLD.popped },
  ELITE_100: { at: (s) => s.feats.elites, goal: THRESHOLD.elites },
  ALL_EVOLVE: { at: (s) => s.feats.evolved.length, goal: Object.keys(WEAPONS).length },
  ALL_WIN: { at: (s) => chars().filter((c) => (s.characters[c]?.wins ?? 0) > 0).length, goal: chars().length },
  ALL_HARD_WIN: { at: (s) => s.feats.hardWinners.length, goal: chars().length },
  STAR_ALL: { at: (s) => chars().filter((c) => starCount(s, c) >= SHINE_STARS).length, goal: chars().length },
  ENDLESS_20: { at: (s) => s.endlessBest, goal: THRESHOLD.endlessFirst, best: "endless" },
  ENDLESS_25: { at: (s) => s.endlessBest, goal: THRESHOLD.endlessSecond, best: "endless" },
  DAILY_7: { at: (s) => s.daily.days, goal: 7 },
  WEEKLY_STAMPS_10: { at: (s) => sum(s.weekly.stamps), goal: THRESHOLD.stamps },
};

interface Spec {
  kind: Target["kind"];
  char: string;
  text?: string;
  cond?: UnlockCondition;
  value: number;
  was: number;
  goal: number;
  /** 최고 기록형이면 이번 판 값의 이름 */
  best?: string;
  /** 누적형: 이 값이 몇 판에 걸쳐 쌓였는지 (판당 평균을 낸다) */
  runs?: number;
  done?: number;
}

function make(s: Spec, run: RunValues): Target {
  const value = Math.min(s.goal, s.value);
  const best = s.best !== undefined;
  const avg = !best && s.runs ? value / s.runs : 0;
  const now = best ? run[s.best!] : undefined;
  return {
    kind: s.kind,
    char: s.char,
    ...(s.text !== undefined ? { text: s.text } : {}),
    ...(s.cond ? { cond: s.cond } : {}),
    value,
    goal: s.goal,
    best,
    ...(now !== undefined ? { run: now } : {}),
    delta: Math.max(0, value - Math.min(s.goal, s.was)),
    ...(avg > 0 ? { eta: Math.max(1, Math.ceil((s.goal - value) / avg)) } : {}),
    ...(s.done !== undefined ? { done: s.done } : {}),
  };
}

const cost = (t: Target): number => t.eta ?? (1 - t.value / t.goal) * UNKNOWN_RUNS;

function pick(list: Target[]): Target | undefined {
  return list.filter((t) => t.value < t.goal).sort((a, b) => cost(a) - cost(b) || b.delta - a.delta)[0];
}

/** 다 채워 가는 사람에게 빈 자리를 메울 것: 다른 친구의 남은 친구 미션, 끝없는 밤 기록, 이번 주 도장 */
function fillers(before: SaveData, after: SaveData, char: string, run: RunValues, week: string | undefined, hasQuest: boolean): Target[] {
  const out: (Target | undefined)[] = [];
  if (!hasQuest) {
    const others = chars().filter((c) => c !== char).map((c) => {
      const old = questsOf(before, c);
      const now = questsOf(after, c);
      const done = now.filter((q) => q.done).length;
      const runs = after.characters[c]?.runs ?? 0;
      return pick(now.map((q, i) => make({ kind: "quest", char: c, text: q.text, value: q.value, was: old[i]!.value, goal: q.n, done, ...(q.mode === "best" ? { best: q.stat } : { runs }) }, {})));
    });
    out.push(pick(others.filter((t): t is Target => t !== undefined)));
  }
  const best = after.characters[char]?.endlessBest ?? 0;
  // 50(별바다)까지는 열 단위로, 그 뒤는 자기 기록 하나 넘기
  const goal = best >= 50 ? best + 1 : (Math.floor(best / 10) + 1) * 10;
  out.push(make({ kind: "record", char, text: `끝없는 밤에서 ${goal}스테이지를 넘긴다`, value: best, was: before.characters[char]?.endlessBest ?? 0, goal, best: "endless" }, run));
  if (week !== undefined && isWeeklyUnlocked(after)) {
    const stamps = (s: SaveData): number => stampsOf(s.weekly.history.find((x) => x.date === week));
    out.push(pick([make({ kind: "weekly", char, text: "이번 주 도장 셋 받기", value: stamps(after), was: stamps(before), goal: 3, best: "stamps" }, {})]));
  }
  return out.filter((t): t is Target => t !== undefined);
}

/** week: 이번 주 월요일 날짜 (주간 도장 줄에 쓴다) */
export function nextTargets(before: SaveData, after: SaveData, char: string, run: RunValues = {}, week?: string): Target[] {
  const charRuns = after.characters[char]?.runs ?? 0;
  const oldQuests = questsOf(before, char);
  const now = questsOf(after, char);
  const done = now.filter((q) => q.done).length;
  const quests = now.map((q, i) => make({ kind: "quest", char, text: q.text, value: q.value, was: oldQuests[i]!.value, goal: q.n, done, ...(q.mode === "best" ? { best: q.stat } : { runs: charRuns }) }, run));

  const near = nextUnlock(after);
  let unlock: Target | undefined;
  if (near) {
    const { cond, id } = near;
    const best = cond.kind === "best" || cond.stat === "endlessBest";
    const at = (s: SaveData): number => statValue(s, cond.kind, cond.stat, cond.char);
    unlock = make({ kind: "unlock", char: id, cond, value: at(after), was: at(before), goal: cond.n, ...(best ? { best: cond.stat === "endlessBest" ? "endless" : cond.stat } : { runs: after.runs }) }, run);
  }

  // 솜씨 별(수를 세는 것)과 업적은 한 자리를 나눠 쓴다
  const oldStars = starsOf(before, char);
  const marks: Target[] = [];
  starsOf(after, char).forEach((s, i) => {
    if (s.done || s.goal === undefined) return;
    const kind = MASTERY.stars[i]!.kind;
    const best = kind === "endless" ? "endless" : kind === "own" ? MASTERY.own[char]!.stat : undefined;
    marks.push(make({ kind: "star", char, text: s.text, value: s.value ?? 0, was: oldStars[i]!.value ?? 0, goal: s.goal, ...(best ? { best } : { runs: charRuns }) }, run));
  });
  for (const a of ACHIEVEMENTS) {
    const p = AWARDS[a.id];
    if (!p || a.met(after)) continue;
    marks.push(make({ kind: "award", char, text: a.desc, value: p.at(after), was: p.at(before), goal: p.goal, ...(p.best ? { best: p.best } : { runs: after.runs }) }, run));
  }
  const quest = pick(quests);
  const list = [quest, unlock, pick(marks)].filter((t): t is Target => t !== undefined);
  // 완주해 본 사람만: 처음에는 위의 셋으로 넉넉하다
  if (list.length < 3 && after.wins > 0) list.push(...fillers(before, after, char, run, week, quest !== undefined).slice(0, 3 - list.length));
  return list;
}
