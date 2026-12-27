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
/** 판 장면: 조건이 맞을 때마다 count장 */
const frames = (cond, start, count = 4, gap = 4) => async (p, shot) => {
  await p.waitForTimeout(start * 1000);
  const until = Date.now() + 120_000;
  for (let n = 0; Date.now() < until && n < count; ) {
    const ok = await p.evaluate((c) => {
      const o = document.querySelector("#overlay");
      if (c === "card") return !!o && !o.hidden && !!o.querySelector("button.card[data-key]") && !o.querySelector(".panel.shop, button[data-fork]");
      if (!o || !o.hidden) return false;
      return c === "boss" ? !!window.__pop?.boss : true;
    }, cond);
    if (ok) {
      n++;
      await shot();
      await p.waitForTimeout(Math.max(gap, 2.5) * 1000);
    } else await p.waitForTimeout(cond === "card" ? 60 : 500);
  }
};
const still = async (p, shot) => {
  await p.mouse.move(2, 2);
  await p.waitForTimeout(900);
  await shot();
};

/** 장면: 파일 이름, 무엇을 보여 주는가, 주소 해시, 쓸 세이브, 찍는 방법 */
const SCENES = [
  { name: "early", show: "첫 방울 터뜨리기: 색 공과 연쇄 (몽글)", hash: "auto-olly-x2-s3", run: frames("play", 20) },
  { name: "cushion", show: "당구처럼 쿠션으로 각 재기 (통통, 8스테이지)", hash: "auto-cue-x2-s8", run: frames("play", 18) },
  { name: "late", show: "후반의 꽉 찬 화면과 진화 무기 (알록, 13스테이지)", hash: "auto-pale-x2-s13", run: frames("play", 18) },
  { name: "newhero", show: "새 친구의 다른 놀이 (넘실의 잔물결)", hash: "auto-wave-x2-s9", run: frames("play", 30) },
  { name: "boss10", show: "보름달 방울 대장전 (몽글)", hash: "auto-olly-x2-s10", run: frames("boss", 24, 4, 5) },
  { name: "boss15", show: "마지막 대장 무지개 대왕", hash: "auto-olly-x2-s15", run: frames("boss", 20, 4, 5) },
  { name: "card", show: "레벨업 카드 셋 중 하나", hash: "stage6-cue", run: async (p, shot) => {
    await p.waitForTimeout(5000);
    await p.evaluate(() => window.__pop.xp(600));
    await p.waitForSelector("#overlay button.card", { timeout: 20000 });
    await still(p, shot);
  } },
  { name: "endless", show: "끝없는 밤 30스테이지의 보라색 한밤", hash: "auto-olly-x2-endless-s30", run: frames("play", 16) },
  {
    name: "commotion", show: "판 중간의 소동 (깜깜 시간이나 둘러싸기)", hash: "auto-olly-x1-s9",
    run: async (p, shot) => {
      // 종류는 판 시드로 정해지니 원하는 것이 나올 때까지 다시 연다
      for (let i = 0; i < 24; i++) {
        await p.waitForTimeout(1500);
        await p.evaluate(() => window.__pop.seek(Math.round(120 * 0.55) - 1));
        // 예고 띠는 2.6초만 뜨니 소동이 적히는 대로 곧바로 찍는다
        let found = "";
        for (let k = 0; k < 40 && !found; k++) {
          await p.waitForTimeout(100);
          found = await p.evaluate(() => window.__pop.log.find((x) => /^소동 /.test(x)) ?? "");
        }
        if (/깜깜|둘러싸기/.test(found)) {
          await p.waitForTimeout(150);
          await shot();
          for (const gap of [700, 3000]) {
            await p.waitForTimeout(gap);
            await shot();
          }
          return;
        }
        await p.reload();
      }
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
  { name: "select", show: "열여덟 친구를 고르는 화면 (9×2)", hash: "", save: full, run: async (p, shot) => { await press(p, /^(시작|Play)$/); await p.mouse.move(2, 2); await p.locator(".char").nth(16).focus(); await still(p, shot); } },
  { name: "meta", show: "캐릭터별 영구 강화", hash: "", save: full, run: async (p, shot) => { await press(p, /^(영구 강화|Upgrades)/); await still(p, shot); } },
  { name: "dex", show: "도감: 열여덟 친구의 기록과 짝 과제", hash: "", save: full, run: async (p, shot) => { await press(p, /도감|Collection/); await still(p, shot); } },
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
    }, s.save ? JSON.stringify(s.save) : save);
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let n = 0;
    const shot = () => p.screenshot({ path: `${out}/${s.name}-${++n}.jpg`, type: "jpeg", quality: 92 });
    try {
      await p.goto(`file://${page}${s.hash ? `#${s.hash}` : ""}`);
      await p.waitForTimeout(1000);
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
