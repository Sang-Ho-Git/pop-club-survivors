/**
 * 세이브 퍼즈: 손으로 고쳤거나 다른 버전에서 온 것 같은 세이브를 넣고 게임이 죽지 않는지 브라우저에서 눌러 본다.
 *   npm run build:web && node tools/save-fuzz.mjs [--count 200] [--from 0] [--workers 2] [--fps 20]
 * 바탕 세이브(기록이 쌓인 것, 정비 상점에서 이어 할 판, 판 도중의 하던 자리)의 값을 시드대로 망가뜨려
 * 제목 → 이어 하기 → 캐릭터 고르기 → 판 시작 → 도감·강화·꾸미기·설정·세이브 내보내기를 돈다.
 * 문제: 화면 오류, 빈 화면, 화면 글의 NaN·undefined·[object, 내보낸 세이브를 다시 읽지 못함.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? Number(process.argv[i + 1]) : d;
};
const COUNT = arg("count", 200);
const FROM = arg("from", 0);
const WORKERS = arg("workers", 2);
/** 초당 프레임. 글 화면과 오류를 보는 점검이라 덜 그려도 되고, 그리기를 CPU로 하는 기계에서 시간을 줄인다 (0이면 그대로) */
const FPS = arg("fps", 20);
const KEY = "pop-club-survivors-save-v1";
const file = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");
const html = file("../dist/pop-club-survivors.html");
const server = createServer((_q, r) => r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html));
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

async function open(text) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([k, s]) => {
    if (s !== null && !sessionStorage.getItem("put")) {
      localStorage.setItem(k, s);
      sessionStorage.setItem("put", "1");
    }
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, [KEY, text]);
  if (FPS) await ctx.addInitScript((gap) => {
    const raf = window.requestAnimationFrame.bind(window);
    let last = 0;
    window.requestAnimationFrame = (cb) =>
      raf(function wait(now) {
        // 같은 프레임에 건 것들은 함께 부른다
        if (now !== last && now - last < gap - 2) return void raf(wait);
        last = now;
        cb(now);
      });
  }, 1000 / FPS);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(`${e.message} ${(e.stack ?? "").split("\n")[1]?.trim() ?? ""}`));
  await p.goto(url);
  await p.waitForTimeout(350);
  return { ctx, p, errs };
}

/** 바탕 세이브 셋: 기록만, 상점에서 이어 할 판, 판 도중의 하던 자리 */
async function bases() {
  const rich = JSON.parse(file("./saves/done.json"));
  const all = JSON.parse(file("./saves/meta2500-all.json"));
  // 업적 받은 날(achievedOn)도 망가뜨릴 수 있게 채운다
  for (const s of [rich, all]) s.achievedOn = Object.fromEntries((s.achieved ?? []).map((id) => [id, "2027-01-02"]));
  const { ctx, p } = await open(JSON.stringify(all));
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  await p.locator('#overlay button[data-act="start"]').click();
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__pop.win());
  for (let i = 0; i < 60 && !(await p.locator(".panel.shop .later").count()); i++) {
    await p.waitForTimeout(400);
    await p.evaluate(() => !document.querySelector("#overlay").hidden && !document.querySelector(".panel.shop") && [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
  }
  const shop = await read();
  await p.locator('#overlay button[data-act="next-stage"]').first().click();
  await p.waitForTimeout(3000);
  await p.evaluate(() => dispatchEvent(new Event("pagehide")));
  const live = await read();
  await ctx.close();
  if (!shop.resume || !live.live) throw new Error("바탕 세이브에 이어 할 판이 없다");
  return [rich, shop, live];
}

/** 시드가 같으면 같은 변형 */
function rng(seed) {
  let s = (seed * 2654435761 + 1) >>> 0;
  return (n) => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s % n;
  };
}
const ODD = () => [-1, 0, 0.5, 999999, 1e15, 9007199254740993, -9e15, "x", "", "12", null, true, false, [], {}, [null], [[1]], { a: 1 }, "gone_id", "constructor", "toString", "__proto__", "hasOwnProperty", "<img src=x>", "ko".repeat(2000), "@HUGE"];
const IDS = ["gone_id", "constructor", "toString", "__proto__", "valueOf", "OLLY"];

/** 값이 있는 모든 자리 (경로) */
function paths(v, at = [], out = []) {
  if (v && typeof v === "object")
    for (const k of Object.keys(v)) {
      out.push([...at, k]);
      paths(v[k], [...at, k], out);
    }
  return out;
}

function mutate(base, seed) {
  const r = rng(seed);
  const save = JSON.parse(JSON.stringify(base));
  const done = [];
  const times = 1 + r(seed % 5 === 0 ? 40 : 4);
  for (let i = 0; i < times; i++) {
    const all = paths(save);
    // 깊은 자리만 고르면 큰 배열(도감·기록)에 몰린다: 절반은 맨 위 칸부터 내려가며 고른다
    let path = all[r(all.length)];
    if (r(2)) {
      path = [];
      for (let v = save; v && typeof v === "object" && Object.keys(v).length && (path.length === 0 || r(3)); v = v[path.at(-1)]) path.push(Object.keys(v)[r(Object.keys(v).length)]);
    }
    let at = save;
    for (const k of path.slice(0, -1)) at = at?.[k];
    const k = path.at(-1);
    if (!at || typeof at !== "object" || k === undefined) continue;
    const how = r(10);
    if (how === 0) {
      delete at[k];
      done.push(`del ${path.join(".")}`);
    } else if (how === 1 && !Array.isArray(at)) {
      // 열쇠 이름을 모르는 것으로
      const id = IDS[r(IDS.length)];
      Object.defineProperty(at, id, { value: at[k], enumerable: true, configurable: true, writable: true });
      delete at[k];
      done.push(`key ${path.join(".")}→${id}`);
    } else if (how === 2 && Array.isArray(at)) {
      at.push(at[k], ODD()[r(ODD().length)]);
      done.push(`push ${path.join(".")}`);
    } else {
      const odd = ODD()[r(ODD().length)];
      at[k] = odd;
      done.push(`${path.join(".")}=${JSON.stringify(odd)?.slice(0, 20)}`);
    }
  }
  let text = JSON.stringify(save).replaceAll('"@HUGE"', "1e999");
  if (seed % 41 === 0) text = text.slice(0, r(text.length));
  if (seed % 37 === 0) {
    text = text.replace(/"version":\d+/, `"version":${[0, 3, 99, '"2"', null][r(5)]}`);
    done.push("version");
  }
  return { text, done };
}

const problems = [];
/** 실제로 열어 본 화면 (도구가 단추를 못 찾고 지나가지 않았는지) */
const seen = {};
async function one(base, seed) {
  const { text, done } = mutate(base, seed);
  const { ctx, p, errs } = await open(text);
  let step = "제목";
  const bad = [];
  const look = async () => {
    seen[step] = (seen[step] ?? 0) + 1;
    const t = await p.evaluate(() => (document.querySelector("#overlay").hidden ? document.querySelector("#hud").innerText : document.querySelector("#overlay").innerText));
    if (!t.trim()) bad.push(`${step}: 빈 화면`);
    const m = /NaN|undefined|\[object|Infinity|-\d+ ?코인/.exec(t);
    if (m) bad.push(`${step}: 화면에 ${m[0]} · ${t.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\n/g, " ")}`);
  };
  const click = async (sel) => {
    const l = p.locator(sel).first();
    if (!(await l.count())) return false;
    await l.click({ timeout: 2000 }).catch(() => {});
    await p.waitForTimeout(200);
    return true;
  };
  const home = async () => {
    await p.reload();
    await p.waitForTimeout(350);
  };
  try {
    await look();
    if (await click('#overlay button[data-act="continue"]')) {
      step = "이어 하기";
      await look();
      if (await click('#overlay button[data-act="next-stage"]')) await p.waitForTimeout(600);
      else if (await click('#overlay button[data-act="resume"]')) await p.waitForTimeout(600);
      await look();
      await home();
    }
    for (const act of ["dex", "meta", "decor", "settings", "daily", "weekly", "endless"]) {
      step = act;
      if (!(await click(`#overlay button[data-act="${act}"]`))) continue;
      await look();
      if (act === "dex") for (let i = 0; i < 5; i++) if (await click(`#overlay [data-dex-tab] >> nth=${i}`)) await look();
      if (act === "meta") for (let i = 0; i < 3; i++) if (await click(`#overlay .char:not(.locked) >> nth=${i * 7}`)) await look();
      await home();
    }
    step = "내보내기·가져오기";
    await click('#overlay button[data-act="settings"]');
    if (await click('#overlay button[data-act="saves"]')) {
      await look();
      const out = await p.evaluate(() => document.querySelector("#overlay textarea")?.value ?? null);
      if (out !== null) {
        await p.locator("#overlay textarea").first().fill(out);
        await click('#overlay button:has-text("붙여넣은 글 읽기")');
        await look();
        const shown = await p.locator("#overlay").innerText();
        if (/읽을 수 없는 세이브|더 새 버전의 게임|글이 비어/.test(shown)) bad.push(`${step}: 내보낸 것을 못 읽음`);
        if (await click('#overlay button[data-act="replace-save"]')) seen["가져오기"] = (seen["가져오기"] ?? 0) + 1;
        await home();
        await look();
      }
    }
    await home();
    step = "판 시작";
    if (await click('#overlay button[data-act="start"]')) {
      await look();
      await click(".char:not(.locked)");
      await click('#overlay button[data-act="discard"]');
      await p.waitForTimeout(900);
      await look();
      // 첫 스테이지를 깨고 상점까지, 그리고 죽어서 결과 화면까지
      await p.evaluate(() => window.__pop.win?.());
      for (let i = 0; i < 30 && !(await p.locator(".panel.shop .later").count()); i++) {
        await p.waitForTimeout(300);
        await p.evaluate(() => !document.querySelector("#overlay").hidden && !document.querySelector(".panel.shop") && [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
      }
      step = "상점";
      await look();
      step = "결과";
      if (await click('#overlay button[data-act="next-stage"]')) {
        await p.waitForTimeout(500);
        await p.evaluate(() => window.__pop.fall());
        await p.locator("#overlay .result-in").waitFor({ timeout: 15000 }).catch(() => bad.push("결과 화면이 안 뜸"));
        await p.waitForTimeout(500);
        await look();
      }
    }
  } catch (e) {
    bad.push(`${step}: ${String(e.message ?? e).split("\n")[0]}`);
  }
  if (errs.length) bad.push(...new Set(errs));
  // 브라우저가 바빠 닫기가 실패해도 점검은 이어 간다
  await ctx.close().catch(() => {});
  if (bad.length) problems.push({ seed, done: done.slice(0, 8), bad: bad.slice(0, 5) });
}

const B = await bases();
let next = FROM;
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    while (next < FROM + COUNT) {
      const seed = next++;
      await one(B[seed % B.length], seed);
      if ((seed - FROM) % 25 === 24) console.log(`… ${seed - FROM + 1}/${COUNT} · 문제 ${problems.length}`);
    }
  }),
);
for (const x of problems.sort((a, b) => a.seed - b.seed)) console.log(`✗ ${x.seed} [${x.done.join(" | ")}] ${x.bad.join(" / ")}`);
console.log("본 화면:", JSON.stringify(seen));
console.log(problems.length ? `문제 ${problems.length}/${COUNT}` : `모두 통과 (${COUNT}가지)`);
await browser.close();
server.close();
process.exit(problems.length ? 1 : 0);
