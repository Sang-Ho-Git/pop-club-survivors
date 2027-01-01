/**
 * 스팀 상점용 스크린샷: 웹 빌드를 1920×1080으로 열어 자동 플레이 장면을 찍는다.
 *   node tools/screenshots.mjs [--lang ko|en] [--only early,card,select] [--out 폴더] [--save tools/saves/meta2500.json]
 * --lang en은 영어 화면으로 찍어 assets/store/screenshots-en/에 남긴다.
 * 장면마다 한 장을 상점에 올리는 이름(01-early …)으로 남긴다. 상점에 안 넣는 장면(evolve·shop·dex)은 --only로 부를 때만 찍는다.
 * 장면이 무엇을 보여 주는지는 아래 SCENES의 show와 assets/store/README.md의 '장면 목록'.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
const page = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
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
full.characters = Object.fromEntries(characters.map((id, i) => [id, { runs: 3 + (i % 4), wins: i % 3 === 2 ? 0 : 1 + (i % 2), bestStage: i % 3 === 2 ? 9 + (i % 5) : 15, ...(i % 3 === 1 ? { endlessBest: 20 + i } : {}) }]));
// 별은 둘까지만: 셋이면 카드마다 '새 옷 입기' 단추가 붙어 얼굴이 가린다
full.feats = { ...full.feats, hardWinners: characters.filter((_, i) => i % 3 === 0) };
full.weekly = { history: [{ date: "2026-12-14", reached: 15, won: true, time: 1620, pops: 6200, character: "olly" }], stamps: [2, 2, 1] };

// 주간 도전: 이번 주에 12스테이지까지 간 기록이 있어 동·은 도장을 받은 상태
const monday = ((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))(new Date());
const thisWeek = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
const weeklyDone = { ...full, weekly: { history: [{ date: thisWeek, reached: 12, won: false, time: 1310, pops: 5400, character: "olly" }, ...full.weekly.history], stamps: [3, 3, 1] } };

// 영구 강화 장면: 친구마다 다르게 키워 온 세이브. 몽글은 '두 번째 기회'(판마다 한 번 더 되살아난다)를 살 차례
const MAX = { sturdy: 6, strength: 6, thrift: 6, chalk: 3, fleece: 2, focus: 3, crook: 2, boots: 4, lick: 4, shock: 4, purse: 5, quick_rack: 4, reach: 2, haggle: 2, clover: 2, second_chance: 2, first_move: 1 };
const grown = { ...full, coins: 1240, meta: { ...Object.fromEntries(characters.map((id, i) => [id, Object.fromEntries(Object.entries(MAX).slice(0, 2 + ((i * 7) % 16)))])), olly: full.meta.olly } };

const weak = JSON.stringify({ ...JSON.parse(save), meta: {}, coins: 0 });

/**
 * 메뉴 장면은 창과 글자가 작아 상점의 축소판에서 안 읽힌다: 실제 화면의 한 부분(16:9)만 3배로 찍어 1920×1080으로 줄인다.
 * box(p)는 꼭 담을 네모를 화면 좌표로 돌려주고, 여기서 그것을 품는 16:9로 넓힌다. 화면 모양은 손대지 않는다.
 */
const VIEW = { width: 1280, height: 720 };
const widen = (b, pad = 12) => {
  const w = Math.min(VIEW.width, Math.max(b.width + pad * 2, ((b.height + pad * 2) * 16) / 9));
  const h = (w * 9) / 16;
  const clamp = (v, max) => Math.max(0, Math.min(max, v));
  return { x: clamp(b.x + b.width / 2 - w / 2, VIEW.width - w), y: clamp(b.y + b.height / 2 - h / 2, VIEW.height - h), width: w, height: h };
};
const panel = async (p) => widen(await p.locator("#overlay .panel").first().boundingBox());
const hidden = () => document.querySelector("#overlay")?.hidden === true;
/** 단추는 글이 아니라 이름표(data-act)로 찾는다 */
const press = (p, act) => p.locator(`#overlay button[data-act="${act}"]`).first().click();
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
        (bs.find((x) => ["next-stage", "chest", "chest-done"].includes(x.dataset.act)) ?? bs[0])?.click();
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
// 그림 세션이 고른 순간: 시각(keep을 부른 뒤부터)에 바로 한 장. 시뮬·데이터가 바뀌면 어긋나니 docs/shots/2026-12-27-store-picks.jpg와 견준다
const exact = (keep, sec) => async (p, shot) => {
  await skip(p, 1000);
  await p.evaluate((n) => window.__pop.keep(n), keep);
  await skip(p, sec * 1000);
  await shot();
};
const still = async (p, shot) => {
  await p.mouse.move(2, 2);
  await p.waitForTimeout(900);
  await shot();
};

/** 장면: 파일 이름(상점 차례), 무엇을 보여 주는가, 주소 해시, 쓸 세이브, 찍는 방법. extra는 상점에 안 넣는 것 (--only로 부를 때만) */
const SCENES = [
  // 판 장면은 영구 강화 없는 세이브 + -god(쓰러지지 않는다)으로 방울이 쌓이게 하고, 시드를 고정해 고른다. 판 장면 넷(첫 장·두 대장·소동)은 고른 시각에 바로 찍는다. 파일 번호 1~9가 상점에 올리는 차례이고 10~13은 올리지 않는다
  { name: "early", file: "01-early", show: "방울 떼와 색 공의 연쇄 (몽글, 9스테이지, 보통 난이도)", hash: "auto-olly-s9-god-ccherry", save: weak, seed: 1, run: exact(2, 107.4) },
  { name: "cushion", extra: true, show: "당구처럼 쿠션으로 각 재기 (통통, 12스테이지)", hash: "auto-cue-s12-god-hard", save: weak, seed: 7, run: exact(3, 63.5) },
  // 03-select가 메뉴 화면이라 반려되면 대신 올리는 판 안 장면 (새 친구 넘실의 물결)
  { name: "wave", file: "14-wave", show: "새 친구 넘실: 터진 자리에 남는 물결 속의 연쇄", hash: "auto-wave-s12-god-hard-ccherry", save: weak, seed: 5, run: exact(2, 105.5) },
  { name: "endless", file: "08-endless", show: "끝없는 밤 30스테이지의 보라색 한밤", hash: "auto-olly-endless-s30-god", save: weak, seed: 8, run: exact(3, 26) },
  { name: "late", extra: true, show: "방울이 가득한 후반의 연쇄 (몽글, 13스테이지)", hash: "auto-olly-s13-god-hard-ccherry", save: weak, seed: 1, run: exact(3, 93.5) },
  { name: "boss10", file: "04-boss-moon", show: "보름달 방울 대장전 (몽글)", hash: "auto-olly-s10-god-hard", save: weak, seed: 1, run: exact(2, 106) },
  { name: "select", file: "03-select", show: "스무 친구를 고르는 화면 (10×2)", hash: "", save: full, run: async (p, shot) => { await press(p, "start"); await p.mouse.move(2, 2); await p.locator('.char[data-char="sand"]').focus(); await still(p, shot); } },
  // 대장이 가운데 위, 체력이 절반 아래, 방울이 많을 때
  { name: "boss15", file: "07-boss-rainbow", show: "마지막 대장 무지개 대왕", hash: "auto-olly-s15-god-hard", save: weak, seed: 12, run: exact(3, 81) },
  // 느긋: 자석 막대사탕 없이(무기 둘), 모래 자리가 가운데이고 색이 섞여 쌓였을 때
  // 도우러 온 친구와 선물 방울: __pop.guest로 불러 놓고 연쇄가 터지는 때
  {
    name: "friend", file: "05-friend", show: "잠깐 도우러 온 친구(알록)와 선물 방울 (몽글, 9스테이지)", hash: "auto-olly-s9-god-ccherry", save: weak, seed: 2,
    run: async (p, shot) => {
      await skip(p, 1000);
      await p.evaluate(() => window.__pop.keep(2));
      await skip(p, 85000);
      await p.evaluate(() => window.__pop.guest("gift"));
      await skip(p, 300);
      await p.evaluate(() => window.__pop.guest("friend", "pale"));
      await skip(p, 1500);
      await p.evaluate(() => window.__pop.guest("gift"));
      // 연쇄가 가장 크게 터지는 때 (영어는 글 폭이 달라 '고르기'가 다른 순간을 잡아서 시각을 정했다)
      await skip(p, 1600);
      await shot();
    },
  },
  { name: "newhero", extra: true, file: "newhero", show: "새 친구 느긋의 모래 자리에 방울이 쌓인다", hash: "auto-sand-s12-god-hard-ccherry", save: weak, seed: 5, run: dense({ keep: 2, secs: 200, ok: (v) => v.sand >= 12 && v.texts <= 2, score: (v) => (v.sand * 10 + v.on) * (v.scolors >= 3 ? 3 : 1) * (Math.abs(v.sx - 0.5) < 0.2 && Math.abs(v.sy - 0.5) < 0.2 ? 4 : 1) }) },
  {
    // 레벨 12의 무지개 카드가 든 세 장이 나올 때까지 고른다
    name: "card", file: "09-card", crop: panel, show: "레벨업 카드 셋 중 하나 (레벨 12의 무지개 카드)", hash: "stage3-olly", seed: 5,
    run: async (p, shot) => {
      await skip(p, 25000);
      await p.evaluate(() => window.__pop.xp(600));
      for (let i = 0; i < 400; i++) {
        await skip(p, 100);
        if (!(await p.locator("#overlay button.card").count())) {
          if (i % 40 === 39) await p.evaluate(() => window.__pop.xp(600));
          continue;
        }
        if (await p.locator("#overlay button.card-prism").count()) break;
        await p.locator("#overlay button.card").first().click();
      }
      await skip(p, 1000);
      await still(p, shot);
    },
  },
  // 13스테이지의 둥둥 방울(금빛 테·북)이 화면 가운데 쪽에 있고 둘레에 방울이 많을 때
  { name: "drum", file: "11-drum", show: "13스테이지의 둥둥 방울: 곁의 방울을 빠르게 한다", hash: "auto-olly-s13-god-hard-ccherry", save: weak, seed: 1, run: dense({ keep: 2, from: 18, secs: 90, ok: (v) => v.dx > 0.2 && v.dx < 0.8 && v.dy > 0.25 && v.dy < 0.75 && v.texts <= 3, score: (v, pops) => (v.on * (1 + Math.min(pops, 12) / 12)) / (1 + v.near) * (1.6 - Math.abs(v.dx - 0.5) - Math.abs(v.dy - 0.5)) }) },
  // 완주의 순간 (그림 35): 15스테이지를 __pop.win()으로 깨고 상자를 넘기면 결과 창 앞에 나온다. 친구 스무 명이 다 모인 세이브
  {
    name: "ending", file: "12-ending", show: "완주의 순간: 밤이 밝고 스무 친구가 모인다", hash: "stage15-olly", seed: 9, save: { ...full, wins: 0 },
    run: async (p, shot) => {
      await skip(p, 3000);
      await p.evaluate(() => window.__pop.win());
      // 결과 창 앞의 장면이 뜰 때까지 (그 앞의 상자 창은 넘긴다)
      const on = () => p.evaluate(() => window.__pop.peek().ending);
      for (let i = 0; i < 300 && !(await on()); i++) {
        await skip(p, 100);
        await p.evaluate(() => document.querySelector("#overlay button[data-act^=chest]")?.click());
      }
      if (!(await on())) throw new Error("완주 장면이 뜨지 않았다");
      // 친구들이 다 모여 글이 모두 나온 때 (장면은 4초)
      await skip(p, 2800);
      if (!(await on())) throw new Error("장면이 벌써 끝났다");
      await shot();
    },
  },
  {
    name: "result", extra: true, file: "result", show: "15스테이지를 끝까지 지킨 결과 화면", hash: "auto-rec-x8-human",
    // 첫걸음을 마친 세이브(여러 판 한 사람): 소식 / 코인·다음 목표의 두 칸 화면이 된다
    save: { ...JSON.parse(save), runs: 30, wins: 3, firstSteps: undefined },
    run: async (p, shot) => {
      // 숫자가 진짜인 화면이어야 해서 자동 플레이가 한 판을 다 하게 둔다 (몇 분 걸린다)
      await press(p, "start");
      await p.locator(".char:not(.locked)").nth(2).click();
      await p.waitForSelector(".result-head", { timeout: 900_000 });
      if (!(await p.evaluate(() => /15\/15/.test(document.querySelector("#overlay").innerText)))) throw new Error("완주하지 못한 판");
      await p.waitForTimeout(2500);
      await still(p, shot);
    },
  },
  { name: "weekly", file: "13-weekly", crop: panel, show: "주간 도전과 동·은·금 도장 (동·은을 받은 주)", hash: "", save: weeklyDone, run: async (p, shot) => { await press(p, "weekly"); await still(p, shot); } },
  // -cdark: 소동 '깜깜 시간'. 불이 꺼지고 방울만 빛나는 것이 그림 한 장으로 읽힌다 (둘러싸기 고리·줄 행진은 화면에서 모양이 안 보였다)
  { name: "commotion", extra: true, show: "판 중간의 소동 (깜깜 시간)", hash: "auto-olly-s12-god-hard-cdark", save: weak, seed: 4, run: exact(3, 82) },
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
      await press(p, "chest");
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
  // 그림 41에서 고른 후보 다섯 (새 판 안 표시): --only pick-thump,pick-string,pick-stack,pick-sprout,pick-gulp
  { name: "pick-thump", file: "10-thump", show: "두근: 젤리 길 위의 갑옷 방울과 연쇄 ×5 (11스테이지)", hash: "auto-thump-s11-god-hard", save: weak, seed: 2, run: exact(3, 52.5) },
  { name: "pick-string", extra: true, file: "pick-string", show: "주렁: 색색의 방울이 주인공 곁에서 사방으로 터져 나간다 (8스테이지)", hash: "auto-string-s8-god-hard", save: weak, seed: 3, run: exact(3, 59.5) },
  { name: "pick-stack", file: "06-stack", show: "차곡: 저금 팡에서 이어진 무지개 글씨 연쇄 ×7 (14스테이지)", hash: "auto-stack-s14-god-hard", save: weak, seed: 3, run: exact(3, 55.5) },
  { name: "pick-sprout", file: "02-cushion", show: "새록: 꽃밭 곁의 4쿠션 +120%, 한 색 소나기 (7스테이지)", hash: "auto-sprout-s7-god-hard", save: weak, seed: 4, run: exact(3, 70.5) },
  { name: "pick-gulp", extra: true, file: "pick-gulp", show: "후룩: 노란 방울이 부채꼴로 터지는 연쇄 ×4 (11스테이지)", hash: "auto-gulp-s11-god-hard", save: weak, seed: 4, run: exact(3, 40.5) },
  { name: "meta", file: "15-upgrades", show: "판이 끝나도 남는 영구 강화: 친구마다 다르게 자란 나무, 되살아나기를 살 차례", hash: "", save: grown, view: { width: 1600, height: 900, dpr: 1.2, ui: "0.945" }, run: async (p, shot) => { await press(p, "meta"); await p.mouse.move(2, 2); await still(p, shot); } },
  { name: "dex", extra: true, show: "도감: 스무 친구의 기록과 친구 미션", hash: "", save: full, run: async (p, shot) => { await press(p, "dex"); await still(p, shot); } },
];

const browser = await chromium.launch();
const queue = SCENES.filter((x) => (only.length === 0 ? !x.extra : only.includes(x.name)));
const worker = async () => {
  for (;;) {
    const s = queue.shift();
    if (!s) return;
    const ctx = await browser.newContext({ locale, ...(s.crop ? { viewport: VIEW, deviceScaleFactor: 3 } : s.view ? { viewport: { width: s.view.width, height: s.view.height }, deviceScaleFactor: s.view.dpr } : { viewport: { width: 1920, height: 1080 } }) });
    await ctx.addInitScript((data) => {
      if (!sessionStorage.getItem("seeded")) localStorage.setItem("pop-club-survivors-save-v1", data);
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
    }, s.save ? (typeof s.save === "string" ? s.save : JSON.stringify(s.save)) : save);
    // 글자 크기 설정을 조금 줄여 긴 화면을 잘리지 않게 한 장에 (강화 나무의 끝까지)
    if (s.view) await ctx.addInitScript((u) => localStorage.setItem("pop-club-survivors-ui-scale", u), s.view.ui);
    if (s.seed !== undefined) await seedRandom(ctx, s.seed);
    const p = await ctx.newPage();
    if (s.seed !== undefined) await freezeClock(p);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let n = 0;
    // 장면마다 한 장. 상점에 올리는 이름 그대로 쓰고, 더 좋은 순간이 오면 덮어쓴다
    const shot = async () => {
      n = 1;
      const path = `${out}/${s.file ?? s.name}.jpg`;
      if (!s.crop) return p.screenshot({ path, type: "jpeg", quality: 92 });
      const big = join(tmpdir(), `shot-${s.name}-${lang}.png`);
      await p.screenshot({ path: big, clip: await s.crop(p) });
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", big, "-vf", "scale=1920:1080:flags=lanczos", "-q:v", "2", path]);
      rmSync(big);
    };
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
