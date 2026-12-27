/**
 * 조건부 패시브 효과: 판에서 어떤 일이 일어났을 때만 움직인다 (수치는 data/passives.json의 proc).
 * - 길잡이 별: 색 공으로 터뜨리면 같은 색 방울이 그 자리 쪽으로 끌려와 잠깐 멈춘다 (다음 공의 과녁)
 * - 원심 장치: 깊은 연쇄가 터지면 내 둘레 방울을 빙글 날린다 (날아간 방울은 연쇄를 잇는다)
 */
import { RULES } from "../core/rules.ts";
import type { Enemy, Game, MatchColor } from "../core/types.ts";
import { PASSIVES } from "../data/index.ts";
import { launch, MAX_ENEMY_RADIUS } from "../world/physics.ts";

/** 모은 방울이 멈춰 있는 시간 (s): 다음 공을 겨눌 틈 */
const HOLD = 0.8;

export function popProcs(g: Game, x: number, y: number, color: MatchColor, depth: number, by: string): void {
  for (const [id, lv] of Object.entries(g.player.passives)) {
    const proc = PASSIVES[id]?.proc;
    if (!proc) continue;
    if (proc.on === "ball" ? by !== "ball" : depth < proc.minDepth) continue;
    const last = g.player.procAt?.[id];
    // 스테이지가 바뀌면 시계가 0부터라 last가 앞설 수 있다
    if (last !== undefined && g.time >= last && g.time - last < proc.cooldown) continue;
    (g.player.procAt ??= {})[id] = g.time;
    const radius = proc.radius + proc.radiusPerLevel * (lv - 1);
    const knock = proc.knock + proc.knockPerLevel * (lv - 1);
    if (proc.on === "ball") gather(g, x, y, color, radius, knock);
    else spin(g, radius, knock * g.player.stats.knock_power, depth);
  }
}

/** (x, y) 둘레의 살아 있는 일반 방울 */
function around(g: Game, x: number, y: number, radius: number): Enemy[] {
  const buf: number[] = [];
  g.grid.query(x, y, radius + MAX_ENEMY_RADIUS, buf);
  return buf.map((i) => g.enemies[i] as Enemy).filter((e) => !e.dead && e.rank === "normal" && Math.hypot(e.x - x, e.y - y) <= radius + e.radius);
}

function gather(g: Game, x: number, y: number, color: MatchColor, radius: number, knock: number): void {
  // 막 날아간 방울은 연쇄 중이라 건드리지 않는다
  const list = around(g, x, y, radius).filter((e) => e.color === color && e.state !== "launched");
  if (!list.length) return;
  for (const e of list) {
    const d = Math.hypot(x - e.x, y - e.y);
    const move = Math.min(knock, Math.max(0, d - e.radius));
    if (d > 0) {
      e.x += ((x - e.x) / d) * move;
      e.y += ((y - e.y) / d) * move;
    }
    e.state = "stunned";
    e.stunT = Math.max(e.stunT, HOLD);
    e.vx = 0;
    e.vy = 0;
  }
  g.events.push({ type: "star-pull", x, y, radius });
}

function spin(g: Game, radius: number, knock: number, depth: number): void {
  const p = g.player;
  const list = around(g, p.x, p.y, radius);
  if (!list.length) return;
  for (const e of list) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    // 바깥쪽에 옆쪽을 더해 소용돌이처럼 날린다
    launch(e, dx - dy, dy + dx, knock, { chainDepth: depth + 1, chainT: RULES.chain.window, by: "centrifuge" });
  }
  g.events.push({ type: "spin", x: p.x, y: p.y, radius });
}
