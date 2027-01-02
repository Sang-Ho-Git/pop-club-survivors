/**
 * 바닥과 방울의 밝기 대비: 스테이지 1~15의 바닥에서 밝은 쪽 5%를 재어 방울 다섯 색과의 대비(WCAG 식)를 낸다. 빨강이 가장 가깝다. 1.85배 아래면 실패 (그림 65 앞의 가장 낮은 곳이 1.9배).
 *   npm run build:web && node tools/floor-contrast.mjs [--html 다른 빌드.html] [--shots 폴더]
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const shots = arg("shots", "");
if (shots) mkdirSync(shots, { recursive: true });
const COLORS = { 빨강: "#ff5470", 파랑: "#42a5ff", 노랑: "#ffd43b", 초록: "#3ddc84", 회색: "#9aa3b5" };
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (h) => [0.2126, 0.7152, 0.0722].reduce((a, k, i) => a + k * lin(parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)), 0);
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("./saves/meta2500.json", import.meta.url), "utf8")), lang: "ko" });
const b = await chromium.launch();
let bad = 0;
console.log(`| 스테이지 | 바닥 밝기(가운데값 / 밝은 5%) | ${Object.keys(COLORS).join(" | ")} |\n| --- | --- | ${Object.keys(COLORS).map(() => "---").join(" | ")} |`);
/** 한 번 새로 열어 잰 바닥 밝기 [가운데값, 밝은 5%] */
async function sample(n, shot) {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await c.addInitScript((s) => localStorage.setItem("pop-club-survivors-save-v1", s), save);
  const p = await c.newPage();
  await p.goto(`${html}#stage${n}-olly`);
  await p.waitForTimeout(900);
  // 방울이 들어오기 전, 안내와 표시를 지운 판에서 주인공 둘레를 뺀 네 귀퉁이 쪽을 읽는다
  await p.evaluate(() => (window.__pop.freeze(), window.__pop.bare?.(2)));
  await p.waitForTimeout(120);
  const q = await p.evaluate(() => {
    const k = document.querySelector("#game");
    const t = document.createElement("canvas");
    t.width = 320; t.height = 180;
    const x = t.getContext("2d");
    x.drawImage(k, 0, 0, 320, 180);
    const d = x.getImageData(0, 0, 320, 180).data;
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const out = [];
    for (let i = 0; i < d.length; i += 4) {
      const px = (i / 4) % 320, py = Math.floor(i / 4 / 320);
      // 위아래 표시와 가운데 띠·주인공, 블록처럼 아주 밝은 물건은 바닥이 아니다
      if (py < 18 || py > 150 || (py > 40 && py < 110)) continue;
      const l = 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]);
      if (l < 0.25) out.push(l);
    }
    out.sort((a, b) => a - b);
    return [out[out.length >> 1], out[Math.floor(out.length * 0.95)]];
  });
  if (shot) await p.screenshot({ path: `${shots}/floor-${String(n).padStart(2, "0")}.png` });
  await c.close();
  return q;
}
const ratios = (q) => Object.values(COLORS).map((h) => (lum(h) + 0.05) / (q[1] + 0.05));
for (let n = 1; n <= 15; n++) {
  let q = await sample(n, shots);
  // 열 때마다 지나가는 것이 섞여 밝은 5%가 1%쯤 높게 재지기도 한다(13스테이지 1.84 또는 1.86): 문턱 아래로 나오면
  // 네 번까지 더 열어 가장 어두운 것(바닥 자체)으로 본다. 섞인 것은 밝게만 만든다
  for (let again = 0; again < 4 && Math.min(...ratios(q)) < 1.85; again++) {
    const next = await sample(n);
    if (next[1] < q[1]) q = next;
  }
  const r = ratios(q);
  if (Math.min(...r) < 1.85) bad++;
  console.log(`| ${n} | ${q[0].toFixed(3)} / ${q[1].toFixed(3)} | ${r.map((v) => `${v.toFixed(2)}${v < 1.85 ? " ✗" : ""}`).join(" | ")} |`);
}
await b.close();
console.log(bad ? `1.85배 아래 ${bad}곳` : "모두 1.85배 위");
process.exit(bad ? 1 : 0);
