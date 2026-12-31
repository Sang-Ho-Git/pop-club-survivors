/**
 * 뜸한 때의 작은 무리 (RULES.lull): 6~9스테이지에서 secs초 동안 연쇄가 없으면 같은 색 방울 몇 개가 뭉쳐서 온다.
 * 지금 든 공 색이라 한 번 던지면 터진다. 중반의 손님이 오는 스테이지와 끝없는 밤에는 없고, 게임 난수는 쓰지 않는다.
 */
import { RULES } from "../core/rules.ts";
import { stageNo } from "../core/stageNo.ts";
import type { Game, MatchColor } from "../core/types.ts";
import { spawnEnemy } from "./spawner.ts";

/** 이 스테이지에 뜸한 때의 무리를 건다 (손님을 정한 뒤에 부른다) */
export function planLull(g: Game, endless: boolean): void {
  if (endless || !g.stage) return;
  const n = stageNo(g);
  const v = g.player.visits;
  if (!(RULES.lull.stages as readonly number[]).includes(n) || v?.friend === n || v?.gift === n) return;
  g.lull = { at: 0 };
}

export function tickLull(g: Game): void {
  const c = g.lull;
  const st = g.stage;
  if (!c || !st || g.phase !== "play") return;
  const L = RULES.lull;
  if (g.events.some((e) => e.type === "pop" && e.chainDepth >= 1)) c.at = g.time;
  if (g.time - c.at < L.secs || g.time > st.duration - L.quietEnd) return;
  c.at = g.time;
  const color: MatchColor = g.ball?.current ?? (st.colors[0] as MatchColor);
  // 주인공에게서 dist만큼 떨어진 자리, 벽 안. 방향은 시각에서 (난수 차례를 건드리지 않는다)
  const p = g.player;
  const a = g.time * 2.39996;
  const inside = (v: number, max: number): number => Math.min(max - 60, Math.max(60, v));
  let x = inside(p.x + Math.cos(a) * L.dist, g.arena.w);
  let y = inside(p.y + Math.sin(a) * L.dist, g.arena.h);
  // 벽에 밀려 주인공 곁이 되면 반대쪽으로
  if (Math.hypot(x - p.x, y - p.y) < L.dist * 0.7) {
    x = inside(p.x - Math.cos(a) * L.dist, g.arena.w);
    y = inside(p.y - Math.sin(a) * L.dist, g.arena.h);
  }
  let group: number | undefined;
  for (let i = 0; i < L.size; i++) {
    // 가운데 하나와 둘레: 서로 닿아 한 무리
    const t = ((i - 1) / Math.max(1, L.size - 1)) * Math.PI * 2;
    const e = spawnEnemy(g, "jelly", color, x + (i ? Math.cos(t) * 28 : 0), y + (i ? Math.sin(t) * 28 : 0));
    group ??= e.id;
    e.groupId = group;
  }
}
