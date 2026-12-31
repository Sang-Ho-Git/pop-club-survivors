/**
 * 마지막 준비: 14스테이지를 깨고 무지개 대왕 앞에서 셋 가운데 하나를 고른다 (15스테이지에만 듣는다).
 *  - lunch(든든한 도시락): 최대 체력이 늘고 가득 찬 채 시작한다
 *  - bombs(색 폭탄 꾸러미): 대왕전 내내 곁에 색 폭탄이 놓인다
 *  - crown(왕관 내기): 대왕이 더 단단해지는 대신, 이기면 코인을 더 받는다
 * 일반·하드 모드에만 있다. 오늘의·주간 도전(누구에게나 같은 판)과 끝없는 밤에는 없다.
 */
import { RULES } from "../core/rules.ts";
import type { Game, MatchColor, StageDef } from "../core/types.ts";

export const PREP_IDS = ["lunch", "bombs", "crown"] as const;
export type PrepId = (typeof PREP_IDS)[number];

/** 방금 깬 스테이지(0부터) 뒤에 마지막 준비가 있는가: 마지막 스테이지 바로 앞 */
export const prepAfter = (stageIndex: number, total: number): boolean => stageIndex === total - 2;
export const prepOpen = (run: { endless?: boolean; daily?: unknown }): boolean => !run.endless && !run.daily;

export function prepStage(st: StageDef, id: PrepId | undefined): StageDef {
  if (id !== "crown") return st;
  return { ...st, bossHpMul: (st.bossHpMul ?? 1) * RULES.lastPrep.crown.bossHpMul };
}

/** 게임에 거는 규칙 (능력치를 다시 계산하기 전에 부른다) */
export function prepGame(g: Game, id: PrepId | undefined): void {
  if (!id) return;
  if (id === "lunch") g.hpMul = (g.hpMul ?? 1) * RULES.lastPrep.lunch.hpMul;
  g.prep = { id, next: RULES.lastPrep.bombs.first };
}

/** 색 폭탄 꾸러미: 정한 때마다 주인공 곁에 색 폭탄 하나 (게임 난수를 쓰지 않는다) */
export function tickPrep(g: Game): void {
  const c = g.prep;
  if (!c || c.id !== "bombs" || g.phase !== "play" || g.time < c.next) return;
  const B = RULES.lastPrep.bombs;
  const n = Math.round((c.next - B.first) / B.every);
  c.next += B.every;
  const colors = g.stage?.colors ?? ["red"];
  const color = colors[n % colors.length]! as MatchColor;
  const a = n * 2.4 - Math.PI / 2;
  const x = Math.min(g.arena.w - 30, Math.max(30, g.player.x + Math.cos(a) * B.dist));
  const y = Math.min(g.arena.h - 30, Math.max(30, g.player.y + Math.sin(a) * B.dist));
  g.stats.bombDrops++;
  g.bombs.push({ x, y, color });
  g.events.push({ type: "bomb-drop", color, x, y });
}
