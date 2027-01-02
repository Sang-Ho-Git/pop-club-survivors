/**
 * 대장·엘리트·주인공이 HUD 밑으로 들어가면 그 조각만 옅어지고, 벗어나면 돌아오는지. 일반 방울로는 옅어지지 않고 깜빡이지 않는지.
 *   npm run build:web && node tools/hud-fade-check.mjs [--shots 폴더]
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const at = process.argv.indexOf("--shots");
const shots = at > 0 ? process.argv[at + 1] : null;
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 });
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};

async function open(hash, still = false, viewport = { width: 1280, height: 720 }) {
  const context = await browser.newContext({ viewport, locale: "ko-KR", reducedMotion: still ? "reduce" : "no-preference" });
  await context.addInitScript((s) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, save);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}${hash}`);
  await p.waitForFunction(() => window.__pop?.peek().screen === "play" && document.querySelector("#hud .bottom"), null, { timeout: 20000 });
  return p;
}
const look = (p) =>
  p.evaluate(() => {
    const o = (e) => (e ? Number(getComputedStyle(e).opacity) : 1);
    return { bottom: o(document.querySelector("#hud .bottom")), top: [...document.querySelectorAll("#hud .top > *")].map(o), still: document.querySelector("#hud").classList.contains("still") };
  });
const put = (p, rank, where) => p.evaluate(([r, w]) => window.__pop.hudSpot(r, w), [rank, where]);

for (const still of [false, true]) {
  const p = await open("#auto-olly-s2-god-x1", still);
  const tag = still ? "움직임 줄이기: " : "";
  for (const rank of ["boss", "elite", "normal"]) {
    await put(p, rank, "bottom");
    await p.waitForTimeout(900);
    const h = await look(p);
    if (shots && !still) await p.screenshot({ path: `${shots}/fade-${rank}.png` });
    const want = rank === "normal" ? 1 : 0.35;
    check(Math.abs(h.bottom - want) < 0.02 && h.top.every((x) => x === 1), `${tag}${rank}이 아래 줄 밑에: 아래 줄만 ${want}`, JSON.stringify(h));
    check(h.still === still, `${tag}바로 바뀌는지의 표시`);
    await put(p, rank, "center");
    await p.waitForTimeout(900);
    check((await look(p)).bottom === 1, `${tag}${rank}이 벗어나면 돌아온다`);
  }
  await put(p, "boss", "top");
  await p.waitForTimeout(900);
  const t = await look(p);
  check(t.bottom === 1 && t.top.filter((x) => Math.abs(x - 0.35) < 0.02).length === 1, `${tag}대장이 위 가운데 밑에: 그 조각만`, JSON.stringify(t));
  await p.context().close();
}

// HUD를 새로 지어도(창 크기 바꾸기) 옅던 조각은 또렷해지지 않는다
{
  const p = await open("#auto-olly-s2-god-x1");
  await put(p, "boss", "bottom");
  await p.waitForTimeout(900);
  await p.setViewportSize({ width: 1000, height: 700 });
  const most = await p.evaluate(
    () =>
      new Promise((done) => {
        let max = 0;
        const t0 = performance.now();
        const step = () => {
          max = Math.max(max, Number(getComputedStyle(document.querySelector("#hud .bottom")).opacity));
          if (performance.now() - t0 < 900) requestAnimationFrame(step);
          else done(max);
        };
        requestAnimationFrame(step);
      }),
  );
  check(most < 0.37, "HUD를 새로 지어도 옅은 채로", `가장 또렷할 때 ${most}`);
  await p.context().close();
}
// 32:9: 캔버스가 창 왼쪽 끝에서 떨어져 있어도 자리를 맞게 센다
{
  const p = await open("#auto-olly-s2-god-x1", false, { width: 3840, height: 1080 });
  await put(p, "boss", "bottom");
  await p.waitForTimeout(900);
  const h = await look(p);
  check(Math.abs(h.bottom - 0.35) < 0.02, "32:9: 대장이 아래 줄 밑에", JSON.stringify(h));
  await p.context().close();
}

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
