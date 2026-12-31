/**
 * 점검 도구용: 새 판에서 바로 '마지막 준비'와 완주 장면까지 간다 (focus-check·keys-check·resume-check).
 * 첫 정비 상점의 저장에서 스테이지 번호를 14 앞으로 옮겨 다시 읽고, 스테이지는 __pop.win()으로 깬다.
 * 메뉴를 넘기는 데는 마우스 대신 단추의 click()을 부른다 (입력 장치를 바꾸지 않게).
 */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const KEY = "pop-club-survivors-save-v1";

<<<<<<< HEAD
/** stop()이 참이 될 때까지 열린 창의 첫 단추를 누른다 */
async function skip(p, stop, what) {
  // 다른 점검과 나란히 돌리면 판이 느리게 흘러 넉넉히 기다린다
  for (let i = 0; i < 400; i++) {
=======
/**
 * stop()이 참이 될 때까지 열린 창의 첫 단추를 누른다. win이면 판이 도는 동안 5초마다 __pop.win()을 다시 부른다:
 * 느린 CI에서 한 번 부른 것이 먹지 않으면 90초짜리 스테이지를 그냥 돌다 시간 초과가 났다 (12/31, 원인은 그때 화면을 남기지 않아 못 가렸다).
 */
async function skip(p, stop, what, win = false) {
  const until = Date.now() + 120_000;
  let called = 0;
  while (Date.now() < until) {
>>>>>>> f728e7cbd86bf5d7b4e5e6e7648831f4ebe7f919
    if (await p.evaluate(stop)) return;
    const again = win && Date.now() - called > 5000;
    const playing = await p.evaluate((again) => {
      const o = document.querySelector("#overlay");
      if (o.hidden) {
        const on = window.__pop.peek().screen === "play";
        if (on && again) window.__pop.win();
        return on;
      }
      if (!o.querySelector("[data-prep]")) (o.querySelector('button[data-act="next-stage"]') ?? o.querySelector("button:not(:disabled)"))?.click();
      return false;
    }, again);
    if (again && playing) called = Date.now();
    await p.waitForTimeout(300);
  }
  const at = await p.evaluate(() => ({ peek: window.__pop.peek(), focus: document.hasFocus(), stage: document.querySelector("#hud .stage-tag")?.textContent, overlay: document.querySelector("#overlay").hidden ? "" : document.querySelector("#overlay").innerText.replace(/\s+/g, " ").slice(0, 300) }));
  throw new Error(`${what}에 가지 못함: ${JSON.stringify(at)}`);
}
const press = async (p, sel) => {
  const done = await p.evaluate((s) => {
    const b = document.querySelector(s);
    b?.click();
    return !!b;
  }, sel);
  if (!done) {
    const at = await p.evaluate((k) => ({ screen: window.__pop.peek().screen, text: document.querySelector("#overlay").innerText.slice(0, 200), resume: !!JSON.parse(localStorage.getItem(k) ?? "{}").resume }), KEY);
    throw new Error(`단추 없음 ${sel}: ${JSON.stringify(at)}`);
  }
};

export async function toPrep(p) {
  await press(p, '#overlay button[data-act="start"]');
  await p.waitForTimeout(200);
  await press(p, "#overlay .char:not(.locked)");
  await p.waitForTimeout(600);
  await skip(p, () => !!document.querySelector(".panel.shop .later"), "첫 정비 상점", true);
  // 상점에서 제목으로 나온 뒤에 고친다 (열려 있는 판이 다시 적지 않게)
  await press(p, '#overlay button[data-act="later"]');
  await p.waitForTimeout(400);
  await p.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.resume.run.stageIndex = 12;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await p.reload();
  await p.waitForTimeout(600);
  await press(p, '#overlay button[data-act="continue"]');
  await p.waitForTimeout(300);
  await press(p, '#overlay button[data-act="next-stage"]');
  await p.waitForTimeout(600);
  await skip(p, () => !!document.querySelector("#overlay [data-prep]"), "마지막 준비", true);
}

/** 완주 장면이 도는 중 (결과 창은 아직) */
export const onEnding = () => window.__pop.peek().screen === "result" && document.querySelector("#overlay").hidden;

/** 마지막 준비에서 prep을 고르고 15스테이지를 깨 완주 장면까지 */
export async function toEnding(p, prep = "lunch") {
  await p.waitForTimeout(500); // 마지막 준비는 뜬 지 0.4초 안의 누름을 받지 않는다
  await press(p, `#overlay [data-prep="${prep}"]`);
  await p.waitForTimeout(300);
  await skip(p, () => document.querySelector("#overlay").hidden && window.__pop.peek().screen === "play", "15스테이지");
  await p.waitForTimeout(600);
  await skip(p, () => window.__pop.peek().screen === "result", "완주", true);
}

/** 다시 읽는 길이 있는 점검은 로컬 HTTP로 띄운다: file://은 헤드리스 Chromium에서 다시 읽은 뒤 저장소가 옛 값으로 보일 때가 있다 */
export async function serveGame() {
  const html = readFileSync(new URL("../dist/pop-club-survivors.html", import.meta.url));
  const server = createServer((_q, r) => r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  server.unref();
  return `http://127.0.0.1:${server.address().port}/`;
}
