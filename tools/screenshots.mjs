/**
 * 스팀 상점용 스크린샷: 웹 빌드를 1920×1080으로 열어 자동 플레이 장면을 찍는다.
 *   node tools/screenshots.mjs [--lang ko|en] [--only early,card,select] [--out 폴더] [--save tools/saves/meta2500.json]
 * --lang en은 영어 화면으로 찍어 assets/store/screenshots-en/에 남긴다.
 * 장면마다 한 장을 상점에 올리는 이름(01-early …)으로 남긴다. 상점에 안 넣는 장면(evolve·shop·meta·dex)은 --only로 부를 때만 찍는다.
 * 장면이 무엇을 보여 주는지는 아래 SCENES의 show와 assets/store/README.md의 '장면 목록'.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findBest, freezeClock, seedRandom, skip } from "./shot-clock.mjs";

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const lang = arg("lang", "ko");
const locale = lang === "en" ? "en-US" : "ko-KR";
const out = arg("out", lang === "en" ? "assets/store/screenshots-en" : "assets/store/screenshots");
const only = arg("only", "").split(",").filter(Boolean);
const wanted = (name) => only.length === 0 || only.includes(name);
const save = readFileSync(arg("save", "tools/saves/meta2500.json"), "utf8");
const page = fileURLToPath(new URL("../dist/pop-shepherd.html", import.meta.url));
mkdirSync(out, { recursive: true });

const characters = Object.keys(JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8")));
// 메뉴 장면용: 캐릭터가 모두 열리고 기록이 쌓인 세이브
const full = JSON.parse(save);
full.unlocked = characters;
full.wins = Math.max(4, full.wins ?? 0);
full.bestStage = 15;
full.endlessBest = 31;
full.guides = characters;
full.coins = 900;
// 도감·선택 화면이 비어 보이지 않게 친구마다 다른 기록을 얹는다
full.characters = Object.fromEntries(characters.map((id, i) => [id, { runs: 3 + (i % 4), wins: i % 3 === 2 ? 0 : 1 + (i % 2), bestStage: i % 3 === 2 ? 9 + (i % 5) : 15, ...(i % 4 === 0 ? { endlessBest: 18 + i } : {}) }]));
full.feats = { ...full.feats, hardWinners: characters.filter((_, i) => i % 5 === 0) };
full.weekly = { history: [{ date: "2026-12-14", reached: 15, won: true, time: 1620, pops: 6200, character: "olly" }], stamps: [2, 2, 1] };

// 주간 도전: 이번 주에 12스테이지까지 간 기록이 있어 동·은 도장을 받은 상태
const monday = ((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))(new Date());
const thisWeek = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
const weeklyDone = { ...full, weekly: { history: [{ date: thisWeek, reached: 12, won: false, time: 1310, pops: 5400, character: "olly" }, ...full.weekly.history], stamps: [3, 3, 1] } };

const weak = JSON.stringify({ ...JSON.parse(save), meta: {}, coins: 0 });

const hidden = () => document.querySelector("#overlay")?.hidden === true;
const press = (p, re) => p.locator("#overlay button", { hasText: re }).first().click();
/**
 * 지금 스테이지를 끝내고, 열리는 창을 넘긴 뒤 stop이 참이 되면 멈춘다. 대장 판은 __pop.win(), 버티기 판은 시간만 끝으로 보낸다
 * (win은 체력을 크게 올려 화면에 그대로 보인다).
 */
const advance = async (p, stop, boss = false) => {
  await p.evaluate((b) => (b ? window.__pop.win() : window.__pop.seek(-0.3)), boss);
  await p.waitForSelector("#overlay:not([hidden])", { timeout: 30000 });
  for (let i = 0; i < 80; i++) {
    await p.waitForTimeout(450);
    if (await p.evaluate(stop)) return true;
    if (!(await p.evaluate(hidden)))
      await p.evaluate(() => {
        const bs = [...document.querySelectorAll("#overlay button")].filter((x) => !x.disabled);
        (bs.find((x) => /스테이지 \d+로|To stage|정비 상점으로|To the pit|상자 열기|Open/.test(x.innerText)) ?? bs[0])?.click();
      });
  }
  return false;
};
/**
 * 판 장면: 시계를 손으로 넘기며 (화면 안 방울 수 × 방금 0.5초의 팝 수)가 가장 큰 순간을 한 장 남긴다 (shot-clock.mjs).
 * 난수를 고정해 ko·en이 같은 순간이 된다. keep은 무기를 그만큼만 남겨 방울이 쌓이게 한다.
 */
const dense = ({ keep = 3, from = 5, secs = 90, ok, score } = {}) => async (p, shot) => {
  await skip(p, 1000);
  await p.evaluate((n) => window.__pop.keep(n), keep);
  // 띠 배너·초읽기 숫자는 빼고, 주인공이 화면 가운데 둘레에 있는 순간만. 기본 점수는 주인공 곁이 빌수록 높다
  const rate = score ?? ((v, pops) => (v.on * (pops + 1)) / (1 + v.near));
  const best = await findBest(p, { from, secs, score: rate, ok: (v) => !v.banner && (v.boss || v.left > 6) && Math.abs(v.hx - 0.5) < 0.3 && Math.abs(v.hy - 0.5) < 0.3 && (!ok || ok(v)), on: () => shot() });
  if (!best) throw new Error("조건에 맞는 순간이 없다");
  console.log(`  ${shot.scene}: 방울 ${best.on} · 0.5초 팝 ${best.pops} · 곁 ${best.near} · ${best.at.toFixed(1)}초${best.sand ? ` · 모래 ${best.sand}(${best.scolors}색)` : ""}${best.boss ? ` · 대장 (${best.bx.toFixed(2)}, ${best.by.toFixed(2)}) 체력 ${Math.round(best.bhp * 100)}%` : ""}`);
};
const still = async (p, shot) => {
  await p.mouse.move(2, 2);
  await p.waitForTimeout(900);
  await shot();
};

/** 장면: 파일 이름(상점 차례), 무엇을 보여 주는가, 주소 해시, 쓸 세이브, 찍는 방법. extra는 상점에 안 넣는 것 (--only로 부를 때만) */
const SCENES = [
  // 판 장면은 영구 강화 없는 세이브 + -god(쓰러지지 않는다)으로 방울이 쌓이게 하고, 시드를 고정해 고른다. 첫 장은 보통 난이도
  { name: "early", file: "01-early", show: "방울 떼와 색 공의 연쇄 (몽글, 9스테이지, 보통 난이도)", hash: "auto-olly-s9-god-ccherry", save: weak, seed: 5, run: dense({ keep: 2, secs: 115, ok: (v) => !v.hit && v.overlap === 0 && v.on >= 45, score: (v, pops) => (v.on * (pops + 1) * (pops + 1) * (v.glow > 0.2 ? 4 : 1)) / (1 + v.near) }) },
  { name: "cushion", file: "02-cushion", show: "당구처럼 쿠션으로 각 재기 (통통, 12스테이지)", hash: "auto-cue-s12-god-hard", save: weak, seed: 5, run: dense({ secs: 100 }) },
  { name: "endless", file: "03-endless", show: "끝없는 밤 30스테이지의 보라색 한밤", hash: "auto-olly-endless-s30-god", save: weak, seed: 5, run: dense({ keep: 3, secs: 70 }) },
  { name: "late", file: "04-late", show: "방울이 가득한 후반의 연쇄 (몽글, 12스테이지)", hash: "auto-olly-s12-god-hard-ccherry", save: weak, seed: 9, run: dense({ secs: 120, ok: (v) => !v.hit && v.near <= 1 }) },
  { name: "boss10", file: "05-boss-moon", show: "보름달 방울 대장전 (몽글)", hash: "auto-olly-s10-god-hard", save: weak, seed: 5, run: dense({ keep: 1, from: 40, secs: 260, ok: (v) => v.boss && v.warn >= 7 && v.on >= 40, score: (v, pops) => v.on * (pops + 1) * (v.warn >= 9 ? 2 : 1) * (Math.abs(v.bx - 0.5) < 0.2 && v.by > 0.3 && v.by < 0.65 ? 4 : 1) }) },
  { name: "select", file: "06-select", show: "스무 친구를 고르는 화면 (10×2)", hash: "", save: full, run: async (p, shot) => { await press(p, /^(시작|Play)$/); await p.mouse.move(2, 2); await p.locator(".char").nth(16).focus(); await still(p, shot); } },
  // 대장이 가운데 위, 체력이 절반 아래, 방울이 많을 때
  { name: "boss15", file: "07-boss-rainbow", show: "마지막 대장 무지개 대왕", hash: "auto-olly-s15-god-hard", save: weak, seed: 5, run: dense({ keep: 2, from: 20, secs: 200, ok: (v) => v.boss && v.overlap === 0, score: (v, pops) => v.on * v.on * (pops + 1) * (v.bhp < 0.5 ? 2 : 1) * (v.by < 0.45 && Math.abs(v.bx - 0.5) < 0.25 && v.hy > v.by ? 3 : 1) }) },
  // 느긋: 자석 막대사탕 없이(무기 둘), 모래 자리가 가운데이고 색이 섞여 쌓였을 때
  { name: "newhero", file: "08-newhero", show: "새 친구 느긋의 모래 자리에 방울이 쌓인다", hash: "auto-sand-s12-god-hard-ccherry", save: weak, seed: 5, run: dense({ keep: 2, secs: 200, ok: (v) => v.sand >= 12 && v.texts <= 2, score: (v) => (v.sand * 10 + v.on) * (v.scolors >= 3 ? 3 : 1) * (Math.abs(v.sx - 0.5) < 0.2 && Math.abs(v.sy - 0.5) < 0.2 ? 4 : 1) }) },
  {
    // 새 무기나 갈래가 섞인 카드가 나올 때까지 고른다
    name: "card", file: "09-card", show: "레벨업 카드 셋 중 하나", hash: "stage3-olly", seed: 5,
    run: async (p, shot) => {
      await skip(p, 25000);
      await p.evaluate(() => window.__pop.xp(600));
      for (let i = 0; i < 400; i++) {
        await skip(p, 100);
        if (!(await p.locator("#overlay button.card").count())) {
          if (i % 40 === 39) await p.evaluate(() => window.__pop.xp(600));
          continue;
        }
        if (await p.evaluate(() => /새 무기|New weapon|갈래|path/i.test(document.querySelector("#overlay").innerText))) break;
        await p.locator("#overlay button.card").first().click();
      }
      await skip(p, 1000);
      await still(p, shot);
    },
  },
  {
    name: "fork", file: "10-fork", show: "대장을 잡은 뒤의 갈림길", hash: "auto-olly-x4-s5-holdfork-god",
    run: async (p, shot) => {
      await p.waitForTimeout(2500);
      await p.evaluate(() => window.__pop.win(true));
      await p.waitForSelector("button[data-fork]", { timeout: 60000 });
      await still(p, shot);
    },
  },
  {
    name: "result", file: "11-result", show: "15스테이지를 끝까지 지킨 결과 화면", hash: "auto-rec-x8-human",
    run: async (p, shot) => {
      // 숫자가 진짜인 화면이어야 해서 자동 플레이가 한 판을 다 하게 둔다 (몇 분 걸린다)
      await press(p, /^(시작|Play)$/);
      await p.locator(".char:not(.locked)").nth(2).click();
      await p.waitForSelector(".result-head", { timeout: 900_000 });
      if (!(await p.evaluate(() => /15\/15/.test(document.querySelector("#overlay").innerText)))) throw new Error("완주하지 못한 판");
      await p.waitForTimeout(2500);
      await still(p, shot);
    },
  },
  { name: "weekly", file: "12-weekly", show: "주간 도전과 동·은·금 도장 (동·은을 받은 주)", hash: "", save: weeklyDone, run: async (p, shot) => { await press(p, /^(주간 도전|Weekly Challenge)$/); await still(p, shot); } },
  // -cdark: 소동 '깜깜 시간'. 불이 꺼지고 방울만 빛나는 것이 그림 한 장으로 읽힌다 (둘러싸기 고리·줄 행진은 화면에서 모양이 안 보였다)
  { name: "commotion", file: "13-commotion", show: "판 중간의 소동 (깜깜 시간)", hash: "auto-olly-s12-god-hard-cdark", save: weak, seed: 9, run: dense({ secs: 110, ok: (v) => v.uproar && !v.hit }) },
  {
    name: "evolve", extra: true, show: "상자에서 무기 진화", hash: "stage9-olly",
    run: async (p, shot) => {
      await p.waitForTimeout(2000);
      await p.evaluate(() => {
        window.__pop.hold("elite");
        window.__pop.seek(-0.5);
      });
      await p.waitForSelector("#overlay button", { timeout: 20000 });
      await p.waitForTimeout(500);
      await press(p, /상자 열기|Open chest/);
      await p.mouse.move(2, 2);
      await p.waitForTimeout(700);
      await shot();
    },
  },
  {
    name: "shop", extra: true, show: "스테이지 사이 정비 상점", hash: "stage8-olly",
    run: async (p, shot) => {
      await p.waitForTimeout(2000);
      await advance(p, () => !!document.querySelector(".panel.shop .cards"));
      await still(p, shot);
    },
  },
  { name: "meta", extra: true, show: "캐릭터별 영구 강화", hash: "", save: full, run: async (p, shot) => { await press(p, /^(영구 강화|Upgrades)/); await still(p, shot); } },
  { name: "dex", extra: true, show: "도감: 스무 친구의 기록과 짝 과제", hash: "", save: full, run: async (p, shot) => { await press(p, /도감|Collection/); await still(p, shot); } },
];

const browser = await chromium.launch();
const queue = SCENES.filter((x) => (only.length === 0 ? !x.extra : only.includes(x.name)));
const worker = async () => {
  for (;;) {
    const s = queue.shift();
    if (!s) return;
    const ctx = await browser.newContext({ locale, viewport: { width: 1920, height: 1080 } });
    await ctx.addInitScript((data) => {
      if (!sessionStorage.getItem("seeded")) localStorage.setItem("pop-shepherd-save-v1", data);
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("pop-shepherd-hints-seen", "3");
    }, s.save ? (typeof s.save === "string" ? s.save : JSON.stringify(s.save)) : save);
    if (s.seed !== undefined) await seedRandom(ctx, s.seed);
    const p = await ctx.newPage();
    if (s.seed !== undefined) await freezeClock(p);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let n = 0;
    // 장면마다 한 장. 상점에 올리는 이름 그대로 쓰고, 더 좋은 순간이 오면 덮어쓴다
    const shot = () => ((n = 1), p.screenshot({ path: `${out}/${s.file ?? s.name}.jpg`, type: "jpeg", quality: 92 }));
    shot.scene = s.name;
    try {
      await p.goto(`file://${page}${s.hash ? `#${s.hash}` : ""}`);
      if (s.seed === undefined) await p.waitForTimeout(1000);
      await s.run(p, shot);
    } catch (e) {
      errors.push(String(e.message).split("\n")[0]);
    }
    console.log(s.name, n, errors.length ? `· ${errors[0]}` : "");
    await ctx.close();
  }
};
await Promise.all([worker(), worker(), worker()]);
console.log("끝");
await browser.close();
