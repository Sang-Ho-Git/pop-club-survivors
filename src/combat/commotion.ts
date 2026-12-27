/**
 * 소동: 버티기 스테이지(6~9, 11~14) 중간에 한 번 오는 짧은 변주. 값이 아니라 모양을 바꾼다.
 * 2초 전에 알리고, 끝까지 버티면 골드를 준다. 종류와 색은 스테이지 시드로 정한다(게임 난수는 쓰지 않는다).
 */
import { DT, RULES } from "../core/rules.ts";
import { Rng } from "../core/rng.ts";
import type { Game, MatchColor, StageDef } from "../core/types.ts";
import { spawnColors, spawnEnemy, spawnInterval } from "./spawner.ts";

export const COMMOTION_IDS = ["mono", "rainbow", "march", "cherry", "dark", "ring"] as const;
export type CommotionId = (typeof COMMOTION_IDS)[number];

export interface Commotion {
  id: CommotionId;
  /** 시작하는 시각 (스테이지 시간). 그 전 warn초 동안 알린다 */
  at: number;
  color: MatchColor;
  state: "wait" | "warn" | "on" | "done";
}

/** 이 스테이지에 걸 소동 (대상이 아니면 없음) */
export function rollCommotion(seed: number, stageNumber: number, st: StageDef): Commotion | undefined {
  const C = RULES.commotion;
  if (st.endless || (st.clear ?? "survive") !== "survive" || !(C.stages as readonly number[]).includes(stageNumber)) return undefined;
  const r = new Rng(seed * 97 + 11);
  return { id: r.pick(COMMOTION_IDS), at: Math.round(st.duration * C.at), color: r.pick(st.colors), state: "wait" };
}

/** 지금 벌어지는 중인 소동 */
export const commotionNow = (g: Game): Commotion | undefined => (g.commotion?.state === "on" ? g.commotion : undefined);

const inside = (g: Game, x: number, y: number): [number, number] => [Math.min(g.arena.w - 20, Math.max(20, x)), Math.min(g.arena.h - 20, Math.max(20, y))];

/** 시작하는 순간의 배치. 방울을 더 넣은 만큼 평소 소환을 미뤄, 총수는 같고 모양만 다르다 */
function open(g: Game, c: Commotion, st: StageDef): void {
  const had = g.enemies.length;
  arrange(g, c, st);
  const added = g.enemies.length - had;
  const [lo = RULES.spawn.pairsMin, hi = RULES.spawn.pairsMax] = st.pairs ?? [];
  if (added > 0) g.spawnTimer += (added / (((lo + hi) / 2) * RULES.spawn.pairSize)) * spawnInterval(st, g.time);
}

function arrange(g: Game, c: Commotion, st: StageDef): void {
  const C = RULES.commotion;
  const p = g.player;
  const colors = spawnColors(st, g.time);
  if (c.id === "march") {
    // 양옆에서 두 줄이 나란히 걸어온다. 줄마다 한 색이라 한쪽을 터뜨리면 줄줄이 이어진다
    for (const [side, color] of [[-1, c.color], [1, colors.find((x) => x !== c.color) ?? c.color]] as const)
      for (let i = 0; i < C.march; i++) spawnEnemy(g, "jelly", color, ...inside(g, p.x + side * 420, p.y + (i - (C.march - 1) / 2) * 34));
  } else if (c.id === "ring") {
    // 둘러싸기: 같은 색 짝이 큰 원을 그린다. 입바람이나 팝으로 한 곳을 뚫으면 빠져나간다
    for (let i = 0; i < C.ring; i++) {
      const color = colors[i % colors.length]!;
      for (const s of [-1, 1]) {
        const a = ((i + s * 0.18) / C.ring) * Math.PI * 2;
        spawnEnemy(g, "jelly", color, ...inside(g, p.x + Math.cos(a) * 380, p.y + Math.sin(a) * 380));
      }
    }
  } else if (c.id === "cherry") {
    for (let i = 0; i < C.cherries; i++) {
      const a = (i / C.cherries) * Math.PI * 2;
      const [x, y] = inside(g, p.x + Math.cos(a) * 170, p.y + Math.sin(a) * 170);
      g.milks.push({ x, y, t: C.duration });
    }
  }
}

export function tickCommotion(g: Game): void {
  const c = g.commotion;
  const st = g.stage;
  if (!c || !st || c.state === "done" || g.phase !== "play") return;
  const C = RULES.commotion;
  if (c.state === "wait" && g.time >= c.at - C.warn) {
    c.state = "warn";
    g.events.push({ type: "commotion", what: "warn", id: c.id, color: c.color });
  }
  if (c.state === "warn" && g.time >= c.at) {
    c.state = "on";
    open(g, c, st);
    g.events.push({ type: "commotion", what: "start", id: c.id, color: c.color });
  }
  if (c.state === "on" && g.time >= c.at + C.duration - DT / 2) {
    c.state = "done";
    if (!g.player.dead) {
      g.player.gold += C.gold;
      g.stats.commotions = (g.stats.commotions ?? 0) + 1;
      g.events.push({ type: "commotion", what: "end", id: c.id, color: c.color, gold: C.gold });
    }
  }
}
