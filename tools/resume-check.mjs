/**
 * 판 이어 하기를 브라우저에서: 첫 스테이지를 깨고 상점에서 산 뒤 닫았다 열어 이어 한다.
 *   npm run build:web && node tools/resume-check.mjs [--shots 폴더]
 * 상점의 물건·골드·새로고침 결과가 닫기 전과 같은지, 버리기 확인·판이 끝나면 지워지는지 본다.
 * 판 도중에 다시 읽은 뒤의 던지는 간격·입력, 13~15스테이지의 무지개 카드 셋,
 * 중반의 손님(도우러 온 친구·선물 방울)이 와 있을 때 다시 읽는 것도 본다.
 * 마지막 준비: 고르기 전·상점·15스테이지 도중에 닫았다 열기.
 * 상자를 여는 화면(대왕 뒤 포함)에서 닫았다 열기.
 * 맞아 쓰러진 직후·깬 직후·카드를 다시 뽑은 직후의 새로고침 (되감기·잃음).
 * 완주의 축하 장면 도중에 다시 읽어도 완주 기록·코인이 남고 이어 할 판이 없는지도 본다.
 * 보통 화면에는 판을 바꾸는 점검 함수가 없고, ?dev에서 쓰면 기록에 남지 않는 것도 본다.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const at = process.argv.indexOf("--shots");
const shots = at >= 0 ? process.argv[at + 1] : null;
// file://은 헤드리스 Chromium에서 다시 읽은 뒤 저장소가 옛 값으로 보일 때가 있어, 로컬 HTTP로 띄운다
const html = readFileSync(fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url)));
const server = createServer((_q, r) => r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html));
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/`;
const base = readFileSync(fileURLToPath(new URL("./saves/meta2500.json", import.meta.url)), "utf8");
let failed = 0;
const check = (name, ok, info = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` ${info}`}`);
  if (!ok) failed++;
};

const b = await chromium.launch();
for (const [locale, width, height] of [["ko-KR", 1280, 720], ["en-US", 1280, 720], ["en-US", 390, 844]]) {
  const ctx = await b.newContext({ locale, viewport: { width, height } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  let p;
  /** 처음에는 새 페이지, 그 뒤에는 다시 읽기 (진짜 창 닫기는 데스크톱 스모크가 본다) */
  const open = async () => {
    if (p) await p.reload();
    else {
      p = await ctx.newPage();
      p.on("pageerror", (e) => errs.push(e.message));
      await p.goto(url);
    }
    await p.waitForTimeout(600);
  };
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const shot = async (name) => {
    if (shots) await p.screenshot({ path: `${shots}/resume-${locale}-${width}-${name}.png` });
  };
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).resume ?? null);
  const shopText = () => p.evaluate(() => [...document.querySelectorAll("#overlay .card, #overlay .purse")].map((e) => e.innerText.replace(/\s+/g, " ").replace(/(체력|HP) [0-9]+\/[0-9]+/, "")).join(" | "));
  /** 지금 스테이지를 깨고 정비 상점까지 */
  const toShop = async () => {
    await p.evaluate(() => window.__pop.win());
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(500);
      const st = await p.evaluate(() => ({ hidden: document.querySelector("#overlay").hidden, shop: !!document.querySelector(".panel.shop .later") }));
      if (st.shop) return true;
      if (!st.hidden) await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
    }
    return false;
  };

  await open();
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(1000);
  check(`${locale} ${width}: 상점이 뜬다`, await toShop());
  // 살 수 있는 것 하나를 사고, 새로고침 한 번
  await p.evaluate(() => [...document.querySelectorAll("#overlay .card:not(.dare-card)")].find((x) => !x.disabled)?.click());
  await p.waitForTimeout(400);
  const before = await shopText();
  const data = await saved();
  check("산 뒤의 상점이 적힌다", data !== null && data.run.stageIndex === 0);
  console.log(`  저장 크기 ${(JSON.stringify(data).length / 1024).toFixed(1)}KB`);
  await shot("shop");

  // 창을 닫았다가 연다
  await open();
  await shot("title");
  const label = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("제목에 이어 하기", /STAGE 2/.test(label), label);
  check("초점이 이어 하기", await p.evaluate(() => document.activeElement?.classList.contains("resume") ?? false));
  await press("continue");
  const after = await shopText();
  check("같은 상점(물건·값·골드·체력)", after === before, `\n  전 ${before}\n  후 ${after}`);
  // 새로고침 결과는 닫았다 열어도 같다
  const rr = async () => {
    await press("reroll");
    return shopText();
  };
  const keep = await saved();
  const first = await rr();
  await p.evaluate((r) => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify({ ...s, resume: r }));
  }, keep);
  await open();
  await press("continue");
  check("새로고침 결과가 같다", (await rr()) === first);

  // 스테이지 도중에 닫으면 그 자리에서 이어 한다 (닫는 순간에 적는다)
  await press("next-stage");
  await p.waitForTimeout(2500);
  const now = () => p.evaluate(() => ({ t: window.__pop.sight()?.time ?? -1, x: window.__pop.sight()?.px ?? -1, hud: document.querySelector("#hud").innerText.replace(/\s+/g, " ").match(/Lv\d+/)?.[0] ?? "" }));
  const was = await now();
  await open();
  const midLabel = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("제목의 이어 하기: 2스테이지 하던 자리부터", /STAGE 2/.test(midLabel) && /하던 자리부터|where you left off/.test(midLabel), midLabel);
  await shot("mid-title");
  await press("continue");
  check("일시정지 화면에서 시작한다", (await p.locator('#overlay button[data-act="resume"]').count()) === 1);
  const back = await now();
  check("같은 시각·자리·레벨", Math.abs(back.t - was.t) < 0.6 && Math.abs(back.x - was.x) < 60 && back.hud === was.hud, `${JSON.stringify(was)} → ${JSON.stringify(back)}`);
  await p.waitForTimeout(800);
  check("일시정지 동안 시간이 흐르지 않는다", (await now()).t === back.t);
  await press("resume");
  await p.waitForTimeout(1000);
  check("계속하면 시간이 흐른다", (await now()).t > back.t);
  // 새로고침 없이 꺼져도: 판 시간 20초마다 적는다
  await p.evaluate(() => window.__pop.seek(45));
  await p.waitForTimeout(700);
  const tick = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).live?.snap.tick ?? 0);
  check("판 도중에 주기적으로 적는다", tick >= 45 * 60, String(tick));
  const size = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).live).length);
  console.log(`  하던 자리 저장 크기 ${(size / 1024).toFixed(1)}KB`);
  // 카드를 고르는 중에 닫아도 같은 카드 (새로고침으로 다시 뽑지 못한다)
  const cards = () => p.evaluate(() => [...document.querySelectorAll("#overlay button.card")].map((e) => e.innerText.replace(/\s+/g, " ")).join(" | "));
  await p.evaluate(() => window.__pop.xp(400));
  await p.waitForSelector("#overlay button.card", { timeout: 8000 });
  const offered = await cards();
  await open();
  await press("continue");
  await press("resume");
  await p.waitForSelector("#overlay button.card", { timeout: 8000 }).catch(() => {});
  check("카드 고르는 중에 닫아도 같은 카드", offered !== "" && (await cards()) === offered, `\n  전 ${offered}\n  후 ${await cards()}`);
  for (let k = 0; k < 20 && (await p.locator("#overlay button.card").count()); k++) {
    await p.keyboard.press("Digit1");
    await p.waitForTimeout(250);
  }
  // 게임 상태를 못 되살리면 (빌드가 바뀐 경우) 그 스테이지를 같은 무기·레벨로 처음부터
  // 닫을 때 pagehide와 visibilitychange에서 적으므로, 둘 다의 뒤에서 망가뜨린다
  await p.evaluate(() => {
    const spoil = () => {
      const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
      s.live.snap.v = 99;
      localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
    };
    addEventListener("pagehide", spoil);
    document.addEventListener("visibilitychange", spoil);
  });
  await open();
  const fallLabel = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("못 되살리면 단추가 '스테이지 처음부터'", /STAGE 2/.test(fallLabel) && /스테이지 처음부터|from the stage start/.test(fallLabel), fallLabel);
  await press("continue");
  check("2스테이지 처음부터", (await now()).t < 1, JSON.stringify(await now()));
  await press("resume");
  await p.waitForTimeout(500);
  await p.keyboard.press("Escape");
  await press("give-up");
  await press("quit-yes");
  check("포기하면 하던 자리도 지워진다", await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).live === undefined));
  await open();
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  // 쓰러진 순간에 적힌 것을 붙잡아 두었다가 (결과 전에 닫힌 것처럼) 되돌려 놓고 연다
  await p.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "pop-club-survivors-save-v1" && !window.__fallen && JSON.parse(v).live) window.__fallen = v;
      return set.call(this, k, v);
    };
    window.__pop.fall();
  });
  await p.waitForFunction(() => window.__fallen, null, { timeout: 5000 }).catch(() => {});
  const fallen = await p.evaluate(() => window.__fallen ?? null);
  check("쓰러진 순간을 적는다", fallen !== null);
  await p.waitForTimeout(3000);
  check("결과가 나오면 지운다", await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).live === undefined));
  // 결과 화면에서는 적지 않으므로 그대로 덮고 다시 연다
  await p.evaluate((v) => localStorage.setItem("pop-club-survivors-save-v1", v), fallen);
  await open();
  const deadLabel = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("쓰러진 판의 단추는 '결과 보기'", /결과 보기|see the results/.test(deadLabel), deadLabel);
  await press("continue");
  check("이어 하면 결과 화면", (await p.locator("#overlay .result-head").count()) === 1);
  check("쓰러진 판은 남지 않는다", await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    return s.live === undefined && s.resume === undefined;
  }));
  await open();
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  // 첫 스테이지 도중에도 이어 할 수 있다
  await open();
  const oneLabel = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("첫 스테이지 도중에 닫아도 이어 하기", /STAGE 1/.test(oneLabel), oneLabel);
  await press("continue");
  await press("resume");
  check("상점까지", await toShop());
  check("상점에 오면 하던 자리는 지운다", await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).live === undefined));
  // 나중에 이어 하기 → 새 판은 먼저 묻는다
  await press("later");
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(500);
  check("새 판은 버릴지 묻는다", (await p.locator("#overlay h2").innerText()).match(/이어 할 판이 있다|run in progress/) !== null);
  check("묻는 창의 초점은 이어 하기", await p.evaluate(() => document.activeElement?.dataset.act === "continue"));
  await shot("discard");
  await press("discard");
  check("버리면 지워진다", (await saved()) === null);
  // 상점까지 간 판을 그만두면 지워진다
  await p.waitForTimeout(600);
  await toShop();
  await press("next-stage");
  await p.waitForTimeout(800);
  await p.keyboard.press("Escape");
  await press("give-up");
  await press("quit-yes");
  check("포기하면 지워진다", (await saved()) === null);
  // 저장에 실린 판 누적이 판 끝에 한 번만 셈된다 (친구 미션): 값을 얹어 두고 이어서 바로 포기
  await p.evaluate(() => localStorage.removeItem("pop-club-survivors-save-v1"));
  await open();
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await toShop();
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.run.weaponHits = 1500; // 몽글 첫 미션의 문턱(4,000)보다 작아야 두 번 센 것이 드러난다
    delete s.quests;
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  });
  await open();
  await press("continue");
  await press("later");
  await press("continue");
  await press("next-stage");
  await p.waitForTimeout(500);
  await p.keyboard.press("Escape");
  await press("give-up");
  await press("quit-yes");
  const quest = await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")).quests?.olly?.[0] ?? 0);
  check("두 번 이어 해도 판 누적은 한 번만 셈한다", quest >= 1500 && quest < 2000, String(quest));
  // 빈 세이브의 첫 판도 이어 할 수 있고, 데이터에 없는 무기가 든 저장은 버리고 알린다
  await p.evaluate(() => localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify({ version: 2 })));
  await open();
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await toShop();
  await open();
  const buttons = await p.locator("#overlay button").allInnerTexts();
  check("첫 판 전 제목: 이어 하기·시작·설정", buttons.length === 3 && /STAGE 2/.test(buttons[0]), JSON.stringify(buttons));
  await shot("first");
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.carry.weapons[0].id = "gone_weapon";
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  });
  await open();
  const text = await p.locator("#overlay").innerText();
  await shot("lost");
  check("맞지 않는 저장은 버리고 알린다", /불러올 수 없었다|could not be loaded/.test(text) && (await saved()) === null && (await p.locator("#overlay .btn.resume").count()) === 0, text.slice(0, 200));
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 13~15스테이지(둥둥 방울)에서 무지개 카드 셋을 들고: 다시 읽은 뒤에도 카드·던지는 간격·입력이 같은지
const builds = JSON.parse(readFileSync(fileURLToPath(new URL("../web/dev-builds.json", import.meta.url)), "utf8"));
for (const stage of [13, 14, 15]) {
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const reload = async () => {
    await p.reload();
    await p.waitForTimeout(600);
  };
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__pop.win());
  for (let i = 0; i < 60 && !(await p.locator(".panel.shop .later").count()); i++) {
    await p.waitForTimeout(500);
    await p.evaluate(() => !document.querySelector("#overlay").hidden && !document.querySelector(".panel.shop") && [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
  }
  await press("later");
  // 상점 저장의 스테이지와 빌드를 바꿔 그 스테이지로 간다
  await p.evaluate(([n, carry]) => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.run.stageIndex = n - 2;
    s.resume.carry = { ...carry, prisms: ["rain", "shield", "boom"] };
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  }, [stage, builds.olly[String(stage)]]);
  await reload();
  await press("continue");
  await press("next-stage");
  await p.waitForTimeout(800);
  const time = () => p.evaluate(() => window.__pop.sight().time);
  // 시험은 제자리에 서서 던지기만 해서 13~15스테이지에서는 쓰러질 수 있다(결과 화면이 뜨면 판 시각이 멈춘다): 기다리는 동안 체력을 채운다.
  // 그 사이에 뜬 선택 창은 1번으로 넘기고, 그래도 시각이 안 가면 화면 상태를 남긴다
  const later = async (sec) => {
    const from = await time();
    const until = Date.now() + 30000;
    for (;;) {
      const at = await p.evaluate(() => {
        window.__pop.heal();
        return { time: window.__pop.sight().time, cards: document.querySelectorAll("#overlay button.card").length };
      });
      if (at.time >= from + sec) return;
      if (at.cards) await p.keyboard.press("Digit1");
      if (Date.now() > until) {
        const state = await p.evaluate(() => ({ peek: window.__pop.peek(), focus: document.hasFocus(), overlay: document.querySelector("#overlay").hidden ? "" : document.querySelector("#overlay").innerText.replace(/\s+/g, " ").slice(0, 300) }));
        throw new Error(`STAGE ${stage} 판 시각이 ${from}에서 ${sec}초를 못 갔다: ${JSON.stringify({ ...state, errs })}`);
      }
      await p.waitForTimeout(50);
    }
  };
  const n = (k) => p.evaluate((key) => window.__pop[key] ?? 0, k);
  /** 선택 창이 뜨면 1번으로 넘긴다 */
  const clear = async () => {
    for (let k = 0; k < 40 && (await p.locator("#overlay button.card").count()); k++) {
      await p.keyboard.press("Digit1");
      await p.waitForTimeout(150);
    }
  };
  /** 누르고 있기 3.6초의 던진 수, 톡 누른 F·Q 각 다섯 번 중 받아들여진 수 */
  const inputs = async () => {
    await clear();
    await later(1);
    const held0 = await n("throws");
    await p.mouse.move(900, 200);
    await p.mouse.down();
    await later(3.6);
    await p.mouse.up();
    await p.waitForTimeout(300);
    const held = (await n("throws")) - held0;
    await later(0.7);
    const f0 = await n("throws");
    for (let i = 0; i < 5; i++) {
      await clear();
      await p.keyboard.press("KeyF");
      await later(0.7);
    }
    const q0 = await n("ballSwaps");
    for (let i = 0; i < 5; i++) {
      await clear();
      await p.keyboard.press("KeyQ");
      await later(0.3);
    }
    return { held, tap: (await n("throws")) - f0, swap: (await n("ballSwaps")) - q0 };
  };
  const good = (r) => r.held >= 5 && r.held <= 15 && r.tap === 5 && r.swap === 5;
  const before = await inputs();
  check(`STAGE ${stage} 새로 시작: 던지기·바꾸기`, good(before), JSON.stringify(before));
  await clear();
  const t0 = await time();
  await reload();
  const label = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check(`STAGE ${stage} 다시 읽으면 하던 자리부터`, label.includes(`STAGE ${stage}`) && label.includes("하던 자리부터"), label);
  await press("continue");
  const chips = await p.locator("#overlay").innerText();
  check(`STAGE ${stage} 무지개 카드 셋이 남는다`, ["소나기 구름", "거품 방패", "폭죽 주머니"].every((x) => chips.includes(x)), chips.replace(/\s+/g, " ").slice(0, 300));
  check(`STAGE ${stage} 같은 시각`, Math.abs((await time()) - t0) < 0.6, `${t0} → ${await time()}`);
  await press("resume");
  const after = await inputs();
  check(`STAGE ${stage} 이어 한 뒤 던지기·바꾸기가 같다`, good(after) && Math.abs(after.held - before.held) <= 1, `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  console.log(`  누르고 있기 3.6초 던진 수 ${before.held} → ${after.held}`);
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 완주한 순간: 축하 장면이 뜬 때에 닫아도 완주가 한 번만 적혀 있고, 키 하나로 결과 창으로 넘어간다
for (const how of ["reload", "key", "wait"]) {
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify({ ...JSON.parse(base), wins: 0 }));
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  /** 창을 1번 단추로 넘기며 기다린다 */
  const until = async (ok) => {
    for (let i = 0; i < 120; i++) {
      if (await p.evaluate(ok)) return true;
      await p.evaluate(() => !document.querySelector("#overlay").hidden && !document.querySelector(".panel.shop .later") && [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
      await p.waitForTimeout(150);
    }
    return false;
  };
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__pop.win());
  await until(() => !!document.querySelector(".panel.shop .later"));
  await press("later");
  const crown = how === "key";
  await p.evaluate(([carry, prep]) => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.run.stageIndex = 13;
    s.resume.carry = carry;
    if (prep) s.resume.run.prep = prep;
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  }, [builds.olly["15"], crown ? "crown" : ""]);
  await p.reload();
  await p.waitForTimeout(600);
  await press("continue");
  await press("next-stage");
  await p.waitForTimeout(1200);
  const was = await read();
  await p.evaluate(() => window.__pop.win());
  check(`완주(${how}): 축하 장면이 뜬다`, await until(() => window.__pop.peek().ending));
  const mid = await read();
  check(`완주(${how}): 장면이 뜰 때 이미 적혀 있다`, mid.wins === was.wins + 1 && mid.runs === was.runs + 1 && mid.coins > was.coins && !mid.live && !mid.resume, JSON.stringify([was.wins, mid.wins, was.coins, mid.coins, !!mid.live, !!mid.resume]));
  if (how === "reload") {
    await p.waitForTimeout(700);
    await p.reload();
    await p.waitForTimeout(600);
    check("다시 읽으면 제목이고 이어 할 판이 없다", (await p.locator("#overlay h1.logo").count()) === 1 && (await p.locator("#overlay .btn.resume").count()) === 0);
  } else {
    if (how === "key") {
      await p.keyboard.press("Space");
      await p.waitForTimeout(100);
      check("장면이 뜨자마자 누른 키로는 안 넘어간다", await p.evaluate(() => window.__pop.peek().ending));
      await p.waitForTimeout(700);
      await p.keyboard.press("Enter");
    } else await p.waitForTimeout(4300);
    await p.waitForTimeout(500);
    check(`완주(${how}): 결과 창이 뜨고 단추는 눌리지 않았다`, (await p.locator("#overlay .result-head.won").count()) === 1 && !(await p.evaluate(() => window.__pop.peek().ending)));
    // 왕관 내기로 이긴 완주는 코인 내역에 한 줄이 더 있다
    check(`완주(${how}): 왕관 내기 줄${crown ? "이 있다" : "은 없다"}`, /왕관 내기 \+\d+/.test(await p.locator("#overlay").innerText()) === crown);
  }
  const end = await read();
  check(`완주(${how}): 기록과 코인이 그대로다`, end.wins === mid.wins && end.runs === mid.runs && end.coins === mid.coins && !end.live && !end.resume, JSON.stringify([mid.coins, end.coins]));
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 손님이 와 있을 때 다시 읽기: 친구와 선물 방울이 그대로 있고, 이어 하면 때가 되어 떠난다
{
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const guests = () => p.evaluate(() => { const s = window.__pop.sight(); return { t: s.time, friend: s.friend, gift: s.gift }; });
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__pop.guest("friend", "frost");
    window.__pop.guest("gift");
  });
  await p.waitForTimeout(1500);
  const was = await guests();
  check("손님 둘이 와 있다", was.friend === true && was.gift === true, JSON.stringify(was));
  await p.reload();
  await p.waitForTimeout(600);
  await press("continue");
  await p.waitForTimeout(300);
  const back = await guests();
  check("다시 읽어도 손님 둘이 그대로", back.friend === true && back.gift === true && Math.abs(back.t - was.t) < 0.6, `${JSON.stringify(was)} → ${JSON.stringify(back)}`);
  await press("resume");
  // 머무는 시간(친구 10초, 선물 방울 18초)이 지나면 떠난다. 그 사이 죽지 않게 체력을 채운다
  for (let i = 0; i < 400 && (await guests()).t < back.t + 21; i++) {
    await p.evaluate(() => {
      // 가만히 서 있으면 20초 남짓에 쓰러지는 판이 있다: 시각이 멈춰 '때가 되어 떠난다'가 가끔 실패했다
      window.__pop.heal();
      for (let k = 0; k < 40 && document.querySelector("#overlay button.card"); k++) document.querySelector("#overlay button.card").click();
    });
    await p.waitForTimeout(500);
  }
  const gone = await guests();
  check("이어 하면 때가 되어 떠난다", gone.friend === false && gone.gift === false && gone.t >= back.t + 21, JSON.stringify(gone));
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 마지막 준비(14스테이지 뒤): 고르기 전에 닫아도 다시 묻고, 고른 뒤에는 상점·15스테이지 도중 어디서 닫아도 남는다
{
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const reload = async () => {
    await p.reload();
    await p.waitForTimeout(600);
  };
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  /** 지금 스테이지를 깨고 want가 보일 때까지 (상자 창은 넘긴다) */
  const clearTo = async (want) => {
    await p.evaluate(() => window.__pop.win());
    for (let i = 0; i < 60 && !(await p.locator(want).count()); i++) {
      await p.waitForTimeout(500);
      await p.evaluate(() => !document.querySelector("#overlay").hidden && !document.querySelector(".panel.shop") && [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
    }
    return (await p.locator(want).count()) > 0;
  };
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  check("마지막 준비: 1스테이지 상점", await clearTo(".panel.shop .later"));
  await press("later");
  await p.evaluate((carry) => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.run.stageIndex = 12;
    s.resume.carry = carry;
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  }, builds.olly["14"]);
  await reload();
  await press("continue");
  await press("next-stage");
  await p.waitForTimeout(800);
  check("14스테이지를 깨면 마지막 준비가 뜬다", await clearTo("button[data-prep]"));
  await reload();
  await p.locator("#overlay .btn.resume").click().catch(() => {});
  await p.waitForTimeout(600);
  // 고르기 전에 닫았으면 다시 물어야 한다 (안 고른 채 15스테이지로 넘어가면 안 된다)
  for (let i = 0; i < 40 && !(await p.locator("button[data-prep]").count()); i++) {
    await p.waitForTimeout(500);
    if (await p.locator('#overlay button[data-act="resume"]').count()) await press("resume");
  }
  check("고르기 전에 닫아도 다시 묻는다", (await p.locator("button[data-prep]").count()) === 3, (await p.locator("#overlay").innerText()).replace(/\s+/g, " ").slice(0, 200));
  await p.waitForTimeout(500);
  await p.locator('button[data-prep="bombs"]').click();
  await p.waitForTimeout(500);
  check("고르면 정비 상점", (await p.locator(".panel.shop .later").count()) > 0 && (await stored()).resume?.run.prep === "bombs", JSON.stringify((await stored()).resume?.run.prep));
  await reload();
  await press("continue");
  check("상점에서 닫았다 열어도 다시 묻지 않고 남는다", (await p.locator("button[data-prep]").count()) === 0 && (await p.locator(".panel.shop").count()) > 0 && (await stored()).resume?.run.prep === "bombs");
  await press("next-stage");
  await p.waitForTimeout(1500);
  const was = await p.evaluate(() => window.__pop.sight().time);
  await reload();
  const live = (await stored()).live;
  check("15스테이지 도중 저장에 고른 것이 실린다", live?.run.prep === "bombs" && JSON.stringify(live.snap).includes('"bombs"'), JSON.stringify(live?.run.prep));
  await press("continue");
  const back = await p.evaluate(() => window.__pop.sight().time);
  check("15스테이지 하던 자리 그대로", Math.abs(back - was) < 0.6, `${was} → ${back}`);
  await press("resume");
  await p.waitForTimeout(800);
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 상자를 여는 화면: 열기 전·하나 연 뒤에 닫아도 깬 스테이지와 남은 상자·받은 보상이 남는다. 대왕 뒤의 상자에서 닫아도 완주가 남는다
{
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const reload = async () => {
    await p.reload();
    await p.waitForTimeout(600);
  };
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  const chestText = () => p.evaluate(() => [...document.querySelectorAll("#overlay h2, #overlay .reward, #overlay button[data-act^=chest]")].map((e) => e.innerText.replace(/\s+/g, " ")).join(" | "));
  /** 고르는 창(갈래)이 뜨면 1번 */
  const choose = async () => {
    for (let k = 0; k < 20 && (await p.locator("#overlay button.card").count()); k++) {
      await p.keyboard.press("Digit1");
      await p.waitForTimeout(200);
    }
  };
  /** 상자 둘(대왕 뒤에는 하나)을 들고 스테이지를 깬다 */
  const clearWithChests = async (kinds) => {
    await p.evaluate((ks) => {
      for (const k of ks) window.__pop.hold(k);
      window.__pop.win();
    }, kinds);
    for (let i = 0; i < 60 && !(await p.locator('#overlay button[data-act="chest"]').count()); i++) {
      await p.waitForTimeout(500);
      await choose();
    }
    return (await p.locator('#overlay button[data-act="chest"]').count()) === 1;
  };
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  check("상자: 스테이지를 깨면 상자 화면", await clearWithChests(["elite", "boss"]));
  const first = await chestText();
  await reload();
  const label = await p.locator("#overlay .btn.resume").innerText().catch(() => "");
  check("상자 화면에서 닫으면 제목에 '상자 열기'", /STAGE 1/.test(label) && label.includes("상자 열기"), label);
  await press("continue");
  check("같은 상자 화면", (await chestText()) === first, `${first} → ${await chestText()}`);
  await press("chest");
  await choose();
  await p.waitForTimeout(400);
  const opened = await chestText();
  await reload();
  await press("continue");
  await choose();
  check("하나 연 뒤에 닫아도 받은 보상과 남은 상자가 그대로", (await chestText()) === opened, `${opened} → ${await chestText()}`);
  for (let i = 0; i < 6 && (await p.locator('#overlay button[data-act="chest"]').count()); i++) {
    await press("chest");
    await choose();
  }
  await press("chest-done");
  check("다 열면 정비 상점, 상자 기록은 지워진다", (await p.locator(".panel.shop .later").count()) === 1 && (await stored()).resume?.run.chests === undefined && (await stored()).resume?.run.stageIndex === 0);
  // 대왕 뒤: 14스테이지 상점에서 15로
  await press("later");
  await p.evaluate((carry) => {
    const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1"));
    s.resume.run.stageIndex = 13;
    s.resume.carry = carry;
    localStorage.setItem("pop-club-survivors-save-v1", JSON.stringify(s));
  }, builds.olly["15"]);
  await reload();
  await press("continue");
  await press("next-stage");
  await p.waitForTimeout(800);
  const wins = (await stored()).wins ?? 0;
  check("대왕 뒤의 상자 화면", await clearWithChests(["boss"]));
  await reload();
  await press("continue");
  check("대왕 뒤의 상자 화면에서 닫아도 다시 열린다", (await p.locator('#overlay button[data-act="chest"]').count()) === 1, (await p.locator("#overlay").innerText()).replace(/\s+/g, " ").slice(0, 200));
  for (let i = 0; i < 6 && (await p.locator('#overlay button[data-act="chest"]').count()); i++) {
    await press("chest");
    await choose();
  }
  await press("chest-done");
  await p.locator("#overlay .result-head").waitFor({ timeout: 30000 }).catch(() => {});
  const end = await stored();
  check("결과 화면과 완주 기록, 이어 할 판은 없다", (await p.locator("#overlay .result-head").count()) === 1 && end.wins === wins + 1 && end.resume === undefined && end.live === undefined, JSON.stringify([wins, end.wins, !!end.resume, !!end.live]));
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 되감기와 잃음: 실제로 맞아 쓰러진 직후, 깬 직후(정산 전), 카드를 다시 뽑고 고른 직후에 새로고침
for (const what of ["death", "clear", "redraw"]) {
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, base);
  const errs = [];
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const reload = async () => {
    await p.reload();
    await p.waitForTimeout(600);
  };
  const time = () => p.evaluate(() => window.__pop.sight().time);
  const label = () => p.locator("#overlay .btn.resume").innerText().catch(() => "");
  await press("start");
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  if (what === "death") {
    // 가만히 서서 방울에 맞아 쓰러진다 (점검 함수 fall은 판 상태를 바꾸지 않아 이 구멍을 못 잡았다)
    const hp = () => p.evaluate(() => document.querySelector("#hud").innerText.match(/(\d+)\/\d+/)?.[1]);
    for (let i = 0; i < 1500 && (await hp()) !== "0"; i++) await p.waitForTimeout(40);
    await reload();
    const l = await label();
    check("맞아 쓰러진 직후에 닫으면 되감기지 않고 '결과 보기'", /결과 보기/.test(l), l);
    await press("continue");
    check("이어 하면 결과 화면", (await p.locator("#overlay .result-head").count()) === 1);
  } else if (what === "clear") {
    await p.evaluate(() => window.__pop.win());
    for (let i = 0; i < 500 && (await time()) < 89.9; i++) await p.waitForTimeout(20);
    await p.waitForTimeout(100);
    await reload();
    await press("continue");
    const choose = async () => {
      if (await p.locator('#overlay button[data-act="resume"]').count()) await press("resume");
      for (let k = 0; k < 30 && (await p.locator("#overlay button.card").count()) && !(await p.locator(".panel.shop .later").count()); k++) {
        await p.keyboard.press("Digit1");
        await p.waitForTimeout(250);
      }
    };
    for (let i = 0; i < 20 && !(await p.locator(".panel.shop .later").count()); i++) {
      await choose();
      await p.waitForTimeout(300);
    }
    check("깬 직후에 닫아도 스테이지를 다시 하지 않고 정산으로", (await p.locator(".panel.shop .later").count()) === 1, (await p.locator("#overlay").innerText()).replace(/\s+/g, " ").slice(0, 200));
  } else {
    const cards = () => p.evaluate(() => [...document.querySelectorAll("#overlay button.card")].map((e) => e.innerText.replace(/\s+/g, " ")).join(" | "));
    const left = () => p.locator("#overlay .redraw small").innerText().catch(() => "");
    await p.evaluate(() => window.__pop.xp(400));
    await p.waitForSelector("#overlay button.card", { timeout: 8000 });
    await p.waitForTimeout(600);
    await p.keyboard.press("KeyR");
    await p.waitForTimeout(600);
    const [was, n] = [await cards(), await left()];
    // 새로고침 직전에 적는 것(pagehide) 없이 강제로 꺼져도: 지금 저장된 것만으로 본다
    const stored = await p.evaluate(() => localStorage.getItem("pop-club-survivors-save-v1"));
    await p.evaluate((v) => addEventListener("pagehide", () => localStorage.setItem("pop-club-survivors-save-v1", v)), stored);
    await reload();
    await press("continue");
    await press("resume");
    await p.waitForSelector("#overlay button.card", { timeout: 8000 }).catch(() => {});
    check("다시 뽑은 뒤 강제로 꺼도 같은 카드·같은 남은 횟수", was !== "" && (await cards()) === was && (await left()) === n, `${n} ${was} → ${await left()} ${await cards()}`);
  }
  check("화면 오류 없음", errs.length === 0, errs.join("; "));
  await ctx.close();
}
// 판을 바꾸는 점검 함수: 자동화 표시를 끈 브라우저(사람의 보통 화면)에는 없고, ?dev에서 쓴 판은 기록에 남지 않는다
{
  const plain = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
  const run = async (query) => {
    const ctx = await plain.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript((s) => {
      if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
      localStorage.setItem("pop-club-survivors-hints-seen", "3");
    }, base);
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(url + query);
    await p.waitForTimeout(600);
    const hooks = await p.evaluate(() => ({ webdriver: navigator.webdriver, mutators: ["win", "heal", "guest", "prism", "seek", "xp", "give", "start", "tick", "pin"].filter((k) => typeof window.__pop[k] === "function"), read: ["sight", "peek", "perf", "perfReset"].filter((k) => k in window.__pop) }));
    return { p, ctx, errs, hooks };
  };
  const normal = await run("");
  check("보통 화면: 판을 바꾸는 함수가 없고 읽기용은 있다", normal.hooks.webdriver === false && normal.hooks.mutators.length === 0 && normal.hooks.read.length === 4, JSON.stringify(normal.hooks));
  check("화면 오류 없음", normal.errs.length === 0, normal.errs.join("; "));
  await normal.ctx.close();
  const dev = await run("?dev");
  check("?dev: 함수가 있다", dev.hooks.mutators.includes("win"), JSON.stringify(dev.hooks));
  const record = () => dev.p.evaluate(() => { const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")); return JSON.stringify([s.runs, s.coins, s.achievements, s.characters, s.resume ?? null]); });
  const before = await record();
  await dev.p.locator('#overlay button[data-act="start"]').first().click();
  await dev.p.waitForTimeout(400);
  await dev.p.locator(".char:not(.locked)").first().click();
  await dev.p.waitForTimeout(800);
  await dev.p.evaluate(() => window.__pop.fall());
  await dev.p.locator("#overlay .result-in").waitFor({ timeout: 30000 }).catch(() => {});
  await dev.p.waitForTimeout(800);
  const after = await record();
  // 판을 시작하며 적은 이어 하기는 점검 함수를 부르기 전의 것이라 남는다: 나머지는 그대로여야 한다
  const same = JSON.stringify(JSON.parse(before).slice(0, 4)) === JSON.stringify(JSON.parse(after).slice(0, 4));
  check("?dev에서 함수를 쓴 판은 기록·코인·업적에 남지 않는다", same && /시험 판/.test(await dev.p.locator("#overlay").innerText()), `${before.slice(0, 120)} → ${after.slice(0, 120)}`);
  check("화면 오류 없음", dev.errs.length === 0, dev.errs.join("; "));
  await dev.ctx.close();
  // 주소의 #auto: 보통 화면에서는 봇이 붙지 않고, ?dev에서는 rec를 붙여도 시험 판이다
  const typed = await run("#auto-olly-rec-x8");
  await typed.p.waitForTimeout(4000);
  check("보통 화면: #auto를 무시한다", (await typed.p.locator('#overlay button[data-act="start"]').count()) === 1 && (await typed.p.evaluate(() => window.__pop.screen)) !== "play", await typed.p.evaluate(() => window.__pop.screen));
  await typed.ctx.close();
  const bot = await run("?dev#auto-olly-rec-x8");
  const base0 = JSON.parse(base);
  await bot.p.waitForFunction(() => window.__pop.screen === "play", null, { timeout: 30000 });
  await bot.p.waitForTimeout(1500);
  const kept = await bot.p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1")));
  check("?dev의 #auto 봇은 시험 판이다", kept.runs === base0.runs && kept.coins === base0.coins && (kept.resume ?? null) === null, JSON.stringify([kept.runs, kept.coins, !!kept.resume]));
  check("화면 오류 없음", typed.errs.length + bot.errs.length === 0, [...typed.errs, ...bot.errs].join("; "));
  await bot.ctx.close();
  await plain.close();
}
await b.close();
server.close();
console.log(failed ? `${failed}개 실패` : "모두 통과");
process.exit(failed ? 1 : 0);
