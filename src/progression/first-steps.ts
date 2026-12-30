/**
 * 첫걸음: 처음 하는 사람의 앞 판들이 비지 않게 하는 작은 목표. 서툰 사람도 닿는 것으로, 한 판에 하나씩만 채워진다.
 * 보상은 코인뿐이고 판 안 규칙은 바꾸지 않는다. 이미 열 판 넘게 한 옛 세이브에는 나오지 않는다.
 */
import type { RunResult, SaveData } from "./save.ts";

export interface FirstStep {
  id: string;
  text: string;
  coins: number;
  /** before: 판을 적기 전, after: 적은 뒤 */
  met: (before: SaveData, after: SaveData, r: RunResult) => boolean;
}

export const FIRST_STEPS: readonly FirstStep[] = [
  { id: "pop", text: "방울 100개 터뜨리기", coins: 20, met: (_b, _a, r) => (r.poppedEnemies ?? 0) >= 100 },
  { id: "chain3", text: "연쇄 ×3 만들기", coins: 20, met: (_b, _a, r) => (r.maxChain ?? 0) >= 3 },
  { id: "cushion", text: "쿠션 팡 1번 (벽에 튕겨 터뜨리기)", coins: 20, met: (_b, _a, r) => (r.cushionPops ?? 0) >= 1 },
  { id: "stage2", text: "한 판에 2스테이지 넘기기", coins: 30, met: (_b, _a, r) => r.reached >= 2 },
  { id: "upgrade", text: "영구 강화 하나 사고 한 판 하기", coins: 30, met: (b) => Object.values(b.meta).some((m) => Object.keys(m).length > 0) },
  { id: "pop300", text: "한 판에 방울 300개 터뜨리기", coins: 30, met: (_b, _a, r) => (r.poppedEnemies ?? 0) >= 300 },
  { id: "total8", text: "스테이지 모두 8개 넘기기", coins: 30, met: (_b, a) => a.totals.reached >= 8 },
  { id: "cushion5", text: "한 판에 쿠션 팡 5번", coins: 30, met: (_b, _a, r) => (r.cushionPops ?? 0) >= 5 },
  { id: "total15", text: "스테이지 모두 15개 넘기기", coins: 40, met: (_b, a) => a.totals.reached >= 15 },
  { id: "pop600", text: "한 판에 방울 600개 터뜨리기", coins: 40, met: (_b, _a, r) => (r.poppedEnemies ?? 0) >= 600 },
  { id: "chain6", text: "연쇄 ×6 만들기", coins: 50, met: (_b, _a, r) => (r.maxChain ?? 0) >= 6 },
  { id: "total22", text: "스테이지 모두 22개 넘기기", coins: 60, met: (_b, a) => a.totals.reached >= 22 },
];

/** 첫걸음이 없던 옛 세이브가 이만큼 했으면 띄우지 않는다 */
const OLD_HAND = 12;

/** 아직 남은 첫걸음 (앞에서부터) */
export function stepsLeft(save: SaveData): FirstStep[] {
  if (save.firstSteps === undefined && save.runs >= OLD_HAND) return [];
  return FIRST_STEPS.filter((s) => !save.firstSteps?.includes(s.id));
}

/** 이번 판에 채운 첫걸음 하나를 적고 코인을 준다 */
export function applyFirstStep(before: SaveData, after: SaveData, r: RunResult): SaveData {
  const step = stepsLeft(before).find((s) => s.met(before, after, r));
  if (!step) return after;
  return { ...after, coins: after.coins + step.coins, firstSteps: [...(before.firstSteps ?? []), step.id] };
}
