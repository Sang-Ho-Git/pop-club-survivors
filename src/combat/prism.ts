/**
 * 무지개 카드의 효과 (RULES.cards.prism). 한 번 고르면 판 끝까지 남는다.
 * 방패만 hurtPlayer에서 쓰고, 나머지는 매 틱 tickPrisms가 돌린다. 게임 난수는 쓰지 않는다.
 */
import { RULES } from "../core/rules.ts";
import type { Enemy, Game, MatchColor, PrismId } from "../core/types.ts";
import { shockwave } from "./pops.ts";

export const PRISM_IDS: readonly PrismId[] = ["rain", "shield", "boom"];

/** radius 안의 일반 방울 (가까운 순, 무지개 제외) */
function near(g: Game, radius: number): Enemy[] {
  const p = g.player;
  return g.enemies
    .filter((e) => !e.dead && e.rank === "normal" && e.color !== "rainbow" && Math.hypot(e.x - p.x, e.y - p.y) <= radius)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) || a.id - b.id);
}

/** 둘레에 많은 색부터 (회색 빼고). 없으면 빨강 */
export function commonColors(g: Game, radius: number): MatchColor[] {
  const n = new Map<MatchColor, number>();
  for (const e of near(g, radius)) if (e.color !== "gray") n.set(e.color as MatchColor, (n.get(e.color as MatchColor) ?? 0) + 1);
  const out = [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  return out.length > 0 ? out : ["red"];
}

/** 가까운 방울 count마리를 한 색으로 (색을 주지 않으면 둘레에 가장 많은 색). 물든 수를 돌려준다 */
export function paintNear(g: Game, radius: number, count: number, color?: MatchColor): number {
  const to = color ?? commonColors(g, radius * 2)[0]!;
  const list = near(g, radius).slice(0, count);
  for (const e of list) e.color = to;
  return list.length;
}

export function tickPrisms(g: Game): void {
  const p = g.player;
  const has = p.prisms;
  if (!has || has.length === 0 || g.phase !== "play") return;
  const R = RULES.cards.prism;
  if (has.includes("rain")) {
    g.prismRain ??= g.time + R.rain.every / 2;
    if (g.time >= g.prismRain) {
      g.prismRain = g.time + R.rain.every;
      if (paintNear(g, R.rain.radius, R.rain.count) > 0) g.events.push({ type: "prism", id: "rain", x: p.x, y: p.y, radius: R.rain.radius });
    }
  }
  if (has.includes("boom")) {
    g.prismBoom ??= g.stats.poppedEnemies + R.boom.pops;
    if (g.stats.poppedEnemies >= g.prismBoom) {
      g.prismBoom = g.stats.poppedEnemies + R.boom.pops;
      const x = Math.min(g.arena.w - 30, Math.max(30, p.x + p.faceX * R.boom.dist));
      const y = Math.min(g.arena.h - 30, Math.max(30, p.y + p.faceY * R.boom.dist));
      const color = commonColors(g, 700)[0]!;
      g.stats.bombDrops++;
      g.bombs.push({ x, y, color });
      g.events.push({ type: "bomb-drop", color, x, y });
      g.events.push({ type: "prism", id: "boom", x, y, radius: 40 });
    }
  }
}

/** 방패가 차 있으면 한 대를 대신 맞는다: 피해 없이 무적 시간을 주고 둘레를 밀어낸다 */
export function prismBlock(g: Game): boolean {
  const p = g.player;
  if (!p.prisms?.includes("shield") || g.time < (g.prismShield ?? 0)) return false;
  const R = RULES.cards.prism.shield;
  g.prismShield = g.time + R.every;
  p.iframes = RULES.player.iframes * (g.iframeMul ?? 1);
  shockwave(g, p.x, p.y, R.radius, RULES.whistle.knock, { chainDepth: 0, chainT: 0 });
  g.events.push({ type: "prism", id: "shield", x: p.x, y: p.y, radius: R.radius });
  return true;
}
