/**
 * 포도 젤리 길이 창 크기·효과 줄이기·색약 보조·이어 하기 뒤에도 제자리에, 흐려지지 않게 그려지는지 잰다.
 * 그리는 순간의 drawImage를 가로채 화면 자리(카메라에서 계산한 값)와 견주고, 굽는 횟수를 센다.
 *   npm run build:web && node tools/jelly-check.mjs [--shots 폴더]   (문제가 있으면 종료 코드 1)
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const at = process.argv.indexOf("--shots");
const shots = at >= 0 ? process.argv[at + 1] : null;
const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)));
const files = { "/": read("../dist/pop-club-survivors.html"), "/dev-builds.js": read("../dist/dev-builds.js") };
const server = createServer((q, r) => {
  const body = files[q.url.split("?")[0]];
  r.writeHead(body ? 200 : 404, { "content-type": q.url.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" }).end(body);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/`;
const save = read("saves/meta2500.json").toString();
const bandsOf = (n) => JSON.parse(read(`../data/stages/stage${String(n).padStart(2, "0")}.json`)).streams;
const PAD = 40; // web/jelly.ts의 여백

let failed = 0;
const check = (name, ok, info = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${info ? ` (${info})` : ""}`);
  if (!ok) failed++;
};

/** 젤리를 굽는 캔버스에 표시를 하고, 그것을 옮겨 그릴 때의 자리를 적는다 */
const hook = () => {
  const J = (window.__jelly = { bakes: 0, draws: [] });
  const get = HTMLCanvasElement.prototype.getContext;
  const jelly = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (kind, o) {
    // 굽는 캔버스만 alpha를 둔 채 willReadFrequently를 false로 연다 (바닥은 alpha: false)
    if (o && o.willReadFrequently === false && o.alpha === undefined && !jelly.has(this)) {
      jelly.add(this);
      J.bakes++;
    }
    return get.call(this, kind, o);
  };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
    if (jelly.has(img) && a.length === 8) {
      const [sx, , sw, , dx, dy, dw, dh] = a;
      const t = this.getTransform();
      J.draws.push({ sx, sw, dx, dy, dw, dh, iw: img.width, ih: img.height, t: [t.a, t.e, t.f], cw: this.canvas.width, ch: this.canvas.height, v: window.__pop?.sight?.() ?? null });
      if (J.draws.length > 40) J.draws.shift();
    }
    return draw.call(this, img, ...a);
  };
};

/** 마지막 그린 것들이 카메라에서 계산한 자리와 맞는지 */
async function look(p, name, stage) {
  await p.evaluate(() => (window.__jelly.draws.length = 0));
  let J = null;
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(200);
    // 주인공을 띠 위에 세워 화면에 들어오게 한다
    await p.evaluate((y) => window.__pop.pin?.(0.5, y), (bandsOf(stage)[0].y + bandsOf(stage)[0].h / 2) / 1080);
    J = await p.evaluate(() => window.__jelly);
    if (J.draws.length >= 8) break;
  }
  const bands = bandsOf(stage);
  if (!J || J.draws.length === 0) return check(`${name}: 젤리가 그려진다`, false);
  let worst = 0;
  let up = 0;
  let wide = 0;
  for (const d of J.draws.slice(-8)) {
    const scale = d.cw / (d.v.hw * 2);
    // 화면 흔들림은 위에서 꺼 둔다
    const dy = Math.min(...bands.map((b) => Math.abs(d.dy - (d.ch / 2 + (b.y - PAD - d.v.y) * scale))));
    worst = Math.max(worst, dy / scale);
    up = Math.max(up, d.dw / d.sw);
    // 화면 안에 보이는 경기장 너비를 다 덮는가
    const left = d.cw / 2 - d.v.x * scale;
    wide = Math.max(wide, Math.abs(d.dx - Math.max(0, Math.floor(left))));
  }
  // 출렁임(1.3)만큼은 어긋나는 것이 정상
  check(`${name}: 제자리`, worst <= 2 && wide <= 2, `세로 ${worst.toFixed(1)}(판 좌표), 왼쪽 ${wide.toFixed(1)}px`);
  check(`${name}: 늘려 그린 배율 1.6 이하`, up <= 1.6, `${up.toFixed(2)}배, 구운 횟수 ${J.bakes}`);
  if (shots) await p.screenshot({ path: `${shots}/jelly-${name.replace(/[^\w가-힣]+/g, "-")}.png` });
  return J;
}

const b = await chromium.launch();
const errs = [];
async function open(hash, { size = [1280, 720], fx = "off", color = false } = {}) {
  const ctx = await b.newContext({ locale: "ko-KR", viewport: { width: size[0], height: size[1] } });
  await ctx.addInitScript(([s, f, c]) => {
    if (!localStorage.getItem("pop-club-survivors-save-v1")) localStorage.setItem("pop-club-survivors-save-v1", s);
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    localStorage.setItem("pop-club-survivors-effects", f);
    localStorage.setItem("pop-club-survivors-shake", "off"); // 흔들림은 화면 전체를 함께 밀어 자리 비교를 흐린다
    if (c) localStorage.setItem("pop-club-survivors-color-assist", "1");
  }, [save, fx, color]);
  await ctx.addInitScript(hook);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto(url + hash);
  await p.waitForTimeout(1500);
  return { ctx, p };
}

// 1) 판 도중에 창 크기를 바꾼다 (전체 화면 전환도 크기 변화로 온다)
for (const stage of [2, 9, 11]) {
  const { ctx, p } = await open(`#auto-olly-s${stage}-god`);
  for (const [w, h] of [[1280, 720], [1920, 1080], [3440, 1440], [960, 540], [2560, 1440], [1024, 768], [1280, 720]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await look(p, `${stage}스테이지 ${w}x${h}`, stage);
  }
  const { bakes } = await p.evaluate(() => window.__jelly);
  check(`${stage}스테이지: 크기를 일곱 번 바꿔도 굽는 것은 띠마다 4번 이하`, bakes <= bandsOf(stage).length * 4, `띠 ${bandsOf(stage).length}개, ${bakes}번`);
  await ctx.close();
}
// 2) 효과 줄이기·색약 보조
for (const [name, opt] of [["효과 줄이기", { fx: "on" }], ["색약 보조", { color: true }]]) {
  const { ctx, p } = await open("#auto-olly-s2-god", opt);
  await look(p, name, 2);
  await ctx.close();
}
// 3) 이어 하기: 2스테이지 도중에 닫았다 열어 이어 한다. 4) 같은 페이지에서 판을 20번 다시 시작해도 다시 굽지 않는다
{
  const { ctx, p } = await open("");
  const press = async (act) => {
    await p.locator(`#overlay button[data-act="${act}"]`).first().click();
    await p.waitForTimeout(400);
  };
  const pick = async () => {
    await p.locator(".char:not(.locked)").first().click();
    await p.waitForTimeout(800);
  };
  /** 1스테이지를 깨고 상점에서 2스테이지로 */
  const toStage2 = async () => {
    await p.evaluate(() => window.__pop.win());
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(500);
      const st = await p.evaluate(() => ({ hidden: document.querySelector("#overlay").hidden, shop: !!document.querySelector(".panel.shop .later") }));
      if (st.shop) break;
      if (!st.hidden) await p.evaluate(() => [...document.querySelectorAll("#overlay button")].find((x) => !x.disabled)?.click());
    }
    await press("next-stage");
    await p.waitForTimeout(800);
  };
  await press("start");
  await pick();
  await toStage2();
  await look(p, "이어 하기 전", 2);
  await p.reload();
  await p.waitForTimeout(1500);
  // 스테이지 도중에 닫았으므로 그 자리의 일시정지 화면으로 돌아온다
  await press("continue");
  await press("resume");
  await p.waitForTimeout(800);
  await look(p, "이어 하기 뒤", 2);
  const before = await p.evaluate(() => window.__jelly.bakes);
  let done = 0;
  for (; done < 20; done++) {
    await p.keyboard.press("Escape");
    await press("give-up");
  await press("quit-yes");
    await p.waitForTimeout(600);
    await press("select");
    await pick();
    await p.evaluate(() => (window.__jelly.draws.length = 0));
    await toStage2();
    if ((await p.evaluate(() => window.__jelly.draws.length)) === 0) break;
  }
  const after = await p.evaluate(() => window.__jelly.bakes);
  check("판 20번 다시 시작: 그려지고, 더 굽지 않는다", done === 20 && after === before, `${done}번, 구운 횟수 ${before}→${after}`);
  await look(p, "20번 뒤", 2);
  await ctx.close();
}
check("화면 오류 없음", errs.length === 0, errs.slice(0, 3).join("; "));
await b.close();
server.close();
console.log(failed ? `${failed}개 실패` : "모두 통과");
process.exit(failed ? 1 : 0);
