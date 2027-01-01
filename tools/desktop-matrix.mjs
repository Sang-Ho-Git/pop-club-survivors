/**
 * 데스크톱 앱을 창 크기 넷(울트라와이드 포함) × 글자 크기 둘로 띄워 제목·판·일시정지를 찍고 어긋남을 재며,
 * 소리 장치가 없을 때와 인터넷이 없을 때도 켜지고 판이 되는지 본다.
 *   npm run build:web && (cd desktop && npm ci && node copy-game.cjs) && node tools/desktop-matrix.mjs [--shots 폴더]
 */
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.env.IN_XVFB) {
  const r = spawnSync("xvfb-run", ["-a", "-s", "-screen 0 3600x1600x24", process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, IN_XVFB: "1" } });
  process.exit(r.status ?? 1);
}
const { _electron } = createRequire(import.meta.url)("playwright");
const exe = createRequire(join(root, "desktop/package.json"))("electron");
const shots = resolve(process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : mkdtempSync(join(tmpdir(), "pop-matrix-")));
mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` · ${more}` : ""}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = { ...JSON.parse(readFileSync(join(root, "tools/saves/meta2500.json"), "utf8")), lang: "ko", runs: 20, wins: 5 };

async function launch(extra = []) {
  const config = mkdtempSync(join(tmpdir(), "pop-matrix-cfg-"));
  mkdirSync(join(config, "PopClubSurvivors"), { recursive: true });
  writeFileSync(join(config, "PopClubSurvivors", "save.json"), JSON.stringify(save));
  const app = await _electron.launch({ executablePath: exe, args: [join(root, "desktop"), "--no-sandbox", "--lang=ko", ...extra], env: { ...process.env, LC_ALL: "C.UTF-8", XDG_CONFIG_HOME: config } });
  const errors = [];
  const p = await app.firstWindow();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.waitForSelector("#overlay button", { timeout: 20000 });
  await sleep(800);
  return { app, p, errors };
}
const resize = async (app, w, h) => {
  await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setFullScreen(false); win.unmaximize(); win.setContentSize(w, h); win.setPosition(0, 0); }, [w, h]);
  await sleep(1200);
};
/** 캔버스가 창을 채우고 늘어나지 않았는지, HUD·창의 것들이 창 안인지 */
const measure = (p) =>
  p.evaluate(() => {
    const c = document.getElementById("game");
    const r = c.getBoundingClientRect();
    const out = [...document.querySelectorAll("#hud .bar, #hud .w, #hud .goal, #hud .gold, #pausebtn, #overlay:not([hidden]) button, #overlay:not([hidden]) h1, #overlay:not([hidden]) h2")]
      .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
      .filter((e) => { const b = e.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 || (!e.closest("#overlay") && (b.top < -1 || b.bottom > innerHeight + 1)); })
      .map((e) => (e.textContent || e.id).trim().slice(0, 12));
    const wide = document.documentElement.clientWidth; // 메뉴가 넘치면 스크롤 막대만큼 좁다
    return { over: document.body.scrollHeight - innerHeight, w: innerWidth, h: innerHeight, fill: Math.abs(r.width - wide) < 2 && Math.abs(r.height - innerHeight) < 2, stretch: Math.abs(c.width / c.height / (r.width / r.height) - 1), out };
  });

{
  const { app, p, errors } = await launch();
  for (const [w, h] of [[1280, 720], [1920, 1080], [2560, 1440], [3440, 1440]]) {
    await resize(app, w, h);
    for (const ui of ["0", "1.5"]) {
      await p.evaluate((ui) => localStorage.setItem("pop-club-survivors-ui-scale", ui), ui);
      await p.reload();
      await p.waitForSelector("#overlay button");
      await sleep(900);
      const tag = `${w}x${h}-${ui === "0" ? "auto" : "150"}`;
      const seen = [];
      const look = async (name) => {
        const m = await measure(p);
        await p.screenshot({ path: join(shots, `${tag}-${name}.jpg`), type: "jpeg", quality: 70 });
        // 기본 글자 크기에서는 제목이 스크롤 없이 한 화면에 든다 (이어 할 판이 없을 때)
        if (name === "title" && ui === "0" && w === 1280 && m.over > 0 && !(await p.locator("#overlay .btn.resume").count())) seen.push(`${name} 아래로 ${m.over}px 넘침`);
        if (!m.fill || m.stretch > 0.01 || m.out.length || Math.abs(m.w - w) > 2 || Math.abs(m.h - h) > 2) seen.push(`${name} ${JSON.stringify(m)}`);
      };
      await look("title");
      await p.locator((await p.locator("#overlay .btn.start-new").count()) ? "#overlay .btn.start-new" : "#overlay .btn.start").click();
      await p.locator("#overlay .char:not(.locked)").first().click();
      if (await p.locator('#overlay button[data-act="discard"]').count()) await p.locator('#overlay button[data-act="discard"]').click();
      await sleep(2500);
      await look("play");
      await p.keyboard.press("Escape");
      await sleep(600);
      await look("pause");
      check(seen.length === 0, `${w}×${h} 글자 ${ui === "0" ? "자동" : "150%"}: 제목·판·일시정지`, seen.join(" | "));
    }
  }
  check(errors.length === 0, "창 크기를 바꾸는 동안 오류 없음", errors.slice(0, 3).join(" "));
  await app.close();
}
// 소리 장치가 없을 때: 장치를 끈 것과, 만들기가 아예 실패하는 것
for (const [name, args, breakAudio] of [["소리 출력 장치 없음", ["--disable-audio-output"], false], ["AudioContext를 만들 수 없음", [], true], ["인터넷 없음", ["--proxy-server=127.0.0.1:9", "--host-resolver-rules=MAP * ~NOTFOUND"], false]]) {
  const { app, p, errors } = await launch(args);
  if (breakAudio) {
    await p.addInitScript(() => (window.AudioContext = class { constructor() { throw new Error("장치 없음"); } }));
    await p.reload();
    await p.waitForSelector("#overlay button");
    await sleep(600);
  }
  await p.locator((await p.locator("#overlay .btn.start-new").count()) ? "#overlay .btn.start-new" : "#overlay .btn.start").click();
  await p.locator("#overlay .char:not(.locked)").first().click();
  await sleep(4000);
  await p.keyboard.press("Space");
  const a = await p.evaluate(() => window.__pop?.peek().time ?? -1);
  await sleep(1500);
  const b = await p.evaluate(() => ({ t: window.__pop?.peek().time ?? -1, screen: window.__pop?.peek().screen }));
  await p.keyboard.press("Escape");
  await sleep(300);
  await p.locator('#overlay button[data-act="settings"]').click().catch(() => {});
  await sleep(500);
  check(b.screen === "play" && b.t > a && errors.length === 0, `${name}: 켜지고 판이 흐른다`, `${a.toFixed(1)} → ${b.t.toFixed(1)}${errors.length ? ` · ${errors.slice(0, 2).join(" ")}` : ""}`);
  await app.close();
}
console.log(`${bad ? `실패 ${bad}` : "모두 통과"} · 캡처 ${shots}`);
process.exit(bad ? 1 : 0);
