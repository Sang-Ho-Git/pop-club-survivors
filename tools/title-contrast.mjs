/**
 * 창틀이 없는 화면(제목, 캐릭터 고르기)의 글이 뒤의 풍경 위에서 읽히는지: 글을 지운 화면을 여러 때에 찍어, 글자 자리의 배경과 글자색의 대비를 잰다 (WCAG 식).
 *   npm run build:web && node tools/title-contrast.mjs [--html 다른 빌드.html] [--min 4.5] [--only 제목,고르기]
 * 그림자와 외곽선은 셈에 넣지 않는다(실제로는 더 잘 읽힌다). 글자 자리의 화소 가운데 가장 나쁜 5%의 값으로 본다. 로고·큰 제목과 별 그림 글자는 뺀다.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const MIN = Number(arg("min", "4.5"));
const base = JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8"));
const ids = Object.keys(JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8")));
const decorIds = [...readFileSync(new URL("../src/progression/decor.ts", import.meta.url), "utf8").matchAll(/id: "([a-z_]+)"/g)].map((m) => m[1]);
const played = (n) => Object.fromEntries(ids.slice(0, n).map((id) => [id, { runs: 3, wins: 1, bestStage: 15 }]));
const STATES = [
  ["처음", null],
  ["몇 판 뒤", { ...base, runs: 4, wins: 0, unlocked: ids.slice(0, 5), characters: played(3) }],
  ["다 엶", { ...base, runs: 40, wins: 9, unlocked: ids, characters: played(18), endlessBest: 31 }],
  ["장식 다 놓음", { ...base, runs: 90, wins: 30, hardWins: 3, unlocked: ids, characters: played(20), endlessBest: 104, decor: { owned: decorIds, off: [] } }],
];
const only = arg("only", "").split(",").filter(Boolean);
/** 볼 화면: [이름, 세이브, 들어가는 길] */
const go = (act) => async (p) => { await p.locator(`#overlay [data-act="${act}"]`).first().click(); await p.waitForTimeout(700); };
const VIEWS = [
  ...STATES.map(([n, s]) => [`제목 · ${n}`, s, null]),
  ["고르기 · 첫 판", null, go("start")],
  ["고르기 · 몇 판 뒤", STATES[1][1], go("start")],
  ["고르기 · 다 엶", STATES[2][1], go("start")],
  ["고르기 · 장식 다 놓음", STATES[3][1], go("start")],
  ["고르기 · 끝없는 밤", STATES[3][1], go("endless")],
  ["고르기 · 장난 펼침", STATES[2][1], async (p) => { await go("start")(p); await p.locator("#overlay .pranks button").first().click(); await p.waitForTimeout(500); }],
].filter(([n]) => !only.length || only.some((o) => n.startsWith(o)));
const b = await chromium.launch();
const reader = await (await b.newContext()).newPage();
/** 그림에서 자리마다의 대비 (가장 나쁜 5%) */
const contrast = (png, items) =>
  reader.evaluate(async ([src, items]) => {
    const im = await createImageBitmap(await (await fetch(src)).blob());
    const c = new OffscreenCanvas(im.width, im.height).getContext("2d", { willReadFrequently: true });
    c.drawImage(im, 0, 0);
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return items.map(({ x, y, w, h, rgb, alpha }) => {
      const d = c.getImageData(Math.max(0, x), Math.max(0, y), Math.max(1, w), Math.max(1, h)).data;
      const out = [];
      for (let i = 0; i < d.length; i += 4) {
        const L = lum(d[i], d[i + 1], d[i + 2]);
        const T = lum(...[0, 1, 2].map((k) => rgb[k] * alpha + d[i + k] * (1 - alpha)));
        out.push((Math.max(L, T) + 0.05) / (Math.min(L, T) + 0.05));
      }
      out.sort((p, q) => p - q);
      return out[Math.floor(out.length * 0.05)];
    });
  }, [`data:image/png;base64,${png.toString("base64")}`, items]);
let bad = 0;
const rows = [];
for (const [state, save, enter] of VIEWS) for (const lang of ["ko", "en"]) for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "ko-KR" })).newPage();
  if (save) await p.addInitScript((s) => localStorage.setItem("pop-club-survivors-save-v1", s), JSON.stringify({ ...save, lang }));
  await p.goto(html);
  await p.waitForTimeout(1500);
  if (enter) await enter(p);
  const items = await p.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.querySelector("#overlay .panel"), NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement;
      if (!/[^\s★☆]/.test(n.textContent) || e.closest("h1, h2") || !e.getClientRects().length) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      let alpha = 1;
      for (let q = e; q && q.id !== "overlay"; q = q.parentElement) alpha *= Number(getComputedStyle(q).opacity);
      for (const q of r.getClientRects()) if (q.width > 2) out.push({ text: n.textContent.trim().slice(0, 24), x: Math.round(q.left), y: Math.round(q.top + q.height * 0.15), w: Math.round(q.width), h: Math.round(q.height * 0.7), rgb: getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number), alpha });
    }
    return out;
  });
  await p.addStyleTag({ content: "#overlay .panel :not(h1, h1 *, h2) { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; } #overlay .panel .btn { outline: none !important; } #overlay .panel .new-tag { visibility: visible; }" });
  const worst = items.map(() => 99);
  for (let t = 0; t < 8; t++) {
    await p.waitForTimeout(650);
    (await contrast(await p.screenshot(), items)).forEach((v, i) => (worst[i] = Math.min(worst[i], v)));
  }
  await p.context().close();
  const low = items.map((q, i) => [worst[i], q.text]).sort((m, n) => m[0] - n[0]);
  const under = low.filter(([v]) => v < MIN);
  bad += under.length;
  if (process.argv.includes("--list")) console.log(state, lang, w, under.map(([v, t]) => `${v.toFixed(1)} ${t}`).join(" / "));
  rows.push(`| ${state} | ${lang} ${w}×${h} | ${low[0][0].toFixed(1)} (${low[0][1]}) | ${under.length}/${items.length} |`);
}
await b.close();
console.log(`| 세이브 | 화면 | 가장 낮은 대비 | ${MIN}배 아래 |\n| --- | --- | --- | --- |\n${rows.join("\n")}`);
console.log(bad ? `읽기 어려운 글 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
