/**
 * 중반의 손님 (RULES.visits). 4~9스테이지에서 한 판에 한 번씩 오는 "이번 판만의 사건".
 *  - 친구: 다른 친구 하나가 잠깐 곁에 서서, 가까운 같은 색 무리에 색 공을 던져 준다.
 *  - 선물 방울: 리본을 단 방울이 같은 색 말랑 방울 하나와 와서 도망 다닌다. 터뜨리면 골드·우유·색 폭탄 가운데 하나.
 * 어느 스테이지에 누가 오는지는 판 첫 스테이지에서 시드로 정해 carry에 싣는다 (게임 난수는 쓰지 않는다).
 */
import { DT, RULES } from "../core/rules.ts";
import { Rng } from "../core/rng.ts";
import { stageNo } from "../core/stageNo.ts";
import type { Enemy, Game, MatchColor, Visits } from "../core/types.ts";
import { CHARACTERS } from "../data/index.ts";
import { ballDrag, readyClusters } from "./ball.ts";
import { spawnColors, spawnEnemy, spawnPoint } from "./spawner.ts";

export function rollVisits(seed: number, characterId: string): Visits {
  const r = new Rng(seed * 61 + 11);
  const stages = [...RULES.visits.stages] as number[];
  const friend = r.pick(stages);
  const gift = r.pick(stages.filter((n) => n !== friend));
  return { friend, gift, who: r.pick(Object.keys(CHARACTERS).filter((id) => id !== characterId)) };
}

/** 이 스테이지에 올 손님을 건다 */
export function planVisits(g: Game): void {
  const v = g.player.visits;
  const st = g.stage;
  if (!v || !st) return;
  const n = stageNo(g);
  const R = RULES.visits;
  if (n === v.friend) g.visit = { who: v.who, at: Math.round(st.duration * R.friend.at), left: 0, cd: 0, x: 0, y: 0, state: "wait" };
  if (n === v.gift) g.gift = { at: Math.round(st.duration * R.gift.at), left: 0, id: 0, state: "wait" };
}

function tickFriend(g: Game): void {
  const c = g.visit;
  if (!c || c.state === "done" || g.time < c.at) return;
  const F = RULES.visits.friend;
  const p = g.player;
  // 곁자리: 왼쪽 (벽에 붙으면 오른쪽)
  const tx = p.x - F.side >= 20 ? p.x - F.side : p.x + F.side;
  if (c.state === "wait") {
    c.state = "here";
    c.left = F.secs;
    c.cd = F.every / 2;
    c.x = tx;
    c.y = p.y;
    g.events.push({ type: "friend-come", who: c.who, x: c.x, y: c.y });
  }
  c.x += (tx - c.x) * Math.min(1, DT * 6);
  c.y += (p.y - c.y) * Math.min(1, DT * 6);
  c.left -= DT;
  c.cd -= DT;
  if (c.left <= 0) {
    c.state = "done";
    g.events.push({ type: "friend-bye", who: c.who, x: c.x, y: c.y });
    return;
  }
  if (c.cd <= 0 && throwFor(g, c.x, c.y)) c.cd = F.every;
}

/** 친구가 (x, y)에서 가장 큰 같은 색 무리에 공 하나를 던진다. 던질 곳이 없으면 false */
function throwFor(g: Game, x: number, y: number): boolean {
  if (!g.ballMode) return false;
  const colors = g.stage?.colors ?? [];
  let best: { x: number; y: number; size: number; color: MatchColor } | null = null;
  for (const color of colors) {
    for (const c of readyClusters(g, color, 2)) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d > RULES.ball.range * 0.9 || d < 1) continue;
      if (!best || c.ids.length > best.size) best = { x: c.x, y: c.y, size: c.ids.length, color };
    }
  }
  if (!best) return false;
  const d = Math.hypot(best.x - x, best.y - y);
  const ux = (best.x - x) / d;
  const uy = (best.y - y) / d;
  // 감속해도 무리를 지나칠 만큼은 굴러간다
  const speed = Math.min(RULES.ball.speed, RULES.ball.minSpeed + ballDrag() * (d + 120));
  g.balls.push({ x: x + ux * 30, y: y + uy * 30, vx: ux * speed, vy: uy * speed, color: best.color, travel: 0, bounces: 0, lastHit: -1, by: "friend" });
  g.events.push({ type: "ball-throw", color: best.color });
  return true;
}

function tickGift(g: Game): void {
  const c = g.gift;
  const st = g.stage;
  if (!c || !st || c.state === "done" || g.time < c.at) return;
  const G = RULES.visits.gift;
  if (c.state === "wait") {
    const at = spawnPoint(g);
    const color = g.rng.pick(spawnColors(st, g.time));
    const a = spawnEnemy(g, "jelly", color, at.x - 16, at.y);
    a.trait = "gift";
    a.speed *= G.slow;
    const b = spawnEnemy(g, "jelly", color, at.x + 16, at.y);
    a.groupId = b.groupId = a.id;
    c.state = "here";
    c.id = a.id;
    c.left = G.secs;
    g.events.push({ type: "gift-come", x: at.x, y: at.y });
    return;
  }
  c.left -= DT;
  if (c.left > 0) return;
  c.state = "done";
  const e = g.enemies.find((o) => o.id === c.id && !o.dead);
  if (!e) return;
  e.dead = true;
  g.events.push({ type: "gift-gone", x: e.x, y: e.y });
}

/** 선물 방울이 터지면 (traitOnDeath에서) 선물 하나 */
export function openGift(g: Game, e: Enemy): void {
  const c = g.gift;
  if (!c || c.state !== "here" || c.id !== e.id) return;
  c.state = "done";
  const G = RULES.visits.gift;
  const p = g.player;
  const reward = new Rng(g.rng.state()[0]! + e.id).pick(["gold", "milk", "bomb"] as const);
  if (reward === "gold") p.gold += G.gold;
  else if (reward === "milk") {
    const heal = Math.min(p.maxHp - p.hp, p.maxHp * G.milk);
    p.hp += heal;
    g.stats.healed += heal;
  } else {
    const colors = g.stage?.colors ?? ["red"];
    for (let i = 0; i < G.bombs; i++) {
      const a = (i / G.bombs) * Math.PI * 2 - Math.PI / 2;
      const x = Math.min(g.arena.w - 30, Math.max(30, p.x + Math.cos(a) * G.dist));
      const y = Math.min(g.arena.h - 30, Math.max(30, p.y + Math.sin(a) * G.dist));
      const color = colors[i % colors.length]! as MatchColor;
      g.stats.bombDrops++;
      g.bombs.push({ x, y, color });
      g.events.push({ type: "bomb-drop", color, x, y });
    }
  }
  g.events.push({ type: "gift-open", reward, x: e.x, y: e.y });
}

export function tickVisits(g: Game): void {
  if (g.phase !== "play") return;
  tickFriend(g);
  tickGift(g);
}
