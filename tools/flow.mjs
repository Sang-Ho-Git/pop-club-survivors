/**
 * 처음 켠 사람의 차례대로 패드만으로 한 바퀴: 제목 → 고르기 → 첫 판 → 레벨업 → 클리어 → 상점 → 대장 → 쓰러짐 → 결과 → 강화 → 다시.
 * 화면마다 한 장씩 찍고, 초점이 어디에 있는지(보이는지·화면 안인지)와 방향 단추로 간 자취를 적는다.
 *   npm run build:web && node tools/flow.mjs --out 폴더 [--html 다른 빌드.html] [--size 1920x1080] [--lang ko] [--mode reduced|lowfx|cvd]
 * 시계를 옮기고 목표를 채우는 것만 점검 창구(__pop)로 한다. 누르는 것은 모두 패드다. 초점이 없거나 화면 밖이면 종료 코드 1.
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const out = arg("out", "flow-out");
const html = `file://${resolve(arg("html", fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url))))}`;
const [w, h] = arg("size", "1920x1080").split("x").map(Number);
const lang = arg("lang", "ko");
const mode = arg("mode", "");
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "ko-KR", reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
await ctx.addInitScript((m) => {
  window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [window.__pad];
  if (m === "lowfx") localStorage.setItem("pop-club-survivors-effects", "on");
  if (m === "cvd") localStorage.setItem("pop-club-survivors-color-assist", "on");
}, mode);
const p = await ctx.newPage();
let bad = 0;
p.on("pageerror", (e) => (bad++, console.log("✗ 화면 오류", e.message)));
await p.goto(html);
const [A, B, UP, DOWN, LEFT, RIGHT] = [0, 1, 12, 13, 14, 15];
const press = async (k, rest = 260) => {
  await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: true, value: 1 }), k);
  await p.waitForTimeout(90);
  await p.evaluate((i) => (window.__pad.buttons[i] = { pressed: false, value: 0 }), k);
  await p.waitForTimeout(rest);
};
const focus = () =>
  p.evaluate(() => {
    const o = document.querySelector("#overlay");
    if (o.hidden) return { shown: false };
    const e = document.activeElement;
    if (!e || e === document.body) return { shown: true, name: "", ok: false };
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || e.matches(":focus-visible");
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { shown: true, panel: o.querySelector(".panel")?.className ?? "", name: (e.dataset.act || e.dataset.char || "") + "「" + (e.querySelector("strong") ?? e).textContent.trim().slice(0, 18) + "」", ring, inside: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1, over: top === e || e.contains(top), ok: ring && r.top >= -1 && r.bottom <= innerHeight + 1 };
  });
let n = 0;
const shot = async (name) => p.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${name}.png` });
/** 창이 뜬 화면: 초점을 적고, 방향 단추로 한 바퀴 돌아 본 뒤 처음 자리로 돌려놓지는 않는다 */
const see = async (name, walk = []) => {
  await p.waitForTimeout(900);
  const f = await focus();
  await shot(name);
  const path = [];
  for (const k of walk) {
    await press(k, 180);
    const q = await focus();
    path.push(q.name + (q.ok && q.over ? "" : " ✗"));
    if (!q.ok || !q.over) bad++;
  }
  if (f.shown && (!f.ok || !f.over)) bad++;
  console.log(`${f.shown && (!f.ok || !f.over) ? "✗" : "✓"} ${name} · 초점 ${f.shown ? `${f.name}${f.ring ? "" : " 테 없음"}${f.inside ? "" : " 화면 밖"}${f.over ? "" : " 가려짐"}` : "(판)"}${path.length ? ` → ${path.join(" → ")}` : ""}`);
};
/** 초점을 그 단추까지 방향 단추로 옮겨 A (못 가면 실패) */
const goTo = async (sel) => {
  for (let i = 0; i < 40; i++) {
    const d = await p.evaluate((q) => {
      const t = [...document.querySelectorAll(`#overlay ${q}`)].find((e) => e.getClientRects().length && !e.disabled);
      const e = document.activeElement;
      if (!t) return "없음";
      if (t === e) return "왔다";
      const a = e.getBoundingClientRect(), c = t.getBoundingClientRect();
      const dx = (c.left + c.right - a.left - a.right) / 2, dy = (c.top + c.bottom - a.top - a.bottom) / 2;
      if (c.top >= a.bottom - 4) return "D";
      if (c.bottom <= a.top + 4) return "U";
      return Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? "D" : "U") : dx > 0 ? "R" : "L";
    }, sel);
    if (d === "왔다") return press(A, 500);
    if (d === "없음") break;
    await press({ D: DOWN, U: UP, L: LEFT, R: RIGHT }[d], 130);
  }
  bad++;
  console.log(`✗ ${sel}에 방향 단추로 못 갔다 (초점 ${(await focus()).name})`);
  await p.evaluate((q) => document.querySelector(`#overlay ${q}`)?.click(), sel);
  await p.waitForTimeout(400);
};
const panel = () => p.evaluate(() => (document.querySelector("#overlay").hidden ? "" : document.querySelector("#overlay .panel")?.className ?? ""));
const until = async (f, t = 9000) => { for (let i = 0; i < t / 100; i++) { if (f(await panel())) return true; await p.waitForTimeout(100); } return false; };
/** 상점이 뜰 때까지: 그사이 뜨는 창은 A로 */
const toShop = async (first) => {
  for (let i = 0; i < 40; i++) {
    const c = await panel();
    if (/\bshop\b/.test(c) && !/fork/.test(c)) return;
    if (c) { if (!first[c]) { first[c] = 1; await see(`창-${c.replace("panel", "").replace("arrive", "").trim().split(" ")[0] || "고르기"}`); } await press(A, 500); }
    else await p.waitForTimeout(300);
  }
};

await until((c) => /title/.test(c));
await see("제목", [DOWN, DOWN, UP, UP]);
await goTo('[data-act="start"]');
await see("고르기", [DOWN, UP]);
await goTo(".char:not(.locked)");
await p.waitForTimeout(2500);
await see("첫-판");
// 가만히 서 있으면 쓰러진다: 대장까지는 체력을 채워 준다 (쓰러짐은 아래에서 따로)
const care = setInterval(() => p.evaluate(() => window.__pop.heal()).catch(() => {}), 400);
await p.waitForTimeout(6000);
await p.evaluate(() => window.__pop.xp(120));
await until((c) => c !== "");
await see("레벨업", [RIGHT, RIGHT, LEFT]);
await press(A, 600);
await p.evaluate(() => window.__pop.win(true));
await p.waitForTimeout(550);
await shot("클리어");
const first = {};
await toShop(first);
await see("상점", [RIGHT, RIGHT, DOWN, DOWN, UP]);
const stageNow = () => p.evaluate(() => Number(/STAGE (\d+)/.exec(document.querySelector("#hud .stage-tag")?.textContent ?? "")?.[1] ?? 0));
for (let stage = 2; stage <= 5; stage++) {
  // 판에서 막 넘어온 창은 잠깐 A를 받지 않는다 (던지던 연타가 넘어가지 않게)
  await p.waitForTimeout(800);
  await goTo('[data-act="next-stage"]');
  for (let i = 0; i < 40 && ((await stageNow()) !== stage || (await panel())); i++) await p.waitForTimeout(150);
  await p.waitForTimeout(stage === 2 ? 900 : 500);
  if (stage === 2) await see("둘째-판");
  if (stage === 5) break;
  for (let i = 0; i < 20 && (await panel()); i++) await press(A, 400);
  await p.evaluate(() => window.__pop.win(true));
  await p.waitForTimeout(700);
  await toShop(first);
}
await p.waitForTimeout(3200);
await p.evaluate(() => window.__pop.seek(15));
await p.waitForTimeout(1100);
await shot("대장-등장");
await p.waitForTimeout(4500);
for (let i = 0; i < 20 && (await panel()); i++) await press(A, 400);
await p.evaluate(() => (window.__pop.heal(), window.__pop.bossHp(0.52)));
await p.waitForTimeout(600);
await shot("대장");
clearInterval(care);
// 맞아서 쓰러지기를 기다린다 (점검 창구로 쓰러뜨리면 쓰러지는 장면을 건너뛴다)
for (let i = 0; i < 400 && !(await p.evaluate(() => /HP 0\//.test(document.querySelector("#hud .top .bar")?.textContent ?? ""))); i++) await p.waitForTimeout(100);
await p.waitForTimeout(250);
await shot("쓰러짐");
await until((c) => /result/.test(c), 12000);
await p.waitForTimeout(2600);
await see("결과", [DOWN, RIGHT, LEFT, UP]);
await goTo('[data-act="meta"]');
await see("강화", [DOWN, RIGHT, DOWN, LEFT, UP]);
await goTo(".node.buy, .node.pick");
await see("강화-산-뒤");
await press(B, 700);
await see("돌아옴", [DOWN, UP]);
if (/title/.test(await panel())) { await goTo('[data-act="start"]'); await see("고르기-다시", [RIGHT]); await goTo(".char:not(.locked)"); } else await press(A, 600);
await p.waitForTimeout(2200);
await see("다시");
await b.close();
console.log(bad ? `문제 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
