/**
 * 데스크톱 앱을 진짜 창으로 띄워 사람이 하듯 눌러 본다. CI의 smoke.cjs(점검 모드로 켠다)·install-check.cjs가 안 보는 것만:
 * 창 제목·아이콘, Alt+Enter와 설정의 전체 화면, 키를 누른 채 다른 창으로 갔다 오기, 창 닫기(Alt+F4)와 다시 켜기, 옛 폴더에서 옮겨 오기, 세이브 파일 저장·불러오기, 두 번 켜기, 바깥 접속.
 *   npm run build:web && (cd desktop && npm ci && node copy-game.cjs) && node tools/desktop-check.mjs   (리눅스. xvfb·openbox·xdotool·x11-utils가 있어야 한다)
 * 진짜 세이브 자리를 쓰지 않게 XDG_CONFIG_HOME을 임시 폴더로 돌린다.
 */
import { createRequire } from "node:module";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.env.IN_XVFB) {
  const r = spawnSync("xvfb-run", ["-a", "-s", "-screen 0 1600x1000x24", process.execPath, fileURLToPath(import.meta.url)], { stdio: "inherit", env: { ...process.env, IN_XVFB: "1" } });
  if (r.error) console.log(`xvfb-run을 켤 수 없다: ${r.error.message}`);
  process.exit(r.status ?? 1);
}
const { _electron } = createRequire(import.meta.url)("playwright");
const exe = createRequire(join(root, "desktop/package.json"))("electron");
const wm = spawn("openbox", [], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(800);
let bad = 0;
const check = (ok, name, more = "") => (ok || bad++, console.log(`${ok ? "✓" : "✗"} ${name}${more && ` · ${more}`}`));
const x = (...a) => { try { return execFileSync("xdotool", a, { encoding: "utf8" }).trim(); } catch { return ""; } };

const config = mkdtempSync(join(tmpdir(), "pop-desktop-check-"));
const mine = join(config, "PopClubSurvivors");
const old = join(config, "PopClub");
mkdirSync(old, { recursive: true });
const mid = { ...JSON.parse(readFileSync(join(root, "tools/saves/mid.json"), "utf8")), lang: "ko" };
writeFileSync(join(old, "save.json"), JSON.stringify(mid));
// 한글 파일 이름을 다루려면 UTF-8 환경이어야 한다 (보통의 PC는 그렇다. 언어가 비어 있는 컨테이너에서는 한글 이름의 파일을 못 연다)
const env = { ...process.env, LC_ALL: "C.UTF-8", XDG_CONFIG_HOME: config };
const net = join(config, "net.json");
const args = [join(root, "desktop"), "--no-sandbox", "--lang=ko", `--log-net-log=${net}`];
const launch = async () => {
  const app = await _electron.launch({ executablePath: exe, args, env });
  const p = await app.firstWindow();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.waitForSelector("#overlay button");
  await sleep(1200);
  const id = x("search", "--onlyvisible", "--name", "팡클럽|Pop Club").split("\n").at(-1);
  return { app, p, id };
};
const main = (app, fn, arg) => app.evaluate(fn, arg);
const btn = (p, act) => p.locator(`#overlay button[data-act="${act}"]`).first();
const onDisk = () => JSON.parse(readFileSync(join(mine, "save.json"), "utf8"));
const full = (app) => main(app, ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());

// ── 처음 켬: 옛 폴더에서 옮겨 온다
let { app, p, id } = await launch();
check(existsSync(join(mine, "save.json")) && existsSync(join(old, "save.json")), "옛 PopClub 폴더의 세이브를 새 폴더로 옮기고 옛 것은 남긴다");
check((await p.evaluate(() => JSON.parse(localStorage.getItem("pop-club-survivors-save-v1") ?? "{}").runs ?? null)) === mid.runs || onDisk().runs === mid.runs, "옮긴 세이브로 켜진다", `${mid.runs}판`);
check(!!id && /팡클럽/.test(x("getwindowname", id)), "창 제목", x("getwindowname", id));
const icon = execFileSync("sh", ["-c", `xprop -id ${id} -notype 32c _NET_WM_ICON | head -c 60`], { encoding: "utf8" });
check(/= \d+, \d+/.test(icon), "창 아이콘이 붙어 있다", `${/= (\d+), (\d+)/.exec(icon)?.slice(1).join("×") ?? icon}`);

// ── 전체 화면
x("windowfocus", "--sync", id);
x("key", "alt+Return");
await sleep(900);
const on = await full(app);
x("key", "alt+Return");
await sleep(900);
check(on && !(await full(app)), "Alt+Enter로 전체 화면을 켜고 끈다");
await btn(p, "settings").click();
await p.locator('[data-set-tab="화면"]').click();
await p.locator(".set-row:has(.fullscreen-label)").locator("button").click();
await sleep(900);
const label = await p.locator(".set-row:has(.fullscreen-label)").innerText();
check((await full(app)) && /켜짐/.test(label), "설정 단추로 켜고, 글도 따라 바뀐다", label.replace(/\n/g, " "));
await p.locator(".set-row:has(.fullscreen-label)").locator("button").click();
await sleep(900);
check(!(await full(app)), "설정 단추로 끈다");

// ── 세이브 파일 저장·불러오기
const out = join(config, "내보낸 세이브.json");
await main(app, ({ session }, path) => session.defaultSession.once("will-download", (_e, item) => item.setSavePath(path)), out);
await btn(p, "saves").click();
await btn(p, "save-file").click();
await sleep(1200);
const same = existsSync(out) && readFileSync(out, "utf8") === (await p.evaluate(() => localStorage.getItem("pop-club-survivors-save-v1")));
check(same, "'파일로 저장'이 지금 세이브를 그대로 적는다", existsSync(out) ? `${readFileSync(out).length}바이트` : "파일 없음");
const other = join(config, "다른 세이브.json");
writeFileSync(other, readFileSync(join(root, "tools/saves/done.json")));
const [chooser] = await Promise.all([p.waitForEvent("filechooser"), btn(p, "load-file").click()]);
await chooser.setFiles(other);
await sleep(400);
const shown = (await p.locator("#overlay").innerText()).replace(/\n+/g, " / ");
check(/가져올 것.*1,284/.test(shown), "'파일 불러오기'가 가져올 세이브를 견주어 보인다", shown.slice(0, 160));
await btn(p, "replace-save").click();
await sleep(800);
check(onDisk().runs === 1284, "바꾸면 save.json에도 적힌다");

// ── 키를 누른 채 다른 창으로
await btn(p, "start").click();
await p.locator(".char:not(.locked)").first().click();
await sleep(2500);
x("windowfocus", "--sync", id);
const start = await p.evaluate(() => __pop.peek());
x("keydown", "d");
x("keydown", "f");
await sleep(700);
const moving = await p.evaluate(() => __pop.peek());
check(moving.x > start.x + 20, "진짜 키 입력으로 걷는다", `${start.x.toFixed(0)} → ${moving.x.toFixed(0)}`);
const ev = spawn("xev", ["-geometry", "200x100+20+20"], { stdio: "ignore" });
await sleep(900);
const evId = x("search", "--name", "Event Tester").split("\n").at(-1);
x("windowfocus", "--sync", evId);
await sleep(700);
const away = await p.evaluate(() => ({ ...__pop.peek(), t: document.querySelector("#hud .goal")?.textContent }));
check(away.paused === true && away.x !== undefined, "키를 누른 채 다른 창으로 가면 판이 멈춘다");
x("keyup", "d");
x("keyup", "f");
await sleep(2500);
x("windowfocus", "--sync", id);
await sleep(600);
const back = await p.evaluate(() => ({ ...__pop.peek(), t: document.querySelector("#hud .goal")?.textContent }));
check(back.paused === true && back.t === away.t && back.x === away.x, "돌아와도 멈춰 있고 시간·자리가 그대로다", `${away.t} → ${back.t}`);
x("key", "Escape");
await sleep(300);
const a = await p.evaluate(() => __pop.peek());
await sleep(900);
const b = await p.evaluate(() => __pop.peek());
check(moving.x !== undefined && !a.paused && Math.abs(b.x - a.x) < 1 && Math.abs(b.y - a.y) < 1, "이어 하면 떼어 둔 키로 혼자 걷지 않는다", `${a.x?.toFixed(1)} → ${b.x?.toFixed(1)}`);
ev.kill();

// ── 두 번 켜기
const t0 = Date.now();
const two = spawnSync(exe, args, { env, timeout: 20000, encoding: "utf8" });
await sleep(500);
const n = await main(app, ({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
check(!two.error && Date.now() - t0 < 15000 && n === 1, "두 번째로 켠 것은 바로 끝나고 창은 하나다", `${((Date.now() - t0) / 1000).toFixed(1)}초`);
check(x("getwindowfocus") === id || (await main(app, ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFocused())), "먼저 켠 창이 앞으로 온다");

// ── Alt+F4로 닫고 다시 (창 관리자가 X 단추와 같은 닫기를 보낸다)
const runs = onDisk().runs;
const gone = new Promise((r) => app.process().once("exit", r));
x("windowfocus", "--sync", id);
x("key", "alt+F4");
const closed = await Promise.race([gone.then(() => true), sleep(8000).then(() => false)]);
check(closed, "판 도중에 Alt+F4로 닫으면 앱이 끝난다");
if (!closed) await app.close();
// 켜서 닫을 때까지 바깥으로 나간 주소 (전에는 맞춤법 사전을 받으러 구글에 접속했다)
const urls = [...new Set(readFileSync(net, "utf8").match(/https?:\/\/[^"\\ ]+/g) ?? [])].filter((u) => !/127\.0\.0\.1|localhost/.test(u));
check(urls.length === 0, "바깥에 접속하지 않는다", urls.slice(0, 3).join(" "));
({ app, p, id } = await launch());
check(onDisk().runs === runs && /끝없는 밤 · 최고 104/.test(await p.locator("#overlay").innerText()), "다시 켜면 세이브가 그대로다", `${onDisk().runs}판`);
await app.close();
wm.kill();
rmSync(config, { recursive: true, force: true });
console.log(bad ? `문제 ${bad}개` : "모두 통과");
process.exit(bad ? 1 : 0);
