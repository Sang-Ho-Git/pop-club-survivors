/**
 * 새 방울이 화면 안에서 불쑥 생기는지 센다. 주인공을 가운데·네 벽·네 구석에 붙여 두고(__pop.pin) 화면 비율마다 돌린다.
 *   npm run build:web && node tools/spawn-check.mjs [--stage 9] [--seconds 30] [--sizes 1280x720,1680x720,2560x720,960x720] [--html 빌드] [--json 파일]
 * 판 시간으로 seconds초를 3배속으로 본다. 처음 2초(카메라가 자리로 옮겨 가는 동안)는 세지 않는다.
 * '안'은 처음 보인 자리가 화면 가장자리에서 20(방울 반지름쯤)보다 더 안쪽인 방울. 쌍둥이가 터져 나온 아기 방울과, 던진 공이 붙어 방울이 된 것(기절한 채 생긴다)은 뺀다.
 * 스테이지 소동(줄 행진·둘러싸기)은 일부러 화면 안에 세우므로 소동이 도는 동안 생긴 것은 따로 센다.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const stage = Number(arg("stage", "9"));
const seconds = Number(arg("seconds", "30"));
const sizes = arg("sizes", "1280x720,1680x720,2560x720,960x720").split(",");
const html = arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url)));
const save = readFileSync(new URL("saves/meta2500-all.json", import.meta.url), "utf8");
const PLACES = { 가운데: [0.5, 0.5], 왼벽: [0, 0.5], 오른벽: [1, 0.5], 위벽: [0.5, 0], 아래벽: [0.5, 1], 왼위: [0, 0], 오른위: [1, 0], 왼아래: [0, 1], 오른아래: [1, 1] };
const INSIDE = 20;

const browser = await chromium.launch();
const one = async (size, place) => {
  const [width, height] = size.split("x").map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "ko-KR" });
  const p = await ctx.newPage();
  await p.addInitScript(([s, at, inside]) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    const seen = new Set();
    const out = (window.__born = { all: 0, births: [], end: 0 });
    let from = -1;
    const look = () => {
      requestAnimationFrame(look);
      const d = window.__pop;
      if (!d?.pin || d.screen !== "play") return;
      d.pin(...at);
      if (from < 0) from = d.time;
      const foes = d.foes();
      for (const e of foes) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        if (d.time - from < 2 || e.kind === "baby" || e.state !== "walk") continue;
        out.all++;
        const depth = Math.min(e.side, e.end);
        if (depth > inside) out.births.push({ kind: e.kind, depth: Math.round(depth), near: Math.round(e.near), by: e.side < e.end ? "옆" : "위아래", uproar: d.commotion === "on" });
      }
      out.end = d.time - from;
    };
    look();
  }, [save, PLACES[place], INSIDE]);
  await p.goto(`file://${html}#auto-olly-s${stage}-god-x3`);
  const t0 = Date.now();
  while ((await p.evaluate(() => window.__born?.end ?? 0)) < seconds && Date.now() - t0 < seconds * 1500) await p.waitForTimeout(300);
  const r = await p.evaluate(() => window.__born);
  await ctx.close();
  return { size, place, ...r };
};
const jobs = sizes.flatMap((s) => Object.keys(PLACES).map((x) => [s, x]));
const rows = [];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) rows.push(await one(...j));
}));
await browser.close();
let bad = 0;
for (const s of sizes) {
  console.log(`\n${s}`);
  for (const x of Object.keys(PLACES)) {
    const r = rows.find((q) => q.size === s && q.place === x);
    const plain = r.births.filter((b) => !b.uproar);
    bad += plain.length;
    const side = plain.filter((b) => b.by === "옆").length;
    console.log(`${plain.length ? "✗" : "✓"} ${x.padEnd(5, "　")} 새 방울 ${String(r.all).padStart(3)} · 화면 안 ${String(plain.length).padStart(3)} (옆 가장자리 쪽 ${side}, 위아래 쪽 ${plain.length - side}) · 가장 깊이 ${Math.max(0, ...plain.map((b) => b.depth))} · 주인공까지 가장 가까이 ${plain.length ? Math.min(...plain.map((b) => b.near)) : "-"} · 소동 ${r.births.length - plain.length}`);
  }
}
if (arg("json", "")) writeFileSync(arg("json", ""), JSON.stringify(rows));
console.log(bad ? `\n화면 안에서 생긴 방울 ${bad}` : "\n모두 화면 밖에서 온다");
process.exitCode = bad ? 1 : 0;
