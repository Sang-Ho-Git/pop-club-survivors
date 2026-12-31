/**
 * 끝없는 밤 점검: 봇(쓰러지지 않음)으로 16스테이지부터 x8로 돌리며 스테이지마다 판 시간·방울 수·프레임 간격·오류·멈춤을 적는다.
 *   npm run build:web && node tools/endless-run.mjs [--chars olly,cue,fizzy] [--from 16] [--to 40] [--speed 8] [--out 폴더]
 * 캐릭터마다 차례로 돈다 (프레임 시간을 재므로 나란히 돌리지 않는다). 시작 빌드는 시험 판의 15스테이지 빌드다.
 * 결과: <out>/<캐릭터>.json, report.md, 스테이지 중간 캡처. 오류·멈춤이 있거나 끝까지 못 가면 종료 코드 1.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const chars = arg("chars", "olly,cue,fizzy").split(",");
const FROM = Number(arg("from", "16"));
const TO = Number(arg("to", "40"));
const SPEED = Number(arg("speed", "8"));
const OUT = resolve(arg("out", "endless-out"));
mkdirSync(OUT, { recursive: true });
// 시험 판 빌드(dev-builds.js)를 같은 폴더에서 읽어야 해서 파일로 연다
const url = new URL("../dist/pop-club-survivors.html", import.meta.url).href;
const browser = await chromium.launch();
const report = [`# 끝없는 밤 ${FROM}~${TO}스테이지 (x${SPEED}, 쓰러지지 않는 봇)`, ""];
let bad = 0;

for (const ch of chars) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  const p = await ctx.newPage();
  const problems = [];
  p.on("pageerror", (e) => problems.push(`화면 오류: ${e.message}`));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && problems.push(`콘솔 ${m.type()}: ${m.text()}`));
  await p.goto(`${url}#auto-${ch}-s${FROM}-endless-god-x${SPEED}-nonews`);
  const rows = [];
  let row = null;
  let last = "";
  let since = Date.now();
  const flush = async () => {
    if (!row) return;
    const gaps = await p.evaluate(() => {
      const g = [...window.__pop.perf.gaps].sort((a, b) => a - b);
      window.__pop.perfReset();
      return g;
    });
    const at = (q) => +(gaps[Math.floor((gaps.length - 1) * q)] ?? 0).toFixed(1);
    rows.push({ ...row, wall: Math.round((Date.now() - row.began) / 1000), frame50: at(0.5), frame95: at(0.95), frames: gaps.length });
    row = null;
  };
  const began = Date.now();
  while (Date.now() - began < 45 * 60000) {
    await p.waitForTimeout(500);
    const s = await p.evaluate(() => {
      const d = window.__pop;
      return { screen: d.screen, stage: d.stage, time: d.time ?? 0, enemies: d.enemies ?? 0, balls: d.balls ?? 0, hazards: d.hazards ?? 0, goal: document.querySelector("#hud .goal")?.textContent ?? "", text: document.querySelector("#overlay")?.textContent.slice(0, 80) ?? "" };
    });
    if (s.screen === "play") {
      if (row && row.stage !== s.stage) await flush();
      if (!row) row = { stage: s.stage, began: Date.now(), seconds: 0, enemies: 0, balls: 0, hazards: 0, shot: false, goal: s.goal };
      row.seconds = Math.max(row.seconds, Math.round(s.time));
      row.enemies = Math.max(row.enemies, s.enemies);
      row.balls = Math.max(row.balls, s.balls);
      row.hazards = Math.max(row.hazards, s.hazards);
      if (!row.shot && s.time > 25) {
        row.shot = true;
        await p.screenshot({ path: `${OUT}/${ch}-s${s.stage}.jpg`, type: "jpeg", quality: 60 });
      }
      if (s.stage > TO) break;
    }
    if (s.screen === "result") {
      problems.push(`결과 화면이 떴다 (${s.stage}스테이지): ${s.text}`);
      break;
    }
    const now = `${s.screen}|${s.stage}|${Math.round(s.time)}|${s.text}`;
    if (now !== last) {
      last = now;
      since = Date.now();
    } else if (Date.now() - since > 30000) {
      problems.push(`30초 멈춤: ${now}`);
      await p.screenshot({ path: `${OUT}/${ch}-stuck.jpg`, type: "jpeg", quality: 60 });
      break;
    }
  }
  await flush();
  const done = rows.filter((r) => r.stage <= TO);
  if ((done.at(-1)?.stage ?? 0) < TO) problems.push(`${TO}스테이지까지 못 감 (마지막 ${done.at(-1)?.stage ?? "-"})`);
  writeFileSync(`${OUT}/${ch}.json`, JSON.stringify({ rows: done, problems }, null, 1));
  report.push(`## ${ch} (문제 ${problems.length}건)`, "", "| 스테이지 | 판 시간(초) | 방울 최대 | 공 최대 | 예고 최대 | 프레임 간격 중앙/95%(ms) | 목표 |", "|---|---|---|---|---|---|---|", ...done.map((r) => `| ${r.stage} | ${r.seconds} | ${r.enemies} | ${r.balls} | ${r.hazards} | ${r.frame50} / ${r.frame95} | ${r.goal} |`), "", ...problems.map((x) => `- ${x}`), "");
  writeFileSync(`${OUT}/report.md`, `${report.join("\n")}\n`);
  console.log(`${ch}: ${done.length}스테이지, 문제 ${problems.length}건`);
  bad += problems.length;
  await ctx.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
