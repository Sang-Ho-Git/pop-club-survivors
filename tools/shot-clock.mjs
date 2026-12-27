/**
 * 촬영 도구가 함께 쓰는 것: 난수를 고정하고 게임 시계를 손으로 넘긴다. 같은 시드면 언어가 달라도 같은 장면이 나온다.
 */
/** 난수 고정 (mulberry32) */
export async function seedRandom(ctx, seed) {
  await ctx.addInitScript((seed) => {
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);
}
/** 시계를 멈춰 둔다: 이 뒤로는 runFor로만 흐른다 (그냥 두면 실제 시간도 섞여 ko·en 장면이 어긋난다). 주소를 열기 전에 부른다 */
export async function freezeClock(p) {
  await p.clock.install({ time: new Date("2026-12-26T11:59:00Z") });
  await p.clock.pauseAt(new Date("2026-12-26T12:00:00Z"));
}
export const skip = async (p, ms) => {
  for (let t = 0; t < ms; t += 100) await p.clock.runFor(100);
};
/** 지금 장면의 값 (놀이 중이 아니면 null) */
export const look = (p) => p.evaluate(() => (document.querySelector("#overlay").hidden ? window.__pop?.shot ?? null : null));
/**
 * 0.5초씩 넘기며 (화면 안 방울 수 × 그 0.5초의 팝 수)가 가장 큰 순간마다 on(값)을 부른다.
 * 떠 있는 글이 3개 이상 겹치거나 가장자리(HUD 곁)에 걸리면 버린다. 돌려주는 값은 고른 순간의 값(없으면 null).
 */
export async function findBest(p, { from = 0, secs = 40, on, ok = () => true, weight = (v) => v.on, score: rate = (v, pops) => weight(v) * (pops + 1) }) {
  await skip(p, from * 1000);
  let prev = (await look(p))?.popped ?? 0;
  let best = null;
  for (let i = 0; i < secs * 2; i++) {
    await skip(p, 500);
    const v = await look(p);
    if (!v) continue;
    const pops = Math.max(0, v.popped - prev);
    prev = v.popped;
    const score = rate(v, pops);
    if (v.overlap >= 2 || v.texts > 8 || v.edge > 0 || !ok(v)) continue;
    if (!best || score > best.score) {
      best = { ...v, pops, score, at: from + (i + 1) / 2 };
      await on?.(best);
    }
  }
  return best;
}
