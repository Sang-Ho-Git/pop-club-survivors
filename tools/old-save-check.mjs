/**
 * 옛 빌드가 스스로 적은 세이브(tools/saves/old/, 파일의 commit이 만든 빌드)를 지금 빌드로 연다:
 * 값이 그대로인지, 열었던 친구가 다시 잠기지 않는지, 옛 이름의 저장소 열쇠가 옮겨지는지, 이어 하기가 되는지.
 *   npm run build:web && node tools/old-save-check.mjs
 */
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const dir = new URL("saves/old/", import.meta.url);
const KEY = "pop-club-survivors-save-v1";
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` · ${more}` : ""}`));

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const fx = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
  // 12/29 전의 세이브는 옛 id(뽀글이 shepherd)로 적혀 있다: 불러올 때 옮겨야 하는 이름으로 바꿔 견준다 (src/progression/old-ids.ts)
  const old = JSON.parse(Object.values(fx.storage)[0].replaceAll("UNLOCK_SHEPHERD", "UNLOCK_FIZZY").replace(/\bshepherd\b/g, "fizzy"));
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript((s) => {
    if (sessionStorage.getItem("seeded")) return;
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    sessionStorage.setItem("seeded", "1");
  }, fx.storage);
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.goto(`file://${html}`);
  await p.waitForSelector("#overlay button");
  const why = [];
  // 이어 하기 (있으면): 판이나 상점에 들어가 잠깐 돌아간다
  let resumed = "-";
  if (old.resume || old.live) {
    const b = p.locator('#overlay button[data-act="continue"]');
    if (!(await b.count())) why.push("이어 하기 단추가 없다");
    else {
      await b.click();
      await p.waitForTimeout(800);
      for (let i = 0; i < 6; i++) {
        const did = await p.evaluate(() => {
          const x = document.querySelector('#overlay:not([hidden]) button[data-act="next-stage"], #overlay:not([hidden]) button[data-act="resume"]') ?? document.querySelector("#overlay:not([hidden]) button:not(:disabled):not(.later):not([data-act='give-up'])");
          x?.click();
          return !!x;
        });
        await p.waitForTimeout(700);
        if (!did) break;
      }
      const a = await p.evaluate(() => window.__pop.peek());
      await p.waitForTimeout(1500);
      const z = await p.evaluate(() => window.__pop.peek());
      resumed = `${z.screen} ${Math.round(z.time ?? 0)}초`;
      if (z.screen !== "play" || !(z.time > a.time || z.choice)) why.push(`이어 한 판이 안 흐른다 (${z.screen} ${a.time} → ${z.time})`);
      await p.reload();
      await p.waitForSelector("#overlay button");
    }
  }
  // 게임이 지금 들고 있는 세이브는 '내보내기' 글로 읽는다 (저장소에는 다음에 적을 때까지 옛 글이 남는다)
  await p.locator('#overlay button[data-act="settings"]').click();
  for (const tab of await p.locator("#overlay .set-tab").all()) {
    await tab.click();
    if (await p.locator('#overlay button[data-act="saves"]:visible').count()) break;
  }
  await p.locator('#overlay button[data-act="saves"]').click();
  const now = JSON.parse(await p.locator("#overlay textarea").inputValue());
  if (!(await p.evaluate((k) => localStorage.getItem(k), KEY))) why.push("새 열쇠에 세이브가 없다");
  await p.reload();
  await p.waitForSelector("#overlay button");
  // 친구 고르기에서 열린 친구
  const back = p.locator('#overlay button[data-act="start"]');
  await back.first().click();
  await p.waitForSelector("#overlay .char");
  const open = await p.evaluate(() => [...document.querySelectorAll("#overlay .char:not(.locked)")].map((c) => c.dataset.char));
  const relocked = (old.unlocked ?? []).filter((id) => !open.includes(id));
  if (relocked.length) why.push(`다시 잠긴 친구: ${relocked.join()}`);
  {
    for (const k of ["runs", "wins", "bestStage", "hardWins", "hardBest", "endlessBest"]) if ((now[k] ?? 0) < (old[k] ?? 0)) why.push(`${k} ${old[k]} → ${now[k]}`);
    // 코인: 이어 한 판이 끝나지 않았으므로 줄지 않는다
    if (now.coins < old.coins) why.push(`코인 ${old.coins} → ${now.coins}`);
    for (const [who, tree] of Object.entries(old.meta ?? {}))
      for (const [id, lv] of Object.entries(tree)) if ((now.meta?.[who]?.[id] ?? 0) < lv) why.push(`강화 ${who}.${id} ${lv} → ${now.meta?.[who]?.[id]}`);
    for (const k of ["daily", "weekly"]) {
      const [a, b] = [old[k]?.history?.length ?? 0, now[k]?.history?.length ?? 0];
      if (b < a) why.push(`${k} 기록 ${a} → ${b}`);
      if ((now[k]?.days ?? 0) < (old[k]?.days ?? 0)) why.push(`${k} 날 수 ${old[k].days} → ${now[k]?.days}`);
    }
    for (const [who, list] of Object.entries(old.quests ?? {})) if (list.some((v, i) => (now.quests?.[who]?.[i] ?? 0) < v)) why.push(`친구 미션 ${who}`);
    const lost = (old.achieved ?? []).filter((id) => !now.achieved?.includes(id));
    if (lost.length) why.push(`업적 ${lost.join()}`);
    if ((now.decor?.owned?.length ?? 0) < (old.decor?.owned?.length ?? 0)) why.push("꾸미기");
    for (const [who, c] of Object.entries(old.characters ?? {})) if ((now.characters?.[who]?.runs ?? 0) < (c.runs ?? 0) || (now.characters?.[who]?.wins ?? 0) < (c.wins ?? 0)) why.push(`친구 기록 ${who}`);
  }
  if (errors.length) why.push(`오류 ${errors[0]}`);
  check(why.length === 0, `${file.replace(".json", "")} (${Object.keys(fx.storage)[0].split("-save")[0]}, 친구 ${old.unlocked?.length ?? 0} → ${open.length}, 이어 하기 ${resumed})`, why.join(" / "));
  await context.close();
}
await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
