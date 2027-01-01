/**
 * 바쁜 순간에 주인공과 위험이 읽히는지: 긴 연쇄, 대장전, 깜깜 시간에서 판을 멈추고 효과가 있을 때와 없을 때를 견준다.
 *   npm run build:web && node tools/read-check.mjs [--html 다른 빌드.html] [--shots 폴더] [--only 이름,…] [--secs 40]
 * 덮임 = 주인공 원 안에서 효과 때문에 색이 크게 바뀐 화소의 몫. 대비 = 주인공 둘레 테와 그 바깥의 밝기 차(색약 셋으로 바꿔 본 것도).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { freezeClock, seedRandom } from "./shot-clock.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const shots = arg("shots", "");
const only = arg("only", "").split(",").filter(Boolean);
const SECS = Number(arg("secs", "40"));
if (shots) mkdirSync(shots, { recursive: true });
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), lang: "ko" });
const SCENES = [
  ["연쇄 9스테이지", "auto-olly-s9-god-ccherry", 1, 70, (v) => v.chain >= 6],
  ["연쇄 13스테이지", "auto-wave-s13-god-hard", 5, 70, (v) => v.chain >= 6],
  ["연쇄 끝없는 밤 30", "auto-olly-endless-s30-god", 8, 8, (v) => v.chain >= 6],
  ["솜사탕 거인", "auto-olly-s5-god-hard", 3, 40, (v) => v.boss && v.warn > 0],
  ["보름달 방울", "auto-olly-s10-god-hard", 8, 110, (v) => v.boss && v.warn > 0],
  ["무지개 대왕", "auto-olly-s15-god-hard", 2, 40, (v) => v.boss && v.warn > 0],
  ["깜깜 12스테이지", "auto-olly-s12-god-hard-cdark", 4, 76, (v) => v.uproar],
  ["깜깜 7스테이지", "auto-gulp-s7-god-hard-cdark", 4, 60, (v) => v.uproar],
].filter(([n]) => !only.length || only.some((o) => n.includes(o)));

/** 지금 프레임에서 주인공 둘레를 읽는다 (화면 안에서 돈다) */
const probe = () => {
  const c = document.querySelector("#game");
  const { hx, hy } = window.__pop.shot;
  const s = Math.min(c.height / 620, c.width / 1102);
  const R = Math.round(60 * s);
  const x0 = Math.round(hx * c.width) - R, y0 = Math.round(hy * c.height) - R;
  const d = c.getContext("2d").getImageData(x0, y0, R * 2, R * 2).data;
  return { d: Array.from(d), n: R * 2, s };
};
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const CVD = {
  일반: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  적: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  녹: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  청: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const measure = (a, b) => {
  // 화면 흔들림에 두 장이 어긋날 수 있다: 가장 잘 맞는 자리로 옮겨 견준다
  let inside = 1, changed = 1e9;
  for (let oy = -5; oy <= 5; oy++) for (let ox = -5; ox <= 5; ox++) {
    let n = 0, c = 0;
    for (let y = 6; y < a.n - 6; y++) for (let x = 6; x < a.n - 6; x++) {
      if (Math.hypot(x - a.n / 2, y - a.n / 2) / a.s >= 20) continue;
      const i = (y * a.n + x) * 4, j = ((y + oy) * a.n + x + ox) * 4;
      n++;
      if (Math.hypot(a.d[i] - b.d[j], a.d[i + 1] - b.d[j + 1], a.d[i + 2] - b.d[j + 2]) > 70) c++;
    }
    if (c < changed) [inside, changed] = [n, c];
  }
  const ring = Object.fromEntries(Object.keys(CVD).map((k) => [k, [0, 0, 0, 0]]));
  for (let y = 0; y < a.n; y++) for (let x = 0; x < a.n; x++) {
    const r = Math.hypot(x - a.n / 2, y - a.n / 2) / a.s, i = (y * a.n + x) * 4;
    if (r < 24 || (r > 34 && r < 56)) {
      const v = [lin(a.d[i]), lin(a.d[i + 1]), lin(a.d[i + 2])];
      for (const [k, m] of Object.entries(CVD)) {
        const q = m.map((w) => Math.max(0, Math.min(1, w[0] * v[0] + w[1] * v[1] + w[2] * v[2])));
        const L = 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2], o = r < 24 ? 0 : 2;
        ring[k][o] += L; ring[k][o + 1]++;
      }
    }
  }
  const con = (q) => { const [p, o] = [q[0] / q[1] + 0.05, q[2] / q[3] + 0.05]; return Math.max(p, o) / Math.min(p, o); };
  return { cover: changed / inside, con: Object.fromEntries(Object.entries(ring).map(([k, q]) => [k, con(q)])) };
};

const b = await chromium.launch();
const run = async ([name, hash, seed, from, want]) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await seedRandom(ctx, seed);
  await ctx.addInitScript((s) => { localStorage.setItem("pop-club-survivors-save-v1", s); localStorage.setItem("pop-club-survivors-hints-seen", "3"); }, save);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("오류", name, e.message));
  await freezeClock(p);
  await p.goto(`${html}#${hash}`);
  for (let t = 0; t < from; t++) await p.clock.runFor(1000);
  const seen = [];
  for (let i = 0; i < SECS * 5; i++) {
    await p.clock.runFor(200);
    const v = await p.evaluate(() => (document.querySelector("#overlay").hidden ? window.__pop.shot ?? null : null));
    if (!v || !want(v)) continue;
    await p.evaluate(() => window.__pop.freeze());
    await p.clock.runFor(17);
    const a = await p.evaluate(probe);
    const pic = shots ? await p.screenshot() : null;
    await p.evaluate(() => (window.__pop.bare = true));
    await p.clock.runFor(17);
    const c = await p.evaluate(probe);
    await p.evaluate(() => { window.__pop.bare = false; window.__pop.thaw(); });
    seen.push({ ...measure(a, c), v, pic, at: from + (i + 1) / 5 });
  }
  await ctx.close();
  if (!seen.length) return `| ${name} | 0 | 장면 없음 | | |`;
  // 깜빡이는 동안은 두 장의 주인공이 본디 다르다: 덮임에서 빼고 따로 센다
  const blink = seen.filter((q) => q.v.hit);
  const gone = blink.filter((q) => q.con["일반"] < 1.25).length;
  for (const q of blink) q.cover = 0;
  seen.sort((x, y) => y.cover - x.cover);
  if (shots) { const { writeFileSync } = await import("node:fs"); seen.slice(0, 2).forEach((q, i) => writeFileSync(`${shots}/${name.replaceAll(" ", "-")}-${i}.png`, q.pic)); const low = [...seen].sort((x, y) => x.con["일반"] - y.con["일반"])[0]; writeFileSync(`${shots}/${name.replaceAll(" ", "-")}-낮은대비.png`, low.pic); }
  const mid = (f) => { const l = seen.map(f).sort((x, y) => x - y); return [l[l.length >> 1], l[Math.floor(l.length * 0.1)]]; };
  return `| ${name} | ${seen.length} | ${(mid((q) => q.cover)[0] * 100).toFixed(0)}% | ${(seen[0].cover * 100).toFixed(0)}% | ${seen.filter((q) => q.cover > 0.4).length} | ${gone}/${blink.length} | ${Object.keys(CVD).map((k) => mid((q) => q.con[k])[1].toFixed(2)).join(" · ")} |`;
};
const rows = [];
for (let i = 0; i < SCENES.length; i += 4) rows.push(...(await Promise.all(SCENES.slice(i, i + 4).map(run))));
await b.close();
console.log(`| 장면 | 본 순간 | 덮임 가운뎃값 | 가장 덮인 때 | 40% 넘게 덮인 순간 | 깜빡일 때 안 보임 | 대비 아래 10% (일반 · 적 · 녹 · 청) |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}`);
