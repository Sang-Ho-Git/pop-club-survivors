import { openGift } from "./visits.ts";
import { DT, RULES } from "../core/rules.ts";
import type { Enemy, Game } from "../core/types.ts";
import { spawnColors, spawnEnemy, spawnPoint } from "./spawner.ts";

/**
 * 새 방울들의 기믹.
 *  - 우산(guard): 곁의 일반 방울이 매치 무리에 끼지 않는다. 색 공을 직접 맞히거나 팝 충격파가 닿으면 우산이 접힌다.
 *  - 쌍둥이(split): 터지거나 처치되면 같은 색 아기 방울 둘로 갈라진다.
 *  - 둥둥(drum): 곁의 방울이 빨리 걷는다. 터뜨리거나 처치하면 곁의 방울이 잠깐 멈춘다.
 *  - 물총(sniper): 멈춰 서서 조준선을 보여 준 뒤 느린 물총을 쏜다. 날아가거나 기절하면 조준이 끊긴다.
 */

/** 우산 아래에 있어 매치 무리에 낄 수 없는가 */
export function guarded(g: Game, e: Enemy): boolean {
  if (g.guards.length === 0 || e.trait === "guard") return false;
  const r = RULES.traits.guardRadius;
  for (const q of g.guards) {
    if (q.dead || q.broken) continue;
    const dx = e.x - q.x;
    const dy = e.y - q.y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

/** 우산 방울의 우산을 접는다. 접을 우산이 있었으면 true */
export function breakGuard(g: Game, e: Enemy): boolean {
  if (e.trait !== "guard" || e.broken) return false;
  e.broken = true;
  const i = g.guards.indexOf(e);
  if (i >= 0) g.guards.splice(i, 1);
  g.events.push({ type: "guard-break", id: e.id, x: e.x, y: e.y });
  return true;
}

/** 둥둥 방울의 북소리를 듣는 방울은 빨리 걷는다 (겹쳐 빨라지지 않는다) */
export function drumHaste(g: Game, e: Enemy): number {
  if (g.drums.length === 0 || e.trait === "drum" || e.rank !== "normal") return 1;
  const { radius, haste } = RULES.traits.drum;
  for (const q of g.drums) if (!q.dead && (e.x - q.x) ** 2 + (e.y - q.y) ** 2 <= radius * radius) return haste;
  return 1;
}

/** 스테이지의 drum 일정대로 하나씩 보낸다. 같은 색 말랑 방울 하나가 붙어 와서 하나만 더 데려오면 터진다 */
export function tickDrums(g: Game): void {
  const st = g.stage;
  const d = st?.drum;
  if (!st || !d || g.phase !== "play") return;
  g.drumAt ??= d.first;
  if (g.time < g.drumAt || ((st.clear ?? "survive") === "survive" && g.time >= st.duration - 8) || g.enemies.some((e) => !e.dead && e.trait === "drum")) return;
  g.drumAt = g.time + d.every;
  const at = spawnPoint(g);
  const color = g.rng.pick(spawnColors(st, g.time));
  const a = spawnEnemy(g, "drum", color, at.x - 16, at.y);
  const b = spawnEnemy(g, "jelly", color, at.x + 16, at.y);
  a.groupId = b.groupId = a.id;
  g.events.push({ type: "drum-come", x: at.x, y: at.y });
}

/** 방울이 없어질 때의 기믹: 쌍둥이는 아기 둘(잠깐 기절한 채로 나타나 바로 닿지 않는다), 둥둥은 곁의 방울이 멈춘다 */
export function traitOnDeath(g: Game, e: Enemy): void {
  if (e.trait === "gift") {
    openGift(g, e);
    return;
  }
  if (e.trait === "drum") {
    const { radius, stun } = RULES.traits.drum;
    for (const q of g.enemies) {
      if (q === e || q.dead || q.rank !== "normal" || q.state !== "walk" || (q.x - e.x) ** 2 + (q.y - e.y) ** 2 > radius * radius) continue;
      q.state = "stunned";
      q.stunT = stun;
    }
    g.events.push({ type: "drum-stop", x: e.x, y: e.y, radius });
    return;
  }
  if (e.trait !== "split") return;
  const dx = g.player.x - e.x;
  const dy = g.player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  for (const side of [-1, 1]) {
    const x = Math.min(g.arena.w - 10, Math.max(10, e.x - (dy / d) * 20 * side));
    const y = Math.min(g.arena.h - 10, Math.max(10, e.y + (dx / d) * 20 * side));
    const b = spawnEnemy(g, "baby", e.color, x, y);
    b.origin = "split";
    b.state = "stunned";
    b.stunT = 0.6;
  }
  g.events.push({ type: "split", x: e.x, y: e.y, color: e.color });
}

export function tickSnipers(g: Game): void {
  const T = RULES.traits;
  const p = g.player;
  const mul = g.stage?.contactMul ?? 1;
  for (const e of g.enemies) {
    if (e.dead || e.trait !== "sniper") continue;
    if (e.state !== "walk") {
      e.aimT = 0;
      continue;
    }
    if ((e.aimT ?? 0) > 0) {
      e.vx = 0;
      e.vy = 0;
      e.aimT = e.aimT! - DT;
      if (e.aimT <= 0) {
        e.aimT = 0;
        const a = e.aimAng!;
        g.shots.push({ x: e.x + Math.cos(a) * e.radius, y: e.y + Math.sin(a) * e.radius, vx: Math.cos(a) * T.shotSpeed, vy: Math.sin(a) * T.shotSpeed, r: T.shotRadius, t: T.shotLife, dmg: T.shotDamage * mul, color: e.color });
        g.events.push({ type: "squirt", x: e.x, y: e.y });
      }
      continue;
    }
    // 첫 발은 조금 기다렸다 (방울마다 어긋나게)
    e.shootCd = (e.shootCd ?? 1.5 + (e.id % 7) * 0.25) - DT;
    if (e.shootCd <= 0 && Math.hypot(p.x - e.x, p.y - e.y) <= T.sniperRange) {
      e.shootCd = T.sniperEvery;
      e.aimT = T.sniperAim;
      e.aimAng = Math.atan2(p.y - e.y, p.x - e.x);
    }
  }
}
