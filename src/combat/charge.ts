import type { Game } from "../core/types.ts";

/** 팝 하나가 났을 때 무기가 모으는 것: 저금통은 터뜨린 방울 수를 저금하고, 방울 갑옷은 연쇄(depth 1 이상) 팝이 per번 모이면 한 겹이 는다 */
export function chargeOnPop(g: Game, size: number, depth: number): void {
  for (const w of g.weapons) {
    const need = w.level.params.need;
    if (w.level.params.bankpop && need !== undefined) w.charge = Math.min(need, (w.charge ?? 0) + size);
    const beat = w.level.params.beat;
    if (w.level.params.armor && beat !== undefined && depth >= 1) {
      w.beatN = (w.beatN ?? 0) + 1;
      if (w.beatN >= beat) {
        w.beatN = 0;
        w.beatDue = true;
      }
    }
    const cap = w.level.params.cap;
    if (w.level.params.armor && cap !== undefined && depth >= 1 && (w.charge ?? 0) < cap) {
      w.chained = (w.chained ?? 0) + 1;
      if (w.chained >= (w.level.params.per ?? 1)) {
        w.chained = 0;
        w.charge = (w.charge ?? 0) + 1;
      }
    }
  }
}

/** 잔물결: (x, y)가 남아 있는 물결 안이면 충격파와 경험치에 곱할 배수 (없으면 1) */
export function rippleAt(g: Game, x: number, y: number): { shock: number; xp: number } {
  for (const w of g.weapons) {
    if (!w.level.params.ripple) continue;
    const r = (w.level.params.radius ?? 0) * g.player.stats.area;
    if (w.ripples?.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 <= r * r)) {
      w.hits++;
      return { shock: w.level.params.boost ?? 1, xp: 1 + (w.level.params.bonus ?? 0) };
    }
  }
  return { shock: 1, xp: 1 };
}

/** 터진 자리에 잔물결을 남긴다 (많으면 가장 오래된 것부터 사라진다) */
export function addRipple(g: Game, x: number, y: number): void {
  for (const w of g.weapons) {
    if (!w.level.params.ripple) continue;
    const list = (w.ripples ??= []);
    list.push({ x, y, t: w.level.params.life ?? 2 });
    while (list.length > (w.level.params.max ?? 3)) list.shift();
  }
}
