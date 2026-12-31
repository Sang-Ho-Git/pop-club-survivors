/** 창이 나오는 장면들: 실제 단추를 눌러 들어가고, 마우스는 사람처럼 움직인다 */
import { FULL, PLAIN } from "./open.mjs";

const press = (p, sel) => p.evaluate((s) => { const b = document.querySelector(s); if (!b) throw new Error(`단추가 없다: ${s}`); b.click(); }, sel);
const has = (p, sel) => p.evaluate((s) => !!document.querySelector(s), sel);
/** 마우스 길: [프레임, x, y] 사이를 천천히 떠나 천천히 닿게. 이 도구의 화면 좌표(1920×1080) */
const mouse = (keys) => async (p, i) => {
  let a = keys[0], b = keys[0];
  for (const k of keys) { if (k[0] <= i) a = k; if (k[0] > i) { b = k; break; } b = k; }
  const t = b[0] > a[0] ? Math.min(1, (i - a[0]) / (b[0] - a[0])) : 1;
  const m = t * t * t * (10 - 15 * t + 6 * t * t);
  const x = a[1] + (b[1] - a[1]) * m, y = a[2] + (b[2] - a[2]) * m + Math.sin(m * Math.PI) * 14;
  await p.mouse.move(x, y);
  await p.evaluate(([x, y]) => { window.__cursor = [x, y]; }, [x, y]);
};

export const select = {
  name: "select", save: FULL, frames: 130,
  async prep(p, go) {
    await go(p, 40);
    await press(p, '#overlay button[data-act="start"]');
    await p.mouse.move(515, 430);
    await go(p, 60);
  },
  // 한 친구에서 다음 친구로 톡톡 옮겨 다닌다
  during: mouse([[0, 515, 430], [18, 515, 400], [28, 708, 600], [36, 712, 603], [46, 898, 395], [54, 902, 398], [64, 1088, 598], [72, 1092, 602], [82, 1278, 392], [90, 1282, 394], [100, 1470, 600]]),
};

/** 새 친구: 쿠션 팡 149번인 세이브로 1스테이지를 실제로 하다 쓰러진다. 이 판의 첫 쿠션 팡으로 통통이 열린다 */
export const newfriend = {
  name: "newfriend", frames: 190,
  save: { ...PLAIN, runs: 4, wins: 0, bestStage: 3, unlocked: ["olly", "fizzy"], characters: {}, totals: { cushionPops: 149, reached: 8 } },
  async prep(p, go) {
    await go(p, 40);
    await p.evaluate(() => window.__seed(77));
    await press(p, '#overlay button[data-act="start"]');
    await go(p, 30);
    for (let k = 0; k < 3 && (await has(p, ".char")); k++) { await press(p, ".char:not(.locked)"); await go(p, 30); }
    await p.evaluate(() => window.__start({ attach: true, seed: 8, mortal: true, cushion: 3, quietFrom: 1000 }));
    for (let i = 0; i < 700 && !(await has(p, ".result-head")); i++) await go(p, 30, true);
    if (!(await has(p, ".unlock-card"))) throw new Error("새 친구가 열리지 않았다");
    await p.mouse.move(2, 2);
    await p.evaluate(() => { window.__cursor = null; });
  },
};
/** 완주의 순간: 밤이 밝고 친구들이 모인다 */
export const ending = {
  name: "ending", save: { ...FULL, wins: 0 }, frames: 330,
  async prep(p, go) {
    await p.evaluate(() => window.__start({ ch: "olly", stage: 15, seed: 9, quietFrom: 0, noPick: true }));
    await p.evaluate(() => { window.__noWords = true; });
    await go(p, 180, true);
    await p.evaluate(() => window.__pop.win(true));
    for (let i = 0; i < 400 && !(await p.evaluate(() => window.__pop.peek().ending)); i++) {
      await go(p, 6);
      await p.evaluate(() => document.querySelector("#overlay button[data-act^=chest]")?.click());
    }
    if (!(await p.evaluate(() => window.__pop.peek().ending))) throw new Error("완주 장면이 뜨지 않았다");
  },
};
/** 상자에서 무기가 진화한다 */
export const evolve = {
  name: "evolve", frames: 150,
  async prep(p, go) {
    await p.evaluate(() => window.__start({ ch: "olly", stage: 9, seed: 9, noPick: true }));
    await go(p, 120, true);
    await p.evaluate(() => { window.__pop.hold("elite"); window.__pop.seek(-0.5); });
    for (let i = 0; i < 100 && !(await has(p, "#overlay button[data-act=chest]")); i++) await go(p, 6);
    await go(p, 20);
  },
  async during(p, i) { if (i === 24) await press(p, "#overlay button[data-act=chest]"); },
};
/** 제목 화면의 밤: 단추 판만 걷고 배경(친구들·떠다니는 방울·팡 쇼)을 그대로 찍는다. 이 위에 로고를 얹는다 */
export const night = {
  name: "night", save: FULL, frames: 260,
  async prep(p, go) {
    await p.addStyleTag({ content: "#overlay{visibility:hidden!important;background:none!important}" });
    await go(p, 60);
  },
};
