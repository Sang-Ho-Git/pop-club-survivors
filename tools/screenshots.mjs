/**
 * 스팀 상점용 스크린샷: 웹 빌드를 1920×1080으로 열어 자동 플레이 장면을 찍는다.
 *   node tools/screenshots.mjs [--lang ko|en] [--only early,card,select] [--out 폴더] [--save tools/saves/meta2500.json]
 * --lang en은 영어 화면으로 찍어 assets/store/screenshots-en/에 남긴다.
 * 장면마다 여러 장을 찍어 <이름>-1.jpg … 로 남긴다. 그중 좋은 것을 골라 쓴다 (고른 것만 저장소에 둔다).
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
  const best = await findBest(p, { from, secs, ...(score ? { score } : {}), ok: (v) => !v.banner && (v.boss || v.left > 6) && Math.abs(v.hx - 0.5) < 0.3 && Math.abs(v.hy - 0.5) < 0.3 && (!ok || ok(v)), on: () => shot(true) });
  if (!best) throw new Error("조건에 맞는 순간이 없다");
  console.log(`  ${shot.scene}: 방울 ${best.on} · 0.5초 팝 ${best.pops} · ${best.at.toFixed(1)}초${best.sand ? ` · 모래 자리 ${best.sand}` : ""}`);
};
const still = async (p, shot) => {
  await p.mouse.move(2, 2);
  await p.waitForTimeout(900);
  await shot();
};

/** 장면: 파일 이름, 무엇을 보여 주는가, 주소 해시, 쓸 세이브, 찍는 방법 */
const weak = JSON.stringify({ ...JSON.parse(save), meta: {}, coins: 0 });

const SCENES = [
  // 판 장면은 영구 강화 없는 세이브 + 하드로 방울이 쌓이게 하고(-god이라 쓰러지지 않는다), 시드를 고정해 고른다
  { name: "early", show: "방울 떼와 색 공의 연쇄 (몽글, 6스테이지)", hash: "auto-olly-s6-god-hard-ccherry", save: weak, seed: 5, run: dense({ keep: 2, secs: 100 }) },
  { name: "cushion", show: "당구처럼 쿠션으로 각 재기 (통통, 12스테이지)", hash: "auto-cue-s12-god-hard", save: weak, seed: 5, run: dense({ secs: 100 }) },
  { name: "late", show: "방울이 가득한 후반의 연쇄 (몽글, 12스테이지)", hash: "auto-olly-s12-god-hard-ccherry", save: weak, seed: 9, run: dense({ secs: 120 }) },
  // 느긋: 모래 자리에 쌓인 방울이 많고 주인공이 화면 가운데에 있을 때
  { name: "newhero", show: "새 친구 느긋의 모래 자리에 방울이 쌓인다", hash: "auto-sand-s12-god-hard-ccherry", save: weak, seed: 5, run: dense({ secs: 150, ok: (v) => v.sand >= 10 && Math.abs(v.hx - 0.5) < 0.17 && Math.abs(v.hy - 0.5) < 0.17 && v.texts <= 1, score: (v) => v.sand * 10 + v.on }) },
  { name: "boss10", show: "보름달 방울 대장전 (몽글)", hash: "auto-olly-s10-god-hard", save: weak, seed: 5, run: dense({ keep: 2, from: 90, secs: 80, ok: (v) => v.boss && !v.banner }) },
  { name: "boss15", show: "마지막 대장 무지개 대왕", hash: "auto-olly-s15-god-hard", save: weak, seed: 5, run: dense({ keep: 2, from: 20, secs: 100, ok: (v) => v.boss && !v.banner && v.overlap === 0 }) },
  { name: "card", show: "레벨업 카드 셋 중 하나", hash: "stage6-cue", seed: 5, run: async (p, shot) => {
    await skip(p, 5000);
    await p.evaluate(() => window.__pop.xp(600));
    for (let i = 0; i < 100 && !(await p.locator("#overlay button.card").count()); i++) await skip(p, 100);
    await skip(p, 1000);
    await still(p, shot);
  } },
  { name: "endless", show: "끝없는 밤 30스테이지의 보라색 한밤", hash: "auto-olly-endless-s30-god", save: weak, seed: 5, run: dense({ keep: 3, secs: 70, ok: (v) => !v.banner }) },
  // -cring: 두 언어에서 같은 소동(둘러싸기). 예고 띠가 걷힌 직후, 고리가 주인공을 감싼 순간
  {
    name: "commotion", show: "판 중간의 소동 (둘러싸기)", hash: "auto-olly-s6-god-hard-cring", save: weak, seed: 2,
    run: async (p, shot) => {
      await skip(p, 1000);
      await p.evaluate(() => window.__pop.keep(1));
      // 판이 아직 빈 때로 당겨야 고리가 또렷하다
      await p.evaluate(() => window.__pop.seek(Math.round(110 * 0.55) - 1));
      for (let i = 0; i < 200; i++) {
        await skip(p, 100);
        const v = await p.evaluate(() => window.__pop.shot);
        if (v.uproar && !v.banner) {
          console.log(`  commotion: 방울 ${v.on}`);
          // 주인공이 깜박이는 순간도 있어 몇 장 남겨 고른다
          for (let k = 0; k < 4; k++) {
            await shot();
            await skip(p, 300);
          }
          return;
        }
      }
      throw new Error("소동이 오지 않았다");
    },
  },
  {
    name: "fork", show: "대장을 잡은 뒤의 갈림길", hash: "auto-olly-x4-s5-holdfork",
    run: async (p, shot) => {
      await p.waitForTimeout(2500);
      await p.evaluate(() => window.__pop.win());
      await p.waitForSelector("button[data-fork]", { timeout: 60000 });
      await still(p, shot);
    },
  },
  {
    name: "evolve", show: "상자에서 무기 진화", hash: "stage9-olly",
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
    name: "shop", show: "스테이지 사이 정비 상점", hash: "stage8-olly",
    run: async (p, shot) => {
      await p.waitForTimeout(2000);
      await advance(p, () => !!document.querySelector(".panel.shop .cards"));
      await still(p, shot);
    },
  },
  {
    name: "result", show: "15스테이지를 끝까지 지킨 결과 화면", hash: "auto-rec-x8-human",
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
  { name: "select", show: "스무 친구를 고르는 화면 (10×2)", hash: "", save: full, run: async (p, shot) => { await press(p, /^(시작|Play)$/); await p.mouse.move(2, 2); await p.locator(".char").nth(16).focus(); await still(p, shot); } },
  { name: "meta", show: "캐릭터별 영구 강화", hash: "", save: full, run: async (p, shot) => { await press(p, /^(영구 강화|Upgrades)/); await still(p, shot); } },
  { name: "dex", show: "도감: 스무 친구의 기록과 짝 과제", hash: "", save: full, run: async (p, shot) => { await press(p, /도감|Collection/); await still(p, shot); } },
  { name: "weekly", show: "주간 도전과 동·은·금 도장", hash: "", save: full, run: async (p, shot) => { await press(p, /^(주간 도전|Weekly Challenge)$/); await still(p, shot); } },
];

const browser = await chromium.launch();
const queue = SCENES.filter((x) => wanted(x.name));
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
    // 고른 순간을 덮어쓰는 장면은 shot(true)
    const shot = (replace = false) => p.screenshot({ path: `${out}/${s.name}-${replace ? (n = 1) : ++n}.jpg`, type: "jpeg", quality: 92 });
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
