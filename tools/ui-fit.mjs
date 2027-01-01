/**
 * 화면마다 창 크기를 바꿔 가며 넘치는지, 화면을 얼마나 채우는지 잰다 (UI 배율을 바꾼 뒤에).
 *   npm run build:web && node tools/ui-fit.mjs [빌드 html] [--sizes 1280x720,1920x1080] [--langs ko,en] [--ui 1.35] [--shots 폴더]
 * 판 중 아래 무기 줄이 두 줄로 꺾여도 실패다.
 * --ui는 설정의 UI 크기를 그 값으로 (0이면 자동). 옆으로 넘치거나, 한 화면에 들어야 하는 화면이 아래로 넘치면 종료 코드 1.
 * 영구 강화·도감·결과는 내용이 길면 원래 아래로 스크롤하므로 넘친 만큼만 적는다. 칸에 잘린 글도 실패로 센다.
 * 상자 화면은 판을 넘기다 나오면 잰다.
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i < 0 ? def : args.splice(i, 2)[1];
};
const sizes = opt("--sizes", "1280x720,1366x768,1600x900,1920x1080,2560x1440,3840x2160,2560x1080,3440x1440,3840x1080,1920x1200,1280x800,1024x768,960x540").split(",").map((s) => s.split("x").map(Number));
const langs = opt("--langs", "ko,en").split(",");
const ui = opt("--ui", "0");
const shots = opt("--shots", null);
const html = args[0] ? resolve(args[0]) : fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
if (shots) mkdirSync(shots, { recursive: true });

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const ids = Object.keys(read("../data/characters.json"));
// guides를 비워 처음 만나는 화면의 한 줄(강화 카드·상자·정비 상점)까지 붙은, 가장 긴 모습으로 잰다
const base = { ...read("./saves/meta2500.json"), runs: 20, wins: 9, unlocked: ids, guides: [] };
// 장난 딱지가 뜬 카드로 선택 화면을 잰다
base.characters = Object.fromEntries(ids.map((id) => [id, { runs: 3, wins: 1, bestStage: 15, ...base.characters?.[id], prankBest: 2 }]));
/** 길게 스크롤하는 것이 정상인 화면 */
const LONG = /^(meta|dex|decor|about)/;

const browser = await chromium.launch();
let bad = 0;
const jobs = [];
/** [언어, 창, 14px보다 작은 글의 가짓수] */
const lowSeen = [];
/** 판 안의 창 (글자 크기를 따로 정한다) */
const IN_RUN = /^(hud|levelup|shop|chest|fork|ending|prep|branch)/;
for (const lang of langs) for (const size of sizes) jobs.push([lang, size]);
const rows = [];
async function run([lang, [w, h]]) {
  const open = async (save, hash = "", app = false) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "ko-KR" });
    const page = await context.newPage();
    // 캔버스에 그린 글 가운데 가장 작은 것 (그릴 때의 변환 배율까지)
    await page.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        if (this.canvas.id === "game") {
          const px = parseFloat(/([0-9.]+)px/.exec(this.font)?.[1] ?? "99") * Math.abs(this.getTransform().d) * (this.canvas.clientHeight / this.canvas.height || 1);
          if (!window.__canvasFont || px < window.__canvasFont[0]) window.__canvasFont = [px, String(text)];
        }
        return draw.call(this, text, ...rest);
      };
    });
    page.on("pageerror", (e) => (bad++, console.log(`오류 ${lang} ${w}×${h}: ${e}`)));
    await page.addInitScript(([s, u]) => {
      if (!localStorage.getItem("pop-club-survivors-save-v1") && s) localStorage.setItem("pop-club-survivors-save-v1", s);
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
      if (u !== "0") localStorage.setItem("pop-club-survivors-ui-scale", u);
    }, [save && JSON.stringify({ ...save, lang }), ui]);
    // 데스크톱판 흉내: 업적 소식 줄과 종료 단추는 데스크톱판에만 있다
    if (app) await page.addInitScript(() => (window.popDesktop = { initialSave: null, saveWritten() {}, achieve() {}, quit() {}, backupBroken() {}, toggleFullscreen() {}, isFullscreen: () => false, onFocus() {}, onMinimize() {}, onFullscreen() {} }));
    await page.goto(`file://${html}${hash}`);
    await page.waitForTimeout(600);
    return page;
  };
  const measure = async (page, name) => {
    await page.waitForTimeout(350);
    const m = await page.evaluate(() => {
      const o = document.getElementById("overlay");
      // 등장 움직임은 끝난 모습으로 잰다: 4K는 그리기가 느려, 커졌다 작아지는 꼬리표가 단추 밖으로 나간 순간을 '잘린 글'로 적었다
      for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
      const p = document.querySelector("#overlay .panel")?.getBoundingClientRect();
      const doc = document.documentElement;
      // 칸보다 넘치거나 숨김에 걸려 잘린 글 (제목 로고 h1은 글자를 기울여 늘 걸리므로 뺀다)
      const clip = [];
      for (const e of o.hidden ? [] : o.querySelectorAll("button, strong, span, p, h2, small, .stat, .card")) {
        const s = getComputedStyle(e);
        if (!e.offsetParent || e.closest("h1")) continue;
        const cut = (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && s.display !== "inline") || ((s.overflow === "hidden" || s.overflowY === "hidden") && e.scrollHeight > e.clientHeight + 2);
        if (cut) clip.push(e.textContent.trim().slice(0, 30));
      }
      // 가장 작은 글자 (화면 픽셀): HTML 글과 캔버스에 그린 글. 스팀 덱(1280×800, 7인치) 권장 하한 9px
      const tiny = [];
      let smallest = 99;
      for (const root of [o.hidden ? null : o, document.querySelector("#hud")]) {
        if (!root) continue;
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const e = n.parentElement;
          const text = n.textContent.trim();
          if (!text || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden") continue;
          const px = parseFloat(getComputedStyle(e).fontSize) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui")) || 1);
          if (px === 0) continue;
          smallest = Math.min(smallest, px);
          if (px < 9) tiny.push(`${Math.round(px * 10) / 10}px ${text.slice(0, 16)}`);
        }
      }
      if (window.__canvasFont) {
        const [px, text] = window.__canvasFont;
        smallest = Math.min(smallest, px);
        if (px < 9) tiny.push(`${Math.round(px * 10) / 10}px(판) ${text.slice(0, 16)}`);
      }
      return { tiny: [...new Set(tiny)].slice(0, 6), smallest, clip: [...new Set(clip)].slice(0, 4), wide: Math.max(o.scrollWidth - o.clientWidth, doc.scrollWidth - innerWidth), tall: o.hidden ? 0 : Math.max(o.scrollHeight - innerHeight, doc.scrollHeight - innerHeight), fill: o.hidden || !p ? 0 : Math.round((p.width / innerWidth) * 100) };
    });
    // 판 밖 화면의 글은 1280×720 이상에서 (글자 배율을 곱해) 14px 밑으로 내려가지 않는다 (별 그림의 자리 글자와, 넘칠 때 창째 줄이는 결과 화면은 뺀다)
    if (w >= 1280 && h >= 720 && !IN_RUN.test(name)) {
      const low = await page.evaluate(() => {
        const out = {};
        const walk = document.createTreeWalker(document.querySelector("#overlay"), NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const e = n.parentElement;
          if (!n.textContent.trim() || !e.getClientRects().length || e.closest(".stars, .new-count")) continue;
          const px = parseFloat(getComputedStyle(e).fontSize) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui")) || 1);
          if (px < 13.95) out[`${Math.round(px * 10) / 10}px ${e.className || e.tagName}`] ??= n.textContent.trim().slice(0, 16);
        }
        return Object.entries(out).map(([k, v]) => `${k} "${v}"`);
      });
      lowSeen.push([lang, `${w}×${h}`, low.length]);
      if (low.length) (bad++, console.log(`✗ 14px보다 작은 글 ${lang} ${name}: ${low.slice(0, 8).join(" / ")}`));
    }
    if (m.tiny.length) console.log(`작은 글 ${lang} ${w}×${h} ${name}: ${m.tiny.join(" / ")}`);
    const fail = m.wide > 0 || m.tiny.length > 0 || m.clip.length > 0 || (m.tall > 0 && !LONG.test(name));
    if (m.clip.length) console.log(`잘린 글 ${lang} ${w}×${h} ${name}: ${m.clip.join(" / ")}`);
    if (fail) bad++;
    rows.push({ lang, size: `${w}×${h}`, name, ...m, fail });
    if (shots) await page.screenshot({ path: `${shots}/${name}-${w}x${h}-${lang}.png` });
  };
  const menu = async (page, name, sel) => {
    await page.reload();
    await page.waitForTimeout(500);
    await page.locator(sel).first().click();
    await measure(page, name);
  };
  const byAct = (act) => `#overlay button[data-act="${act}"]`;

  let p = await open(null);
  await measure(p, "title-new");
  await p.context().close();
  p = await open(base);
  await measure(p, "title");
  await menu(p, "select", ".btn.start");
  await p.locator(byAct("pranks")).first().click();
  await measure(p, "select-pranks");
  await menu(p, "daily", ".btn.daily");
  await menu(p, "weekly", ".btn.weekly");
  await menu(p, "decor", ".btn.deco");
  await menu(p, "settings", byAct("settings"));
  for (const [i, t] of [[1, "view"], [2, "keys"], [3, "ease"]]) {
    await p.locator(".set-tab").nth(i).click();
    await measure(p, `settings-${t}`);
  }
  await p.locator(byAct("about")).first().click();
  await measure(p, "about");
  await menu(p, "meta", byAct("meta"));
  await menu(p, "dex-0", byAct("dex"));
  for (let i = 1; i < 5; i++) {
    await p.locator(".dex-tabs .ctab").nth(i).click();
    await measure(p, `dex-${i}`);
  }
  await p.context().close();

  // 다 끝낸 세이브 (큰 수, 꽉 찬 칸, 남은 목표 없음)와 열 판째 세이브
  for (const name of ["done", "mid"]) {
    p = await open(read(`./saves/${name}.json`));
    await measure(p, `title-${name}`);
    await menu(p, `select-${name}`, ".btn.start");
    await menu(p, `dex-${name}`, byAct("dex"));
    await p.locator(".dex-tabs .ctab").nth(4).click();
    await measure(p, `dex-${name}-rec`);
    await p.context().close();
  }

  // 판 안: HUD → 일시정지 → 레벨업
  p = await open(base, "#stage6-cue");
  await p.waitForTimeout(2600);
  // 무기 넷이 모두 이름이 긴 갈래로 자란 후반 판과, 진화한 판에서도 아래 무기 줄은 한 줄이어야 한다
  for (const lv of [7, "evo"]) {
    const line = await p.evaluate(async (lv) => {
      for (const id of ["cue_ball", "magnet_totem", "reflect_wall", "lasso", "whirlwind", "shockwave"]) try { __pop.give(id, lv, "A"); } catch { /* 없는 무기 */ }
      await new Promise((r) => setTimeout(r, 600));
      const chips = [...document.querySelectorAll("#hud .weapons .w")].map((e) => e.getBoundingClientRect());
      return { n: chips.length, rows: new Set(chips.map((c) => Math.round(c.top / 6))).size, text: document.querySelector("#hud .weapons").textContent, wide: Math.round(Math.max(...chips.map((c) => c.right)) - innerWidth) };
    }, lv);
    if (line.rows > 1 || line.wide > 0) (bad++, console.log(`✗ ${lang} ${w}×${h}: 판 중 무기 줄이 ${line.rows}줄 (칸 ${line.n}, 넘침 ${line.wide}): ${line.text}`));
  }
  await measure(p, "hud");
  await p.keyboard.press("Escape");
  await measure(p, "pause");
  await p.keyboard.press("Escape");
  await p.evaluate(() => __pop.xp(900));
  await p.waitForSelector("#overlay .card", { timeout: 9000 }).catch(() => {});
  await measure(p, "levelup");
  await p.context().close();

  // 첫 판: 일시정지 → 끝낼지 묻는 창 → 첫 결과 → 첫 강화 화면
  p = await open(null);
  await p.locator(".btn.start").click();
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(2500);
  await p.keyboard.press("Escape");
  await measure(p, "pause-first");
  await p.locator(byAct("give-up")).click();
  await measure(p, "quit");
  await p.locator(byAct("quit-yes")).click();
  await p.waitForSelector(".result-head", { timeout: 9000 });
  await p.waitForTimeout(1500);
  await measure(p, "result-first");
  await p.locator(byAct("meta")).first().click();
  await measure(p, "meta-first");
  await p.context().close();

  // '○코인만 더 모으면' 줄: 1280×720에서 UI 크기를 200%로 골라도 글이 잘리거나 옆으로 나가지 않는다
  // (친구를 다 연 세이브에서도 첫 화면에 보인다: 제목 줄에 있다)
  if (w === 1280 && h === 720) {
    p = await open({ ...base, runs: 20, coins: 60, meta: {} });
    await p.evaluate(() => localStorage.setItem("pop-club-survivors-ui-scale", "2"));
    await p.reload();
    await p.waitForTimeout(600);
    await p.locator(byAct("meta")).first().click();
    await p.waitForTimeout(350);
    // 처음 열린 그대로 본다 (measure는 아래로 내려 본다)
    const cut = await p.evaluate(() => {
      const line = document.querySelector("#overlay .save-up");
      if (!line) return "줄이 없다";
      const box = line.getBoundingClientRect();
      const out = [...line.querySelectorAll("*")].filter((e) => e.getClientRects().length).filter((e) => {
        const r = e.getBoundingClientRect();
        return e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 ? true : r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1;
      });
      if (box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight) return `줄이 화면 밖 (${Math.round(box.right)}×${Math.round(box.bottom)})`;
      return out.map((e) => e.textContent.slice(0, 30)).join(" / ");
    });
    if (cut) (bad++, console.log(`✗ ${lang} ${w}×${h} 200%: '모으면' 줄 ${cut}`));
    await measure(p, "meta-saveup-200");
    await p.context().close();
  }

  // 진짜 판: 1스테이지를 넘기면 저장되는 '이어 하기'의 스테이지를 고쳐 갈림길(5 뒤)과 결과(15 뒤)로 건너뛴다
  p = await open(base);
  await p.locator(".btn.start").click();
  await p.locator(".char:not(.locked)").first().click();
  let chest = false;
  /** 판을 넘기며 sel이 뜰 때까지 (중간의 카드·상자·상점은 첫 단추나 다음 스테이지로) */
  const until = async (sel) => {
    for (let i = 0; i < 40; i++) {
      const at = await p.evaluate((sel) => (document.querySelector(sel) ? "here" : document.querySelector("#overlay").hidden ? "play" : "menu"), sel);
      if (at === "here") return true;
      if (at === "menu" && !chest && (await p.evaluate(() => !!document.querySelector('#overlay button[data-act="chest"], #overlay button[data-act="chest-done"]')))) {
        chest = true;
        await measure(p, "chest");
      }
      if (at === "play") {
        await p.evaluate(() => __pop.win());
        await p.waitForTimeout(1500);
      } else {
        await p.evaluate(() => {
          const list = [...document.querySelectorAll("#overlay button")].filter((x) => !x.disabled && !x.classList.contains("later"));
          (list.find((x) => x.dataset.act === "next-stage") ?? list[0])?.click();
        });
        await p.waitForTimeout(500);
      }
    }
    console.log(`${lang} ${w}×${h}: ${sel}이 뜨지 않았다`);
    bad++;
    return false;
  };
  let first = "";
  const jump = async (stageIndex) => {
    first ||= await p.evaluate(() => localStorage.getItem("pop-club-survivors-save-v1"));
    const s = JSON.parse(first);
    s.resume.run.stageIndex = stageIndex;
    await p.context().close();
    p = await open(s);
  };
  if (await until(".later")) {
    await jump(3);
    await measure(p, "title-resume");
    // 이어 할 판이 있는데 새로 시작하면 버릴지 묻는다
    await p.locator(".btn.start-new").click();
    await p.locator(".char:not(.locked)").first().click();
    await measure(p, "discard");
    await p.reload();
    await p.waitForTimeout(500);
    await p.locator("#overlay .resume").click();
    await p.waitForTimeout(500);
    await measure(p, "shop");
    // 상점에서 넘어온 스테이지의 첫 그림: 표시가 숨은 채 폭을 재면 자리가 남아도 무기 이름을 뺀다. 처음 나타난 뒤 0.6초 동안 보인 이름을 창 크기 신호로 다시 잰 것과 견준다
    // (누른 때부터 0.6초로 재면 느린 컴퓨터에서는 아직 그려지지 않은 것을 '이름이 비었다'고 적었다)
    const names = () => p.evaluate(() => [...document.querySelectorAll("#hud .weapons .wname")].map((e) => e.textContent).join("|"));
    const seen = await p.evaluate(async () => {
      document.querySelector("#hud .weapons")?.remove();
      [...document.querySelectorAll("#overlay button")].find((x) => x.dataset.act === "next-stage")?.click();
      const out = new Set();
      let end = 0;
      for (const limit = performance.now() + 15000; performance.now() < (end || limit); await new Promise((r) => requestAnimationFrame(r)))
        if (!document.querySelector("#hud").hidden && document.querySelector("#hud .weapons") && (end ||= performance.now() + 600)) out.add([...document.querySelectorAll("#hud .weapons .wname")].map((e) => e.textContent).join("|"));
      return [...out];
    });
    await p.evaluate(() => dispatchEvent(new Event("resize")));
    await p.waitForTimeout(300);
    const again = await names();
    if (!seen.length) (bad++, console.log(`✗ ${lang} ${w}×${h}: 스테이지를 넘긴 뒤 15초 안에 무기 줄이 나타나지 않았다`));
    else if (!again.replaceAll("|", "") || seen.some((x) => x !== again)) (bad++, console.log(`✗ ${lang} ${w}×${h}: 스테이지 첫머리의 무기 이름 "${seen.join('" → "')}", 다시 재면 "${again}"`));
    if (await until("[data-fork]")) await measure(p, "fork");
    await jump(13);
    await p.locator("#overlay .resume").click();
    await p.waitForTimeout(500);
    await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((x) => x.dataset.act === "next-stage")?.click());
    await p.waitForTimeout(400);
    // 완주의 축하 장면: 모두 캔버스에 그린다 (가장 작은 글과 오류를 본다). 키로 넘기면 결과 창
    let party = false;
    for (let i = 0; i < 120 && !party; i++) {
      party = await p.evaluate(() => {
        if (__pop.peek().ending) return true;
        const o = document.querySelector("#overlay");
        if (o.hidden) __pop.win();
        else [...o.querySelectorAll("button")].find((x) => !x.disabled && !x.classList.contains("later"))?.click();
        return false;
      });
      await p.waitForTimeout(150);
    }
    if (party) {
      await p.waitForTimeout(1900);
      await measure(p, "ending");
      await p.keyboard.press("Enter");
    } else (bad++, console.log(`✗ ${lang} ${w}×${h}: 완주 장면이 뜨지 않았다`));
    if (await until(".result-head")) {
      await p.waitForTimeout(1800);
      await measure(p, "result");
    }
  }
  await p.context().close();

  // 소식이 많은 완주 판: 새 친구 둘·새 모드·친구 미션·업적 여럿·신기록이 한꺼번에
  const winners = ids.filter((c) => !["fizzy", "sprout", "thump"].includes(c)).slice(0, 7);
  const news = { ...read("./saves/meta2500.json"), runs: 20, wins: 0, bestStage: 4, achieved: [], unlocked: ["olly", "fizzy"], quests: { fizzy: [0, 0, 109] } };
  news.characters = Object.fromEntries([...winners.map((c) => [c, { runs: 1, wins: 1, bestStage: 15 }]), ["fizzy", { runs: 1, wins: 0, bestStage: 4 }]]);
  news.totals = { ...news.totals, reached: 440 };
  p = await open(news, "", true);
  await p.locator(".btn.start").click();
  await p.locator('.char[data-char="fizzy"]').first().click();
  if (await until(".later")) {
    const s = JSON.parse(await p.evaluate(() => localStorage.getItem("pop-club-survivors-save-v1")));
    s.resume.run.stageIndex = 13;
    await p.context().close();
    p = await open(s, "", true);
    await p.locator("#overlay .resume").click();
    await p.waitForTimeout(500);
    await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((x) => x.dataset.act === "next-stage")?.click());
    await p.waitForTimeout(400);
    if (await until(".result-head")) {
      await p.waitForTimeout(1800);
      console.log(`${lang} ${w}×${h} 소식 많은 완주: 소식 ${await p.locator(".unlock-new.line").count()}줄, 맞춤 ${await p.evaluate(() => `${document.querySelector("#overlay .panel").className} zoom=${document.querySelector("#overlay .panel").style.zoom || "-"}`)}`);
      await measure(p, "news-result");
      // 다음 목표 마지막 줄과 단추 사이, 그리고 코인 줄이 제 크기로 다 보이는지
      for (const still of [false, true]) {
        if (still) {
          await p.emulateMedia({ reducedMotion: "reduce" });
          await p.waitForTimeout(300);
        }
        const m = await p.evaluate(() => {
          const box = (e) => e.getBoundingClientRect();
          const rows = [...document.querySelectorAll(".next-targets span")].filter((e) => e.offsetParent).map((e) => box(e).bottom);
          const top = Math.min(...[...document.querySelectorAll(".result-foot button")].map((e) => box(e).top));
          const coin = document.querySelector(".coins-count");
          const c = coin && box(coin);
          return { gap: Math.round(top - Math.max(...rows)), coin: c ? `${Math.round(c.width)}×${Math.round(c.height)} 투명도 ${getComputedStyle(coin).opacity} 글자 ${getComputedStyle(coin).fontSize} "${coin.textContent}"` : "없음" };
        });
        console.log(`${lang} ${w}×${h} 목표-단추 ${m.gap}px · 코인 ${m.coin}${still ? " (움직임 줄이기)" : ""}`);
        if (m.gap < 8 || m.coin === "없음") bad++;
        if (shots && still) await p.screenshot({ path: `${shots}/news-still-${w}x${h}-${lang}.png` });
      }
    }
  }
  await p.context().close();
}
// 셋씩 나란히. 먼저 끝난 자리는 바로 다음 것을 받는다 (묶음으로 돌리면 느린 하나를 둘이 기다렸다)
const queue = [...jobs];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await run(job);
}));
await browser.close();
const lowSum = {};
for (const [l, z, n] of lowSeen) lowSum[`${l} ${z}`] = (lowSum[`${l} ${z}`] ?? 0) + n;
if (lowSeen.length) console.log(`14px보다 작은 글(판 밖, 가짓수): ${Object.entries(lowSum).map(([k, n]) => `${k} ${n}`).join(" · ")}`);
for (const lang of langs) {
  console.log(`\n[${lang}] 화면 너비를 채우는 비율 % (↓ 아래로 넘친 px, → 옆으로 넘친 px)`);
  const names = [...new Set(rows.map((r) => r.name))];
  console.log(["화면".padEnd(12), ...sizes.map(([w, h]) => `${w}×${h}`.padEnd(14))].join(""));
  for (const n of names) console.log([n.padEnd(12), ...sizes.map(([w, h]) => {
    const r = rows.find((x) => x.lang === lang && x.name === n && x.size === `${w}×${h}`);
    return (r ? `${r.fail ? "✗" : ""}${r.fill}${r.tall > 0 ? ` ↓${r.tall}` : ""}${r.wide > 0 ? ` →${r.wide}` : ""}` : "없음").padEnd(14);
  })].join(""));
}
console.log(bad ? `\n넘치거나 오류 난 곳 ${bad}` : "\n모두 맞음");
process.exit(bad ? 1 : 0);
