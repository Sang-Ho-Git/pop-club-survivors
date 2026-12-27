// 주간·오늘의 도전: 열여섯 명을 하나씩 고정해 한 판씩 (위반: 예외, 결정론, 유한하지 않은 값)
import { CHARACTERS } from "./src/data/index.ts";
import { dailyChallenge, dailyKey, dailyMeta } from "./src/progression/daily.ts";
import { weekKey, weeklyChallenge } from "./src/progression/weekly.ts";
import { runCampaign } from "./src/sim/campaign.ts";
import { RULES } from "./src/core/rules.ts";
let n = 0, bad = 0;
const ids = Object.keys(CHARACTERS);
for (const kind of ["weekly", "daily"] as const) for (let k = 0; k < 32; k++) {
  const c = { ...(kind === "weekly" ? weeklyChallenge(weekKey(new Date(2027, 0, 4 + 7 * k))) : dailyChallenge(dailyKey(new Date(2027, 0, 1 + k)))), character: ids[k % 16]! };
  const go = () => runCampaign(c.seed, c.character, undefined, { applied: dailyMeta(c), ballMode: true, pranks: c.pranks, prankScale: RULES.pranks.dailyPower });
  try {
    const a = go(); n++;
    if (a.stages.some((s) => [s.survived, s.hpEnd, s.gold, s.popped, s.weaponHits].some((v) => !Number.isFinite(v)))) { bad++; console.log("NaN", kind, c.date, c.character); }
    if (k % 8 === 0 && JSON.stringify(go()) !== JSON.stringify(a)) { bad++; console.log("결정론", kind, c.date); }
  } catch (e) { bad++; console.log("예외", kind, c.date, c.character, String((e as Error).stack).slice(0, 300)); }
}
console.log("도전", n, "판, 위반", bad);
