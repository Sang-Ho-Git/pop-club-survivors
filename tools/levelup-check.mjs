/**
 * 레벨업 창(그 앞의 0.15초 멈춤 포함)이 다른 순간과 겹쳐도 판이 멈춘 채 남거나 카드가 두 번 뜨지 않는지, 실시간 30가지.
 *   npm run build:web && node tools/levelup-check.mjs
 * 24가지: 오르는 레벨 1·3·6 × 겹치는 일(없음, 스테이지 클리어, 쓰러짐, Esc, 다른 창, 고르기 키, 이동 키를 누른 채, 효과 줄이기)
 * 6가지: 봇이 대장 스테이지(5·10·15)를 x4로 끝까지 (대장을 터뜨리는 순간의 레벨업)
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const url = new URL("../dist/pop-club-survivors.html", import.meta.url).href;
const save = JSON.stringify({ ...JSON.parse(readFileSync(new URL("saves/meta2500.json", import.meta.url), "utf8")), lang: "ko", runs: 20, wins: 5 });
const browser = await chromium.launch();
let bad = 0;

async function open(hash = "", effects = "") {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await ctx.addInitScript(([s, fx]) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    if (fx) localStorage.setItem("pop-club-survivors-effects", fx);
    // 레벨업 카드 창이 새로 뜬 횟수를 센다. 갈래 고르기 창도 같은 카드를 쓰지만(data-kind="branch") 레벨을 쓰지 않으니 따로 적는다
    window.__cards = 0;
    window.__branches = [];
    let last = null;
    let lastBranch = null;
    let left = -1;
    new MutationObserver(() => {
      const el = document.querySelector('#overlay:not([hidden]) .card[data-kind]:not([data-kind="branch"])')?.parentElement ?? null;
      // '다시 뽑기'(R)는 같은 레벨의 창을 새로 그린다: 남은 횟수가 줄었으면 새 창으로 세지 않는다 (바쁜 컴퓨터에서는 창이 뜬 뒤에 R이 닿았다)
      const now = el ? Number(/\d+/.exec(document.querySelector("#overlay .redraw small")?.textContent ?? "")?.[0] ?? -1) : left;
      if (el && el !== last && !(last && now >= 0 && now < left)) window.__cards++;
      left = now;
      last = el;
      const branch = document.querySelector('#overlay:not([hidden]) .card[data-kind="branch"]')?.parentElement ?? null;
      // 어느 무기의 갈래 창인지: 창의 작은 설명 줄
      if (branch && branch !== lastBranch) window.__branches.push(document.querySelector("#overlay .panel p")?.textContent ?? "");
      lastBranch = branch;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  }, [save, effects]);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await p.goto(`${url}${hash}`);
  await p.waitForTimeout(700);
  return { ctx, p, errors };
}

const state = (p) =>
  p.evaluate(() => {
    const k = window.__pop.peek();
    const o = document.querySelector("#overlay");
    return { screen: k.screen, paused: k.paused, time: k.time ?? 0, y: k.y ?? 0, lv: Number(/Lv(\d+)/.exec(document.querySelector("#hud").textContent)?.[1] ?? 0), card: !o.hidden && !!o.querySelector(".card[data-kind], button[data-act='branch']"), open: !o.hidden, cards: window.__cards, branches: window.__branches };
  });
/** 카드 창이면 첫 카드(갈래면 첫 갈래)를 누른다 */
const pick = (p) => p.evaluate(() => (document.querySelector("#overlay .card[data-kind]") ?? document.querySelector("#overlay button[data-act='branch']") ?? document.querySelector("#overlay button[data-key='1']"))?.click());

const WHAT = ["없음", "클리어", "쓰러짐", "Esc", "다른 창", "고르기 키", "이동 키", "효과 줄이기"];
const results = [];
async function manual(levels, what) {
  const { ctx, p, errors } = await open("", what === "효과 줄이기" ? "on" : "");
  await p.locator('#overlay [data-act="start"]').click();
  await p.locator('#overlay [data-char="olly"]').click();
  await p.waitForTimeout(1200);
  const before = await state(p);
  if (what === "이동 키") await p.keyboard.down("KeyS");
  // 경험치를 넣고, 바로 터지는 장면을 깔아 다음 틱에 레벨이 오르게 한다
  await p.evaluate(
    ([n, how]) => {
      // 그 레벨까지의 누적 경험치(levelup.ts xpTotalFor)를 조금 넘게
      const need = { 1: 90, 3: 260, 6: 550 }[n];
      window.__pop.heal();
      window.__pop.xp(need);
      window.__pop.chainScene("chain");
      window.__pop.thaw();
      if (how === "클리어") window.__pop.win();
      if (how === "쓰러짐") window.__pop.fall();
    },
    [levels, what],
  );
  // 빛 고리가 보이는 0.15초 안(또는 연쇄를 기다리는 동안)에 누른다
  await p.waitForTimeout(60);
  if (what === "Esc") await p.keyboard.press("Escape");
  if (what === "다른 창") await p.evaluate(() => dispatchEvent(new Event("blur")));
  if (what === "고르기 키") for (const k of ["Digit1", "Space", "Enter", "KeyR", "KeyF"]) await p.keyboard.press(k);
  const problems = [];
  let peakCards = 0;
  let branches = [];
  let ended = "";
  const began = Date.now();
  let quiet = 0;
  let last = await state(p);
  while (Date.now() - began < 40000) {
    await p.waitForTimeout(400);
    const s = await state(p);
    peakCards = Math.max(peakCards, s.cards);
    branches = s.branches;
    if (s.screen === "result") {
      ended = "결과";
      break;
    }
    if (s.screen === "shop" && (await p.locator('#overlay [data-act="next-stage"]').count())) {
      ended = "정비";
      break;
    }
    if (s.paused) {
      await p.evaluate(() => document.querySelector("#overlay [data-act='resume']")?.click());
      continue;
    }
    if (s.card) {
      quiet = 0;
      await pick(p);
      continue;
    }
    if (s.open) {
      // 상자 등 클리어 뒤의 창
      await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((b) => !b.disabled)?.click());
      continue;
    }
    // 판: 시간이 흐르고 카드가 더 안 뜨면 끝
    if (s.time > last.time + 0.1 || (what === "클리어" && s.time !== last.time)) quiet++;
    else quiet = 0;
    last = s;
    if (quiet >= 6 && what !== "클리어" && what !== "쓰러짐") {
      ended = "판";
      break;
    }
  }
  if (what === "이동 키") {
    // 아래로 걷는다 (깔아 둔 장면의 방울은 주인공 위쪽에 있다). 경기장(높이 1080) 아래 벽에 닿았으면 멈추는 것이 맞다
    const a = (await state(p)).y;
    await p.waitForTimeout(500);
    const b = (await state(p)).y;
    if (!(b - a > 20) && !(b > 1020)) problems.push(`고른 뒤 걷지 않음 (${a.toFixed(0)} → ${b.toFixed(0)})`);
    await p.keyboard.up("KeyS");
  }
  const after = await state(p);
  if (!ended) problems.push(`멈춘 채 남음 ${JSON.stringify(after)}`);
  const gained = after.lv - before.lv;
  // 레벨 하나에 카드 창 하나 (상자 창이 더 있을 수 있다: 클리어). 갈래 창은 무기마다 한 번
  if (ended === "판" && peakCards !== gained) problems.push(`오른 레벨 ${gained}인데 카드 창 ${peakCards}번`);
  if (new Set(branches).size !== branches.length) problems.push(`같은 갈래 창이 두 번: ${branches.join(", ")}`);
  if (ended === "판" && gained < 1) problems.push("레벨이 오르지 않음");
  if (what === "쓰러짐" && ended !== "결과") problems.push(`쓰러졌는데 ${ended || "안 끝남"}`);
  if (what === "클리어" && ended !== "정비") problems.push(`클리어했는데 ${ended || "안 끝남"}`);
  problems.push(...errors);
  results.push({ name: `레벨 ${levels} · ${what}`, ok: problems.length === 0, info: `${ended} · +${gained}레벨 · 카드 창 ${peakCards}${branches.length ? ` · 갈래 창 ${branches.length}` : ""}`, problems });
  await ctx.close();
}

async function boss(stage, char) {
  const { ctx, p, errors } = await open(`#auto-${char}-s${stage}-god-x4-nonews`);
  const problems = [];
  const began = Date.now();
  let lastKey = "";
  let since = Date.now();
  let ended = "";
  while (Date.now() - began < 240000) {
    await p.waitForTimeout(500);
    const s = await state(p);
    if (s.screen === "shop" || s.screen === "result") {
      ended = s.screen;
      break;
    }
    const key = `${s.time.toFixed(1)}|${s.cards}|${s.open}`;
    if (key !== lastKey) {
      lastKey = key;
      since = Date.now();
    } else if (Date.now() - since > 20000) {
      problems.push(`20초 멈춤 ${JSON.stringify(s)}`);
      break;
    }
  }
  if (!ended && !problems.length) problems.push("4분 안에 대장 스테이지가 끝나지 않음");
  problems.push(...errors);
  const s = await state(p);
  results.push({ name: `대장 ${stage}스테이지 · ${char}`, ok: problems.length === 0, info: `${ended} · 카드 창 ${s.cards}`, problems });
  await ctx.close();
}

const jobs = [...[1, 3, 6].flatMap((n) => WHAT.map((w) => () => manual(n, w))), ...[5, 10, 15].flatMap((s) => ["olly", "cue"].map((c) => () => boss(s, c)))];
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  }),
);
for (const r of results.sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }))) {
  if (!r.ok) bad++;
  console.log(`${r.ok ? "✓" : "✗"} ${r.name} (${r.info})${r.ok ? "" : ` · ${r.problems.slice(0, 3).join(" / ").slice(0, 300)}`}`);
}
await browser.close();
console.log(bad ? `문제 ${bad}개 / ${results.length}` : `모두 통과 (${results.length}가지)`);
process.exit(bad ? 1 : 0);
