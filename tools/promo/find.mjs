/**
 * 장면 찾기: 사람 손으로 여러 판을 그리지 않고 빨리 돌려, 공 하나가 부른 가장 볼 만한 순간을 적는다.
 *   node tools/promo/find.mjs 목록.json 결과.jsonl [동시 판 수]
 * 목록: [{ch, stage, seed, weapons, secs, …}] (page.js의 __start가 받는 것 + 돌릴 초 secs)
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { go, launch, open } from "./open.mjs";

/** 기록에서 던진 공마다 뒤이은 2.4초를 묶는다 */
export function moments(log) {
  const cards = log.filter((x) => x[1] === "card" || x[1] === "heal").map((x) => x[0]);
  const on = log.filter((x) => x[1] === "on");
  return log.filter((x) => x[1] === "throw").map(([f, , [mx, my, bank]]) => {
    const pops = log.filter((x) => x[1] === "pop" && x[0] >= f && x[0] <= f + 145);
    // 이 공이 맞힌 팡 (앞서 던진 공이 막 닿은 것은 빼려고 3프레임 뒤부터)
    const first = pops.find((x) => x[2][3] === "ball" && x[2][0] === 0 && x[0] >= f + 3 && x[0] <= f + 100);
    const seen = pops.filter(([a, , [, , , , x, y]]) => first && a >= first[0] && x > 60 && x < 1860 && y > 80 && y < 980);
    // 이 공이 튕긴 자리들 (화면 밖이면 보는 사람이 길을 못 따라간다)
    const path = first ? log.filter((x) => x[1] === "cushion" && x[0] > f && x[0] <= first[0]).map((x) => x[2]) : [];
    const at = on.findLast((x) => x[0] <= f)?.[2] ?? [0, 0, 0, 0, 0];
    return { f, t: at[4], on: at[0], hp: at[3], px: at[1], py: at[2], hit: first ? first[0] - f : -1, cush: first?.[2][2] ?? 0, fx: first?.[2][4], fy: first?.[2][5], path, size: first?.[2][1] ?? 0, depth: Math.max(0, ...seen.map((x) => x[2][0] + 1)), pops: seen.reduce((a, x) => a + x[2][1], 0), len: seen.length ? seen.at(-1)[0] - f : 0, bank, clean: !cards.some((c) => c > f - 60 && c < f + 150) && !on.some((x) => x[2][5] && x[0] > f - 30 && x[0] < f + 130), hurt: log.filter((x) => x[1] === "player-hit" && x[0] > f - 30 && x[0] < f + 120).length };
  });
}
const [listFile, outFile, n = "4"] = process.argv.slice(2);
if (listFile) {
  const jobs = JSON.parse(readFileSync(listFile, "utf8"));
  writeFileSync(outFile, "");
  const total = jobs.length;
  const b = await launch();
  await Promise.all(Array.from({ length: +n }, async (_, k) => {
    if (k) await new Promise((r) => setTimeout(r, 1500 * k));
    let p = null;
    for (let used = 0, j; (j = jobs.shift()); used++) {
      // 판마다 새로 여는 편이 앞 판의 자취를 안 남긴다
      p = await open(b);
      try {
        await p.evaluate((c) => window.__start(c), j);
        for (let i = 0; i < (j.secs ?? 60); i++) await go(p, 60, true);
        const log = await p.evaluate(() => window.__H.log);
        const big = log.filter((x) => ["boss-spawn", "special-killed", "player-dead", "stage-clear", "commotion", "groggy", "eclipse", "evolve"].includes(x[1]));
        appendFileSync(outFile, JSON.stringify({ job: j, big, best: moments(log).filter((m) => m.hit >= 0 && m.t >= (j.after ?? 0)).sort((x, y) => y.depth * y.depth + y.pops + y.cush * 12 - x.depth * x.depth - x.pops - x.cush * 12).slice(0, 8), err: p.errors.slice(0, 2) }) + "\n");
      } catch (e) {
        appendFileSync(outFile, JSON.stringify({ job: j, err: [String(e).slice(0, 300)] }) + "\n");
      }
      await p.context().close();
    }
  }));
  await b.close();
  console.log(`${total}판`);
}
