/**
 * 새 방울이 화면 안에서 불쑥 생기는지 센다. 주인공을 가운데·네 벽·네 구석에 붙여 두고(__pop.pin) 화면 비율마다 돌린다.
 *   npm run build:web && node tools/spawn-check.mjs [--stage 9] [--endless] [--seconds 30] [--sizes 1280x720,1680x720,2560x720,960x720] [--html 빌드] [--json 파일]
 * 판 시간으로 seconds초를 3배속으로 본다. 처음 2초(카메라가 자리로 옮겨 가는 동안)는 세지 않는다.
 * '안'은 태어난 자리가 화면 가장자리에서 20(방울 반지름쯤)보다 더 안쪽인 방울.
 * 설계대로 판 안에서 생기는 것(적의 origin: 붙은 공·쌍둥이의 아기·보스와 엘리트가 부른 것·소동)은 따로 세고 문제로 치지 않는다.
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
const endless = process.argv.includes("--endless") ? "-endless" : "";
const seconds = Number(arg("seconds", "30"));
const sizes = arg("sizes", "1280x720,1680x720,2560x720,960x720").split(",");
const html = arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url)));
const save = readFileSync(new URL("saves/meta2500-all.json", import.meta.url), "utf8");
const PLACES = { 가운데: [0.5, 0.5], 왼벽: [0, 0.5], 오른벽: [1, 0.5], 위벽: [0.5, 0], 아래벽: [0.5, 1], 왼위: [0, 0], 오른위: [1, 0], 왼아래: [0, 1], 오른아래: [1, 1] };
const INSIDE = 20;
const NAMES = { stick: "붙은 공", split: "아기", summon: "부름", commotion: "소동" };

const browser = await chromium.launch();
const one = async (size, place) => {
  const [width, height] = size.split("x").map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "ko-KR" });
  const p = await ctx.newPage();
  await p.addInitScript(([s, at, inside]) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    const out = (window.__born = { all: 0, births: [], end: 0 });
    let from = -1;
    // 방울이 만들어져 목록에 들어가는 그 틱의 카메라로 잰다. 프레임마다 보면 그 사이 걷거나, 주인공이 밀렸다
    // 되돌아온 만큼 카메라가 달라 밖에서 난 것이 안으로 재어졌다
    let fresh = [];
    const seen = new Set(); // 방울은 격자 같은 다른 목록에도 틱마다 담긴다: 번호마다 처음 한 번만
    const push = Array.prototype.push;
    Array.prototype.push = function (...items) {
      for (const e of items) {
        if (e?.contactDamage === undefined || e.stunT === undefined || seen.has(e.id)) continue;
        seen.add(e.id);
        const v = window.__pop?.sight?.();
        if (v && from >= 0 && v.time - from >= 2) fresh.push({ e, side: v.hw - Math.abs(e.x - v.x), end: v.hh - Math.abs(e.y - v.y), near: Math.hypot(e.x - v.px, e.y - v.py) });
      }
      return push.apply(this, items);
    };
    const look = () => {
      requestAnimationFrame(look);
      const d = window.__pop;
      if (!d?.pin || d.screen !== "play") return;
      d.pin(...at);
      const { time } = d.sight();
      if (from < 0) from = time;
      for (const { e, side, end, near } of fresh) {
        out.all++;
        const depth = Math.min(side, end);
        if (depth > inside) push.call(out.births, { kind: e.kind, depth: Math.round(depth), near: Math.round(near), by: side < end ? "옆" : "위아래", origin: e.origin ?? "" });
      }
      fresh = [];
      out.end = time - from;
    };
    look();
  }, [save, PLACES[place], INSIDE]);
  await p.goto(`file://${html}#auto-olly-s${stage}${endless}-god-x3`);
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
    const plain = r.births.filter((b) => !b.origin);
    bad += plain.length;
    const side = plain.filter((b) => b.by === "옆").length;
    console.log(`${plain.length ? "✗" : "✓"} ${x.padEnd(5, "　")} 새 방울 ${String(r.all).padStart(3)} · 화면 안 ${String(plain.length).padStart(3)} (옆 가장자리 쪽 ${side}, 위아래 쪽 ${plain.length - side}) · 가장 깊이 ${Math.max(0, ...plain.map((b) => b.depth))} · 주인공까지 가장 가까이 ${plain.length ? Math.min(...plain.map((b) => b.near)) : "-"} · 설계대로: ${Object.entries(NAMES).map(([k, n]) => `${n} ${r.births.filter((b) => b.origin === k).length}`).join(" ")}`);
  }
}
if (arg("json", "")) writeFileSync(arg("json", ""), JSON.stringify(rows));
console.log(bad ? `\n설계 밖 화면 안 생성 ${bad}` : "\n설계 밖 화면 안 생성 0");
process.exitCode = bad ? 1 : 0;
