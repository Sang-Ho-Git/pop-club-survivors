/**
 * 마우스 없이 메뉴를 다 오갈 수 있는지 점검: 가상 게임패드(방향 패드 네 방향)와 방향키, Tab 키로 화면마다 초점을 돌려,
 * 켜진 단추·펼침 줄 가운데 닿지 않는 것, 초점 표시가 안 보이는 것, 화면 밖에 남는 것을 적는다.
 *   node tools/focus-check.mjs [--size 1280x800]   (npm run build:web 뒤. 문제가 있으면 종료 코드 1)
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const page = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const sizeArg = process.argv.indexOf("--size");
const [W, H] = (sizeArg >= 0 ? process.argv[sizeArg + 1] : "1280x720").split("x").map(Number);
const save = JSON.parse(readFileSync(fileURLToPath(new URL("./saves/meta2500.json", import.meta.url)), "utf8"));
save.wins = Math.max(1, save.wins ?? 0);
save.bestStage = 15;
// 솜씨 별 셋 (완주·하드·끝없는 밤 20): 캐릭터 카드에 '새 옷' 단추가 붙는다
save.characters.olly = { ...save.characters.olly, runs: 9, wins: 2, bestStage: 15, endlessBest: 25 };
save.feats = { ...save.feats, hardWinners: ["olly"] };

/** 단추는 글이 아니라 이름표(data-act)로 찾는다: 글을 고쳐도 깨지지 않게 */
const click = (act) => async (p) => {
  await p.locator(`#overlay button[data-act="${act}"]`).first().click();
  await p.waitForTimeout(200);
};
const start = async (p) => {
  await click("start")(p);
  await p.locator(".char:not(.locked)").first().click();
  await p.waitForTimeout(600);
};
const giveUp = async (p) => {
  await start(p);
  await p.waitForTimeout(8000); // 무기가 방울을 맞혀야 결과에 무기 막대(펼침 줄)가 생긴다
  await p.keyboard.press("Escape");
  await click("give-up")(p);
  await p.waitForTimeout(900);
};
const dex = (tab) => [click("dex"), async (p) => { await p.locator(`[data-dex-tab="${tab}"]`).click(); await p.waitForTimeout(200); }];

/** [화면 이름, 가는 길] */
const SCREENS = [
  ["제목", []],
  ["캐릭터 선택", [click("start")]],
  ["새 옷 단추", [click("start"), async (p) => { if ((await p.locator(".skin-btn").count()) === 0) throw new Error("새 옷 단추가 없다"); }]],
  ["장난 펼침", [click("start"), click("pranks")]],
  ["끝없는 밤 선택", [click("endless")]],
  ["오늘의 도전", [click("daily")]],
  ...["characters", "weapons", "enemies", "achievements", "records"].map((t) => [`도감 ${t}`, dex(t)]),
  ["설정", [click("settings")]],
  ["세이브", [click("settings"), click("saves")]],
  ["키 설정", [click("settings"), click("keys")]],
  ["영구 강화", [click("meta")]],
  ["꾸미기", [click("decor")]],
  ["일시정지", [start, async (p) => { await p.keyboard.press("Escape"); await p.waitForTimeout(200); }]],
  ["결과", [giveUp]],
];

const browser = await chromium.launch();
let problems = 0;

/** 지금 초점: 몇 번째 대상인지, 표시(테두리·그림자)가 보이는지, 화면 안인지 */
const probe = (p) =>
  p.evaluate(() => {
    // 게임의 패드 이동과 같은 대상: 숨은 것은 뺀다
    const all = [...document.querySelectorAll("#overlay button:not(:disabled), #overlay summary")].filter((e) => e.getClientRects().length > 0);
    const a = document.activeElement;
    const i = all.indexOf(a);
    if (i < 0) return { i, total: all.length };
    const s = getComputedStyle(a);
    const r = a.getBoundingClientRect();
    return { i, total: all.length, label: a.textContent.trim().slice(0, 24), ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, seen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
  });

async function open(steps, pad) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, locale: "ko-KR" });
  await ctx.addInitScript((s) => {
    localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
  }, JSON.stringify(save));
  if (pad) {
    await ctx.addInitScript(() => {
      window.__pad = { connected: false, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      navigator.getGamepads = () => [window.__pad];
    });
  }
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`file://${page}`);
  await p.waitForTimeout(500);
  for (const step of steps) await step(p);
  return { ctx, p, errors };
}

/** 화면이 두 번 그려질 때까지: 느린 기계에서 시간으로만 기다리면 게임이 누름이나 뗌을 못 보고 지나간다 */
const frames = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const press = async (p, button) => {
  await p.evaluate((b) => (window.__pad.buttons[b] = { pressed: true, value: 1 }), button);
  await frames(p);
  await p.evaluate((b) => (window.__pad.buttons[b] = { pressed: false, value: 0 }), button);
  await frames(p);
  await p.waitForTimeout(60);
};

/** 화면마다 세 가지 길. 거의 기다리는 시간이라 넷씩 함께 돈다 (하나씩이면 5분) */
const jobs = SCREENS.flatMap(([name, steps]) => ["패드", "방향키", "키보드"].map((way) => [name, steps, way]));
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [name, steps, way] = job;
    const { ctx, p, errors } = await open(steps, way === "패드");
    if (way === "패드") await p.evaluate(() => (window.__pad.connected = true));
    const total = (await probe(p)).total;
    const reached = new Set();
    const bad = [];
    const look = async () => {
      const s = await probe(p);
      if (s.i < 0) return -1;
      if (!reached.has(s.i)) {
        if (!s.ring) bad.push(`초점 표시 없음: ${s.label}`);
        if (!s.seen) bad.push(`화면 밖: ${s.label}`);
      }
      reached.add(s.i);
      return s.i;
    };
    if (way !== "키보드") {
      const step = way === "패드" ? (dir) => press(p, dir) : async (dir) => {
        // 긴 화면에서는 다음 단추가 멀면 화면이 먼저 밀린다: 초점이 옮겨 갈 때까지 누른다
        const was = await p.evaluate(() => (window.__was = document.activeElement) && scrollY);
        for (let k = 0, y = was; k < 60; k++) {
          await p.keyboard.press({ 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight" }[dir]);
          await p.waitForTimeout(k ? 20 : 60);
          const now = await p.evaluate(() => [document.activeElement !== window.__was, scrollY]);
          if (now[0] || now[1] === y) break;
          y = now[1];
        }
      };
      // 패드는 화면에 놓인 자리를 따라 움직인다: 닿은 칸마다 네 방향을 눌러 넓혀 간다
      await step(13);
      const todo = [await look()].filter((i) => i >= 0);
      for (const from of todo)
        for (const dir of [12, 13, 14, 15]) {
          await p.evaluate((i) => [...document.querySelectorAll("#overlay button:not(:disabled), #overlay summary")].filter((e) => e.getClientRects().length > 0)[i]?.focus(), from);
          await step(dir);
          const known = reached.size;
          const at = await look();
          if (reached.size > known) todo.push(at);
        }
    } else {
      for (let k = 0; k < total + 4; k++) {
        await p.keyboard.press("Tab");
        await look();
      }
    }
    if (reached.size < total) bad.push(`닿지 않음 ${total - reached.size}/${total}`);
    bad.push(...errors.map((e) => `오류: ${e}`));
    problems += bad.length;
    console.log(`${bad.length ? "✗" : "✓"} ${name} (${way}) ${reached.size}/${total}${bad.length ? `: ${bad.slice(0, 4).join(" / ")}` : ""}`);
    await ctx.close();
  }
}
await Promise.all([1, 2, 3, 4].map(worker));
// 패드 A로 옷을 갈아입으면 초점이 그 단추에 남는다
{
  const { ctx, p, errors } = await open([click("start")], true);
  await p.evaluate(() => (window.__pad.connected = true));
  await press(p, 13);
  await p.locator(".skin-btn").first().focus();
  await press(p, 0);
  const kept = await p.evaluate(() => [document.activeElement?.className, document.activeElement?.textContent]);
  const ok = kept[0] === "skin-btn" && kept[1] === "기본 옷 입기" && errors.length === 0;
  if (!ok) problems++;
  console.log(`${ok ? "✓" : "✗"} 옷 갈아입기 뒤 초점 (패드) ${kept.join(" ")}`);
  await ctx.close();
}
await browser.close();
console.log(problems ? `문제 ${problems}건` : "모두 통과");
process.exit(problems ? 1 : 0);
