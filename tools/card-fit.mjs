/**
 * 레벨업·상점 카드의 글이 길어질 때: 카드마다 줄 수, 잘림, 셋의 높이 차이, 창이 화면을 넘는지를 여러 번 뽑아 잰다.
 *   npm run build:web && node tools/card-fit.mjs [--html 다른 빌드.html] [--rounds 40] [--shots 폴더] [--more (단골 강화로 상점 칸 +1)] [--only 상점]
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const ROUNDS = Number(arg("rounds", "40"));
const shots = arg("shots", "");
if (shots) mkdirSync(shots, { recursive: true });
const save = JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8"));
if (process.argv.includes("--more")) for (const who of ["olly", "cue", "boomer"]) save.meta[who] = { ...save.meta[who], thrift: 4, haggle: 2, regular: 1 };
const ONLY = arg("only", "");
const b = await chromium.launch();
let bad = 0;
const measure = () => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const P = document.querySelector("#overlay .panel");
  if (!P || document.querySelector("#overlay").hidden) return null;
  const cards = [...P.querySelectorAll(".cards > .card")];
  if (!cards.length) return null;
  const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui")) || 1;
  const lines = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / (8 * ui)))).size; };
  return {
    over: Math.round(P.getBoundingClientRect().bottom + document.querySelector("#overlay").scrollTop - innerHeight),
    hs: cards.map((c) => Math.round(c.getBoundingClientRect().height / ui)),
    tops: cards.map((c) => Math.round(c.getBoundingClientRect().top)),
    cut: cards.flatMap((c) => [c, ...c.querySelectorAll("*")]).filter((e) => e.textContent.trim() && e.clientWidth > 2).filter((e) => { const s = getComputedStyle(e); return e.getClientRects().length && s.display !== "inline" && ((e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0) || (s.overflowY === "hidden" && e.scrollHeight > e.clientHeight + 2)); }).map((e) => e.textContent.slice(0, 40)),
    title: cards.map((c) => [(() => { const t = c.querySelector(":scope > strong"); const pill = t?.querySelector("b"); if (!t) return 1; return pill ? 1 + Math.round((pill.getBoundingClientRect().top - t.getBoundingClientRect().top) / (26 * ui)) : lines(t); })(), c.querySelector("strong")?.textContent ?? ""]),
    tag: cards.map((c) => [lines(c.querySelector(".head span:not(.ico)") ?? c.querySelector("strong") ?? c), c.querySelector(".head")?.textContent ?? ""]),
    small: Math.min(...cards.flatMap((c) => [...c.querySelectorAll("span, strong, small")].filter((e) => e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize) * ui))),
  };
};
const job = async ([lang, ui, w, h]) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "ko-KR" });
  await ctx.addInitScript(([s, u]) => { localStorage.setItem("pop-club-survivors-save-v1", s); localStorage.setItem("pop-club-survivors-hints-seen", "3"); if (u) localStorage.setItem("pop-club-survivors-ui-scale", u); }, [JSON.stringify({ ...save, runs: 20, wins: 3, lang }), ui]);
  const out = [];
  for (const who of ["olly", "cue", "boomer"]) {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => (bad++, console.log("화면 오류", e.message)));
    await p.goto(`${html}#stage6-${who}`);
    await p.reload();
    await p.waitForTimeout(900);
    for (const kind of ["레벨업", "상점"]) {
      if (ONLY && ONLY !== kind) continue;
      const box = { kind, n: 0, over: -999, gap: 0, max: 0, cuts: new Set(), two: new Map(), tags: new Map(), small: 99 };
      if (kind === "상점") { await p.evaluate(() => window.__pop.shop()); await p.waitForTimeout(400); }
      for (let i = 0; i < ROUNDS / 2; i++) {
        if (kind === "레벨업") {
          await p.evaluate(() => window.__pop.xp(400));
          await p.waitForFunction(() => !document.querySelector("#overlay").hidden && document.querySelector("#overlay .cards"), null, { timeout: 8000 }).catch(() => {});
        }
        const m = await p.evaluate(measure);
        if (m) {
          box.n++;
          box.over = Math.max(box.over, m.over);
          // 같은 줄에 놓인 카드끼리만 높이를 견준다
          for (const t of new Set(m.tops)) { const row = m.hs.filter((_, k) => Math.abs(m.tops[k] - t) < 4); box.gap = Math.max(box.gap, Math.max(...row) - Math.min(...row)); }
          const top = Math.max(...m.hs);
          if (top > box.max || m.over > 0) { box.max = Math.max(box.max, top); if (shots) await p.screenshot({ path: `${shots}/${kind}-${lang}-${ui || "자동"}-${w}.png` }); }
          m.cut.forEach((c) => box.cuts.add(c));
          m.title.forEach(([n, t]) => n > 1 && box.two.set(t, n));
          m.tag.forEach(([n, t]) => n > 1 && box.tags.set(t, n));
          box.small = Math.min(box.small, m.small);
        }
        if (kind === "레벨업") { await p.keyboard.press(String(1 + (i % 3))); await p.waitForTimeout(120); await p.evaluate(() => window.__pop.heal?.()); }
        else { await p.evaluate(() => { const r = document.querySelector('#overlay [data-act="reroll"]'); if (r && !r.disabled) r.click(); else window.__pop.shop(); }); await p.waitForTimeout(60); }
      }
      out.push(box);
    }
    await p.close();
  }
  await ctx.close();
  return ["레벨업", "상점"].filter((k) => !ONLY || k === ONLY).map((kind) => {
    const all = out.filter((x) => x.kind === kind);
    const join = (k) => [...new Set(all.flatMap((x) => [...(x[k] instanceof Map ? x[k].keys() : x[k])]))];
    const cuts = join("cuts"), two = join("two"), tags = join("tags");
    const over = Math.max(...all.map((x) => x.over)), gap = Math.max(...all.map((x) => x.gap));
    if (cuts.length || gap > 2) bad++;
    return `| ${kind} | ${lang} ${w}×${h} ${ui ? `${ui * 100}%` : "자동"} | ${all.reduce((a, x) => a + x.n, 0)} | ${Math.max(...all.map((x) => x.max))} | ${gap} | ${over} | ${cuts.length}${cuts.length ? ` (${cuts.slice(0, 3).join(" / ")})` : ""} | ${two.length}${two.length ? ` (${two.slice(0, 4).join(" / ")})` : ""} | ${tags.length}${tags.length ? ` (${tags.slice(0, 3).join(" / ")})` : ""} |`;
  });
};
const jobs = ["ko", "en"].flatMap((l) => [["", 1280, 720], ["2", 1280, 720], ["", 1920, 1080], ["2", 1920, 1080]].map(([u, w, h]) => [l, u, w, h]));
const rows = [];
for (let i = 0; i < jobs.length; i += 4) rows.push(...(await Promise.all(jobs.slice(i, i + 4).map(job))).flat());
await b.close();
console.log(`| 창 | 화면 | 본 것 | 가장 높은 카드(px) | 카드 높이 차 | 화면 넘침(px) | 잘린 글 | 두 줄 이름 | 두 줄 꼬리표 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}`);
console.log(bad ? `문제 ${bad}` : "모두 맞음");
process.exit(bad ? 1 : 0);
