// 팡클럽 데스크톱판: 웹 빌드를 창에 띄우고, 세이브를 파일로도 남기고(스팀 클라우드용), 스팀 업적을 연결한다.
const { app, BrowserWindow, ipcMain, screen, session, shell, powerMonitor } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { readSave, readBackup, writeSave, migrateSave } = require("./savefile.cjs");
const { centered, restore } = require("./window.cjs");
const { formatEntry, appendLog, limiter, logDir } = require("./errorlog.cjs");
const os = require("node:os");

const SMOKE = process.argv.includes("--smoke"); // 점검: 화면·세이브·일시정지를 확인하고 종료 버튼으로 끝낸다 (smoke.cjs가 부른다)
// 점검은 진짜 세이브를 건드리지 않게 따로 준 폴더를 쓴다
if (SMOKE && process.env.SMOKE_APP_DATA) app.setPath("appData", process.env.SMOKE_APP_DATA);
if (SMOKE && process.env.SMOKE_USER_DATA) app.setPath("userData", process.env.SMOKE_USER_DATA);
else {
  // 저장 폴더는 영문으로 (스팀 클라우드 경로에 한글을 쓰지 않게). 제품 이름·창 제목은 한글 그대로다
  const dir = path.join(app.getPath("appData"), "PopClubSurvivors");
  // 옛 이름의 폴더: 영문 PopClub, 그보다 전의 한글 팡클럽
  migrateSave(fs, path, ["PopClub", "팡클럽"].map((n) => path.join(app.getPath("appData"), n)), dir);
  app.setPath("userData", dir);
}
const saveFile = () => path.join(app.getPath("userData"), "save.json");

/* 오류 기록: 출시 뒤 고장을 알아보게 (userData/logs/error.log, errorlog.cjs) */
const allow = limiter();
function logError(entry) {
  try {
    if (!allow(`${entry.kind} ${entry.message}`)) return;
    let who = "";
    try {
      who = os.userInfo().username;
    } catch {
      // 계정 정보를 못 읽어도 기록은 남긴다
    }
    appendLog(fs, app.getPath("userData"), formatEntry({ ...entry, version: app.getVersion() }, [os.homedir(), who]));
  } catch (e) {
    console.log("오류 기록 실패:", String(e));
  }
}
// 동작은 바꾸지 않고 지켜만 본다
process.on("uncaughtExceptionMonitor", (e) => logError({ kind: "main", message: e && e.message, stack: e && e.stack }));
process.on("unhandledRejection", (e) => {
  console.log("처리 안 된 거부:", String(e));
  logError({ kind: "main-rejection", message: String((e && e.message) || e), stack: e && e.stack });
});
// GPU·보조 프로세스가 죽은 것 (gpu-process-crashed를 대신하는 이벤트)
app.on("child-process-gone", (_ev, d) => {
  if (d.reason !== "clean-exit") logError({ kind: "child-gone", message: `${d.type} ${d.reason} ${d.exitCode}` });
});

// 두 번 켜면 두 창이 같은 세이브를 번갈아 덮어써 진행이 사라진다: 뒤에 켠 것은 끝내고 먼저 것을 앞으로
const first = app.requestSingleInstanceLock();
if (!first) app.quit();

// 스팀: steam_appid.txt(앱 ID 한 줄)가 있고 steamworks.js가 깔려 있고 스팀이 켜져 있을 때만 붙는다. 없으면 그냥 논다.
let steam = null;
try {
  const idFile = path.join(__dirname, "steam_appid.txt");
  if (fs.existsSync(idFile)) {
    const sw = require("steamworks.js");
    steam = sw.init(Number(fs.readFileSync(idFile, "utf8").trim()));
    sw.electronEnableSteamOverlay();
  }
} catch (e) {
  console.log("스팀 없이 실행:", String(e && e.message ? e.message : e));
}

ipcMain.on("save-read", (ev) => {
  ev.returnValue = readSave(fs, saveFile());
});
ipcMain.on("save-backup", (ev) => {
  ev.returnValue = readBackup(fs, saveFile());
});
ipcMain.on("save-write", (ev, text) => {
  const ok = writeSave(fs, saveFile(), String(text));
  if (!ok) console.log("세이브 파일 쓰기 실패");
  ev.sender.send("save-result", ok);
});
ipcMain.on("achieve", (_ev, id) => {
  // 점검은 업적을 한꺼번에 불러 본다: 설치본을 --smoke로 켜도 스팀 업적이 풀리지 않게 넘기지 않는다
  if (SMOKE) return;
  try {
    if (steam && !steam.achievement.isActivated(String(id))) steam.achievement.activate(String(id));
  } catch (e) {
    console.log("업적 실패:", String(e));
  }
});
ipcMain.on("quit", () => app.quit());
ipcMain.on("log-error", (_ev, entry) => {
  if (entry && typeof entry === "object") logError(entry);
});
// 설정의 '기록 폴더'·'세이브 폴더' 단추. 점검 중에는 창을 띄우지 않고 무엇을 열려 했는지만 남긴다
ipcMain.on("open-folder", (_ev, which) => {
  const dir = which === "logs" ? logDir(app.getPath("userData")) : app.getPath("userData");
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (e) {
    console.log("폴더 만들기 실패:", String(e));
  }
  if (SMOKE) openedDirs.push(dir);
  else void shell.openPath(dir);
});
const openedDirs = [];
// 읽지 못한 세이브 원문은 파일로도 남긴다 (다음 저장이 save.json을 덮어쓰기 전에)
ipcMain.on("save-broken", (_ev, text) => {
  try {
    fs.writeFileSync(path.join(app.getPath("userData"), "save.broken.json"), String(text));
  } catch (e) {
    console.log("깨진 세이브 남기기 실패:", String(e));
  }
});
ipcMain.on("toggle-fullscreen", (ev) => {
  const win = BrowserWindow.fromWebContents(ev.sender);
  if (win) win.setFullScreen(!win.isFullScreen());
});

app.whenReady().then(() => {
  if (!first) return;
  // 맞춤법 검사를 끈다: 켜 두면 게임을 켤 때마다 사전을 받으러 구글 서버에 접속한다 (글을 쓰는 곳은 세이브 상자뿐이다)
  // 끄기만 하면 이미 받기 시작한 뒤라 접속이 남는다: 받을 언어부터 비운다
  session.defaultSession.setSpellCheckerLanguages([]);
  session.defaultSession.setSpellCheckerEnabled(false);
  // 화면 안쪽이 1280×720이 되게 (윈도우의 창 크기는 테두리·제목 줄을 포함해 안쪽이 1264×681이었다)
  const stateFile = path.join(app.getPath("userData"), "window.json");
  let stored = "";
  try {
    stored = fs.readFileSync(stateFile, "utf8");
  } catch {
    // 처음 켬
  }
  const saved = restore(stored, screen.getAllDisplays().map((d) => d.workArea));
  const area = screen.getPrimaryDisplay().workArea;
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    useContentSize: true,
    backgroundColor: "#0b0d2a",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "build", "icon.png"),
    show: !SMOKE,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: false, backgroundThrottling: false, spellcheck: false },
  });
  win.setMenu(null);
  // 저장해 둔 자리, 없으면 1280×720(안쪽)을 작업 영역 가운데에. 작은 화면에서는 작업 표시줄에 가리지 않게 줄인다
  win.setBounds(saved.bounds ?? centered(win.getBounds(), area));
  // 최소 크기는 화면 안쪽이 960×540이 되게 (바깥 크기로 걸면 윈도우에서 안쪽이 944×501이 되어 글이 9px 아래로 줄었다)
  const outer = win.getBounds();
  const [cw, ch] = win.getContentSize();
  win.setMinimumSize(Math.min(960 + outer.width - cw, area.width), Math.min(540 + outer.height - ch, area.height));
  if (saved.maximized) win.maximize();
  if (saved.fullScreen) win.setFullScreen(true);
  // 화면 쪽이 죽으면 빈 창만 남는다: 적고 다시 불러온다 (이어 할 판은 저장돼 있다). 1분에 한 번까지만
  let reloadedAt = 0;
  win.webContents.on("render-process-gone", (_ev, d) => {
    if (d.reason === "clean-exit") return;
    logError({ kind: "renderer-gone", message: `${d.reason} ${d.exitCode}` });
    if (Date.now() - reloadedAt < 60000 || win.isDestroyed()) return;
    reloadedAt = Date.now();
    setTimeout(() => {
      if (!win.isDestroyed()) win.webContents.reload();
    }, 500);
  });
  win.on("unresponsive", () => logError({ kind: "unresponsive", message: "window unresponsive" }));
  // 절전에 들어가면 판을 멈춘다 (돌아온 첫 화면에서 맞고 있지 않게)
  powerMonitor.on("suspend", () => {
    if (!win.isDestroyed()) win.webContents.send("app-focus", false);
  });
  // 창이 있던 모니터가 빠지면 남은 화면 안으로 옮긴다
  screen.on("display-removed", () => {
    if (win.isDestroyed() || win.isFullScreen() || win.isMaximized()) return;
    const b = win.getBounds();
    const moved = restore(JSON.stringify({ bounds: b }), screen.getAllDisplays().map((d) => d.workArea)).bounds;
    win.setBounds(moved ?? centered(b, screen.getPrimaryDisplay().workArea));
  });
  win.on("close", () => {
    try {
      fs.writeFileSync(stateFile, JSON.stringify({ bounds: win.getNormalBounds(), maximized: win.isMaximized(), fullScreen: win.isFullScreen() }));
    } catch (e) {
      console.log("창 상태 남기기 실패:", String(e));
    }
  });
  // 전체 화면으로 켰으면 설정 화면의 표시도 맞게 (화면이 뜨기 전의 알림은 사라진다)
  win.webContents.on("did-finish-load", () => win.webContents.send("app-fullscreen", win.isFullScreen()));
  app.on("second-instance", () => {
    secondSeen = true;
    if (win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  win.webContents.on("before-input-event", (ev, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      ev.preventDefault();
    }
  });
  // 다른 창으로 넘어가거나 최소화해도 화면 쪽에는 blur가 오지 않을 때가 있어(리눅스에서 확인) 창 상태를 알려 준다
  const tell = (channel, on) => () => {
    if (!win.isDestroyed()) win.webContents.send(channel, on);
  };
  win.on("blur", tell("app-focus", false));
  win.on("minimize", tell("app-focus", false));
  // 창을 숨겨도 화면은 계속 돌아서(backgroundThrottling: false) 최소화 중에는 그리기를 쉬게 알린다
  win.on("minimize", tell("app-minimized", true));
  win.on("restore", tell("app-minimized", false));
  win.on("focus", tell("app-minimized", false));
  win.on("focus", tell("app-focus", true));
  win.on("enter-full-screen", tell("app-fullscreen", true));
  win.on("leave-full-screen", tell("app-fullscreen", false));
  // --dev 또는 POP_DEV: 개발용 단추(스테이지 시험·테스트 설정)를 보인다
  const dev = process.argv.includes("--dev") || !!process.env.POP_DEV;
  // popcheck: 점검(smoke)은 판을 바꾸는 점검 함수가 있어야 한다
  const query = { ...(dev ? { dev: "1" } : {}), ...(SMOKE ? { popcheck: "1" } : {}) };
  void win.loadFile(path.join(__dirname, "game.html"), { query });
  // 화면 점검은 판이 실제로 돌아야 해서 창을 띄운다 (숨긴 창은 프레임이 돌지 않는다)
  if (SMOKE && process.env.SMOKE_SCREENS) win.showInactive();
  if (SMOKE) smoke(win);
});

let secondSeen = false;

/** 점검: 두 번째 실행이 바로 끝나고 먼저 창에 알려지는가 */
function secondRun() {
  return new Promise((done) => {
    const child = require("node:child_process").spawn(process.execPath, [__dirname, "--smoke", "--no-sandbox", "--lang=ko"], { env: process.env });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    const timer = setTimeout(() => child.kill(), 15000);
    child.on("exit", (status) => {
      clearTimeout(timer);
      done({ status, ran: out.includes("SMOKE {"), seen: secondSeen });
    });
  });
}

/** 점검: 고장이 났을 때. 오류 기록, 폴더 단추, 절전, 모니터 분리, 화면 프로세스 죽음 */
async function faults(win, run) {
  win.showInactive();
  await run(`await wait(800); setTimeout(() => { throw new Error("점검용 오류 " + location.href); }); void Promise.reject(new Error("점검용 거부")); await wait(400);`);
  await run(`act("settings").click(); await wait(300); button("세이브 위치 열기").click(); button("기록 위치 열기").click(); await wait(300);`);
  await run(`act("back").click(); await wait(300); act("start").click(); await wait(300); document.querySelector('#overlay [data-char="olly"]').click(); await wait(800);`);
  // 앞 실행이 남긴 '하던 판'이 있으면 이어 하기 물음이 뜬다: 버리고 새 판을 연다 (안 그러면 판 없이 지나간다)
  const playing = await run(`const drop = act("discard"); if (drop) { drop.click(); await wait(800); } return document.querySelector("#overlay").hidden && !!document.querySelector("#hud .stage-tag");`);
  powerMonitor.emit("suspend");
  const paused = await run(`await wait(400); return document.querySelector("#overlay").textContent.includes("PAUSE");`);
  // 창을 화면 밖으로 보낸 뒤 모니터가 빠졌다고 알린다
  const area = screen.getPrimaryDisplay().workArea;
  win.setBounds({ x: area.x + area.width + 2000, y: area.y, width: 1280, height: 720 });
  await run(`await wait(300);`);
  screen.emit("display-removed", {}, {});
  await run(`await wait(300);`);
  const b = win.getBounds();
  const inside = b.x >= area.x && b.x < area.x + area.width && b.y >= area.y && b.y < area.y + area.height;
  // 화면 프로세스를 죽인다: 다시 불러와 제목이 떠야 한다.
  // forcefullyCrashRenderer는 코어 덤프를 남기는 죽음이라 CI(우분투)에서는 덤프가 끝날 때까지 죽음이 알려지지 않았다.
  // 운영체제에서 바로 끝내면 덤프 없이 같은 길(render-process-gone → 기록 → 다시 불러오기)을 지난다.
  const since = Date.now();
  const trace = [];
  win.webContents.once("render-process-gone", (_ev, d) => trace.push(`gone ${d.reason} ${Date.now() - since}ms`));
  const again = new Promise((done) =>
    win.webContents.once("did-finish-load", () => {
      trace.push(`loaded ${Date.now() - since}ms`);
      done(true);
    }),
  );
  process.kill(win.webContents.getOSProcessId(), "SIGKILL");
  const reloaded = await Promise.race([again, new Promise((done) => setTimeout(() => done(false), 30000))]);
  const title = reloaded ? await run(`await wait(800); return !!act("start");`) : false;
  let text = "";
  try {
    text = fs.readFileSync(require("./errorlog.cjs").logFile(app.getPath("userData")), "utf8");
  } catch {
    // 기록이 없으면 빈 글
  }
  console.log("SMOKE", JSON.stringify({ playing, paused, inside, bounds: b, reloaded, trace, title, opened: openedDirs, home: os.homedir(), log: text.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) }));
  app.quit();
}

/** 점검: 설정(언어·소리·전체 화면)을 바꾸고 닫는다(change). 다시 켜서 그대로인지 읽는다(read) */
async function settings(win, run, mode, errors) {
  win.showInactive();
  const got = await run(`await wait(800); act("settings").click(); await wait(400);
    const row = (name) => [...document.querySelectorAll("#overlay .set-row")].find((r) => r.querySelector(".set-label")?.textContent.startsWith(name));
    const langButton = () => [...document.querySelectorAll("#overlay .set-row button")].find((b) => /^(한국어|English)$/.test(b.textContent));
    if (${JSON.stringify(mode)} === "change") {
      row("전체 소리").querySelector("button").click(); await wait(300);
      for (let i = 0; i < 2; i++) { document.querySelector('#overlay [aria-label="효과음 줄이기"]').click(); await wait(300); }
      document.querySelector("#overlay .set-row:has(.fullscreen-label) button").click(); await wait(1200);
      langButton().click(); await wait(500);
    }
    return {
      lang: langButton()?.textContent,
      mute: localStorage.getItem("pop-club-survivors-mute"),
      sfx: JSON.parse(localStorage.getItem("pop-club-survivors-volume") ?? "null")?.sfx ?? null,
      fullLabel: document.querySelector("#overlay .set-row:has(.fullscreen-label) button")?.textContent,
      runs: JSON.parse(localStorage.getItem("pop-club-survivors-save-v1") ?? "null")?.runs ?? null,
    };`);
  console.log("SMOKE", JSON.stringify({ ...got, fullScreen: win.isFullScreen(), errors }));
  win.close();
}

/** 점검: 판 도중의 전체 화면 전환에는 판이 이어지고, 최소화했다 돌아오면 멈춰 있다 */
async function playThrough(win, run, errors) {
  win.showInactive();
  const peek = () => run(`const k = window.__pop.peek(); return { paused: k.paused, time: k.time ?? 0 };`);
  await run(`await wait(800); act("start").click(); await wait(300); document.querySelector('#overlay [data-char="olly"]').click(); await wait(800);`);
  const switched = [];
  for (const on of [true, false]) {
    const before = await peek();
    win.setFullScreen(on);
    await run(`await wait(1500);`);
    switched.push({ on, is: win.isFullScreen(), before, after: await peek() });
  }
  win.emit("minimize");
  await run(`await wait(300);`);
  const away = await peek();
  await run(`await wait(1000);`);
  win.emit("restore");
  win.emit("focus");
  await run(`await wait(1000);`);
  const back = await peek();
  await run(`document.querySelector('#overlay button[data-act="resume"]')?.click(); await wait(1200);`);
  console.log("SMOKE", JSON.stringify({ switched, away, back, resumed: await peek(), errors }));
  win.close();
}

/** 점검: 진짜 키 입력의 R, 패드 Y, 글자 크기 200%의 설정, 메뉴 소리(음소거면 만들지 않는다) */
async function keys(win, run, errors) {
  win.show();
  win.focus();
  const key = async (code) => {
    for (const type of ["keyDown", "keyUp"]) win.webContents.sendInputEvent({ type, keyCode: code });
    await run(`await wait(150);`);
  };
  const screenNow = () => run(`return window.__pop.peek().screen;`);
  const died = () => run(`window.__pop.fall(); for (let i = 0; i < 200 && !document.querySelector("#overlay .quick"); i++) await wait(50); return !!document.querySelector("#overlay .quick");`);
  await run(`await wait(800); act("start").click(); await wait(300); document.querySelector('#overlay [data-char="olly"]').click(); await wait(1200);`);
  const got = { quick: await died() };
  await key("R");
  got.early = await screenNow();
  await run(`await wait(800);`);
  await key("R");
  await run(`await wait(900);`);
  got.later = await screenNow();
  got.again = await died();
  await run(`await wait(900); const pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [pad]; await wait(100); pad.buttons[3] = { pressed: true, value: 1 }; await wait(150); pad.buttons[3] = { pressed: false, value: 0 }; await wait(900); navigator.getGamepads = () => [];`);
  got.padY = await screenNow();
  const reload = () =>
    new Promise((done) => {
      win.webContents.once("did-finish-load", done);
      win.webContents.reload();
    });
  await run(`localStorage.setItem("pop-club-survivors-ui-scale", "2");`);
  await reload();
  got.big = await run(`await wait(800); act("settings").click(); await wait(500);
    const out = [...document.querySelectorAll("#overlay button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); });
    return { outside: out.length, width: innerWidth };`);
  await run(`localStorage.removeItem("pop-club-survivors-ui-scale");`);
  await reload();
  await run(`await wait(800); window.__made = 0; const real = BaseAudioContext.prototype.createBufferSource; BaseAudioContext.prototype.createBufferSource = function (...a) { window.__made++; return real.apply(this, a); }; localStorage.setItem("pop-club-survivors-volume", JSON.stringify({ sfx: 0.7, music: 0 }));`);
  const made = () => run(`return window.__made;`);
  const walk = async () => {
    for (let i = 0; i < 6; i++) await key(i % 2 ? "Up" : "Down");
  };
  await run(`act("settings").click(); await wait(500);`);
  const before = await made();
  await walk();
  got.sound = (await made()) - before;
  await run(`document.querySelector("#overlay .set-row button").click(); await wait(600);`);
  const quiet = await made();
  await walk();
  got.muted = (await made()) - quiet;
  console.log("SMOKE", JSON.stringify({ ...got, errors }));
  win.close();
}

/** 점검: 쓰러진 직후·결과 창에서 창을 닫았다가(make) 다시 켜서(read) 코인·판 수가 한 번만 들어갔는지 */
async function reopen(win, run, mode, errors) {
  win.showInactive();
  const [where, delay] = mode.split(":");
  const data = () => run(`const s = JSON.parse(localStorage.getItem("pop-club-survivors-save-v1") ?? "null"); return { runs: s?.runs ?? 0, coins: s?.coins ?? 0 };`);
  if (where !== "read") {
    await run(`await wait(800); act("start").click(); await wait(300); document.querySelector('#overlay [data-char="olly"]').click(); await wait(1200); window.__pop.fall();
      if (${JSON.stringify(where)} === "result") for (let i = 0; i < 200 && !document.querySelector("#overlay .stat-row"); i++) await wait(50);
      await wait(${Number(delay)});`);
    console.log("SMOKE", JSON.stringify({ ...(await data()), errors }));
    win.close();
    return;
  }
  await run(`await wait(800); act("continue")?.click();
    for (let i = 0; i < 100; i++) { await wait(200); if (document.querySelector("#overlay .stat-row") || (act("start") && !act("continue"))) break; }
    await wait(1500);`);
  const file = fs.existsSync(saveFile()) ? JSON.parse(fs.readFileSync(saveFile(), "utf8")) : null;
  console.log("SMOKE", JSON.stringify({ ...(await data()), fileRuns: file?.runs ?? null, fileCoins: file?.coins ?? null, left: !!file?.resume, errors }));
  win.close();
}

/** 점검: 결과를 한 줄로 찍고, 게임의 종료 버튼을 눌러 끝낸다 */
function smoke(win) {
  const errors = [];
  win.webContents.on("console-message", (_ev, level, message) => {
    if (level >= 3) errors.push(message);
  });
  const run = (code) => win.webContents.executeJavaScript(`(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const button = (t) => [...document.querySelectorAll("#overlay button")].find((b) => b.textContent.includes(t)); const act = (a) => document.querySelector('#overlay button[data-act="' + a + '"]'); ${code} })()`);
  // 윈도우 CI의 첫 실행은 평소 7~16초지만 30초를 넘긴 적이 있다. 어디서 걸렸는지 함께 남긴다
  const began = Date.now();
  let step = "load";
  setTimeout(() => {
    console.log("SMOKE 시간 초과", step, JSON.stringify(errors));
    app.exit(2);
  }, process.env.SMOKE_SCREENS || process.env.SMOKE_FAULTS ? 120000 : 90000);
  const mark = (name) => (step = `${name} +${Math.round((Date.now() - began) / 1000)}s`);
  win.webContents.once("did-finish-load", async () => {
    try {
      mark("title");
      // 켜진 모습은 점검이 창을 건드리기 전에 잰다 (SMOKE_SCREENS가 있으면 뒤에서 1280×720으로 바꾼다)
      const area = screen.getDisplayMatching(win.getBounds()).workArea;
      const opened = { area, outer: win.getBounds(), content: win.getContentSize(), fullScreen: win.isFullScreen(), maximized: win.isMaximized() };
      // 판 이어 하기: make는 첫 스테이지를 깨고 정비 상점에서 창을 닫는다(X·Alt+F4와 같은 닫기), read는 다시 켜서 이어 본다
      if (process.env.SMOKE_RESUME === "make") {
        win.showInactive();
        const shop = await run(`await wait(800); act("start").click(); await wait(300); document.querySelector('#overlay [data-char="olly"]').click(); await wait(800); window.__pop.win();
          for (let i = 0; i < 80 && !document.querySelector(".panel.shop .later"); i++) {
            await wait(300);
            const o = document.querySelector("#overlay");
            if (!o.hidden && !o.querySelector(".later")) [...o.querySelectorAll("button")].find((b) => !b.disabled)?.click();
          }
          return !!document.querySelector(".panel.shop .later");`);
        // 상점에서 다음 스테이지로 넘어가 판 도중에 닫는다: 이어 할 판(그 상점)은 남아야 한다
        let playing = null;
        if (process.env.SMOKE_RESUME_MID) {
          playing = await run(`document.querySelector(".panel.shop .later").previousElementSibling.click(); await wait(1200); return document.querySelector("#overlay").hidden;`);
        }
        console.log("SMOKE", JSON.stringify({ shop, playing, errors }));
        win.close();
        return;
      }
      if (process.env.SMOKE_RESUME === "read") {
        const got = await run(`await wait(800);
          const b = document.querySelector("#overlay button.resume");
          const label = b?.textContent ?? "";
          b?.click(); await wait(500);
          return { label, shop: !!document.querySelector(".panel.shop .later") };`);
        console.log("SMOKE", JSON.stringify({ ...got, errors }));
        win.close();
        return;
      }
      if (process.env.SMOKE_FAULTS) return void (await faults(win, run));
      if (process.env.SMOKE_SETTINGS) return void (await settings(win, run, process.env.SMOKE_SETTINGS, errors));
      if (process.env.SMOKE_PLAY) return void (await playThrough(win, run, errors));
      if (process.env.SMOKE_KEYS) return void (await keys(win, run, errors));
      if (process.env.SMOKE_REOPEN) return void (await reopen(win, run, process.env.SMOKE_REOPEN, errors));
      const title = await run(`await wait(800);
        for (const id of ["WIN_RUN", "WIN_HARD", "UNLOCK_FIZZY", "UNLOCK_CUE", "UNLOCK_PALE", "UNLOCK_FROST", "UNLOCK_BOOMER", "UNLOCK_BREEZE", "UNLOCK_SPARK", "UNLOCK_SPROUT", "UNLOCK_YOYO", "UNLOCK_TWINKLE", "UNLOCK_PRANK", "UNLOCK_GULP", "UNLOCK_ECHO", "UNLOCK_STACK", "UNLOCK_THUMP", "UNLOCK_STRING", "UNLOCK_WAVE", "UNLOCK_CLAP", "UNLOCK_SAND", "CHAIN_6", "CHAIN_12", "LEVEL_40", "NO_HIT_STAGE", "FIRST_EVOLVE", "FIRST_BOSS", "MISSION_3", "POP_50000", "ELITE_100", "ALL_EVOLVE", "META_FULL", "ALL_WIN", "ALL_HARD_WIN", "STAR_FIVE", "STAR_ALL", "ENDLESS_20", "ENDLESS_25", "PRANK_3", "PRANK_ALL", "DAILY_FIRST", "DAILY_7", "WEEKLY_FIRST", "WEEKLY_GOLD", "WEEKLY_GOLD_4", "WEEKLY_STAMPS_10", "ENDLESS_30", "DECOR_ALL", "WIN_10", "QUESTS_10", "QUESTS_30", "PRANK_CREW"]) window.popDesktop.achieve(id);
        return { title: document.title, buttons: [...document.querySelectorAll("#overlay button")].map((b) => b.textContent), runs: JSON.parse(localStorage.getItem("pop-club-survivors-save-v1") ?? "null")?.runs ?? null };`);
      // 시스템 언어 점검: 처음 켠 제목 화면의 글만 보고 끝낸다
      if (process.env.SMOKE_LANG) {
        console.log("SMOKE", JSON.stringify(title));
        app.quit();
        return;
      }
      // 판을 시작한 뒤 창이 포커스를 잃으면 멈춰야 한다
      mark("pause");
      await run(`act("start").click(); await wait(200); document.querySelector('#overlay [data-char="olly"]').click(); await wait(500);`);
      win.emit("blur");
      const paused = await run(`await wait(300); return document.querySelector("#overlay").textContent.includes("PAUSE");`);
      // 새 화면들: 화면마다 다시 불러 눌러 가며 열고, 보여야 할 글이 있는지 본다
      const screens = {};
      if (process.env.SMOKE_SCREENS) {
        // 작은 점검 화면에서도 기본 창 크기로 본다
        win.setContentSize(1280, 720);
        for (const [name, steps, want, noScroll] of require("./smoke-screens.cjs")) {
          await new Promise((done) => {
            win.webContents.once("did-finish-load", done);
            win.webContents.reload();
          });
          screens[name] = await run(`await wait(600);
            const press = (t) => { const b = document.querySelector("#overlay button" + (t.startsWith("[") ? t : '[data-act="' + t + '"]') + ":not(:disabled)"); if (!b) throw new Error("단추 없음: " + t); b.click(); };
            try {
              for (const s of ${JSON.stringify(steps)}) {
                if (s === "@esc") dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
                else press(s);
                await wait(500);
                // 앞 점검이 남긴 '하던 판'이 있으면 새 판 앞에 이어 하기 물음이 뜬다: 버리고 간다
                const drop = document.querySelector('#overlay button[data-act="discard"]');
                if (drop) { drop.click(); await wait(500); }
              }
              // @play: 오버레이가 닫히고 HUD에 스테이지 표시가 있어야 한다
              if (${JSON.stringify(want)} === "@play") {
                await wait(900);
                const tag = document.querySelector("#hud .stage-tag")?.textContent ?? "";
                return document.querySelector("#overlay").hidden && tag.includes("STAGE") ? "ok" : "판이 아님: " + tag;
              }
              if (${JSON.stringify(!!noScroll)}) {
                const o = document.querySelector("#overlay");
                const over = Math.max(o.scrollHeight - o.clientHeight, Math.round(o.firstElementChild.getBoundingClientRect().bottom) - innerHeight);
                if (over > 0) return "스크롤 " + over + "px · 화면 안쪽 " + innerWidth + "×" + innerHeight;
              }
              const text = (document.querySelector("#overlay").textContent + " " + document.querySelector("#hud").textContent);
              return text.includes(${JSON.stringify(want)}) ? "ok" : "글 없음: " + text.slice(0, 80);
            } catch (e) { return String(e.message || e); }`);
        }
      }
      // 그림 시트(AVIF 아이콘·webp 배지)가 이 Electron에서 실제로 그려지는가 (못 읽으면 조용히 빈 칸이 된다)
      let sheets = null;
      if (process.env.SMOKE_SCREENS) {
        await new Promise((done) => {
          win.webContents.once("did-finish-load", done);
          win.webContents.reload();
        });
        sheets = await run(`await wait(600);
          const opaque = async (el) => {
            const url = getComputedStyle(el).backgroundImage.slice(5, -2);
            const img = new Image(); img.src = url; await img.decode();
            const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
            const x = c.getContext("2d"); x.drawImage(img, 0, 0);
            const d = x.getImageData(0, 0, c.width, c.height).data;
            let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
            return n / (d.length / 4);
          };
          try {
            act("dex").click(); await wait(400); button("업적").click(); await wait(500);
            const ico = document.createElement("span"); ico.className = "ico"; document.body.append(ico);
            const out = { icons: await opaque(ico), badges: await opaque(document.querySelector("#overlay .badge")), failed: [...document.documentElement.classList].filter((k) => k.startsWith("no-")) };
            ico.remove();
            // 판 그림(바닥·보스·기믹)도 모두 풀려 그려지는가
            out.art = await window.__pop.art();
            return out;
          } catch (e) { return { error: String(e.message || e) }; }`);
      }
      // 최소화한 동안 그리기를 쉰다
      mark("minimize");
      const draws = () => run(`const c = CanvasRenderingContext2D.prototype; if (!window.__draws) { window.__draws = { n: 0 }; for (const k of ["fill", "drawImage", "fillRect"]) { const o = c[k]; c[k] = function (...a) { window.__draws.n++; return o.apply(this, a); }; } } const from = window.__draws.n; await wait(500); return window.__draws.n - from;`);
      win.showInactive();
      const shown = await draws();
      win.emit("minimize");
      await run(`await wait(200);`);
      const hidden = await draws();
      win.emit("restore");
      await run(`await wait(200);`);
      const minimize = { shown, hidden, back: await draws() };
      const second = process.env.SMOKE_SECOND ? await secondRun() : null;
      // 창을 가장 작게·크게 바꾸고 전체 화면을 오가도 화면이 창을 따라온다.
      // 크기(outer)는 테두리·제목 줄까지라 화면 안쪽(inner)은 운영체제마다 다르다 (윈도우 960×540 → 944×501)
      const sizes = [];
      if (process.env.SMOKE_SECOND) {
        win.showInactive();
        const measure = async (step) => {
          const read = () => run(`const c = document.querySelector("canvas").getBoundingClientRect(); return { inner: [innerWidth, innerHeight], canvas: [Math.round(c.width), Math.round(c.height)], over: document.documentElement.scrollWidth - innerWidth };`);
          const since = Date.now();
          await run(`await wait(500);`);
          let v = await read();
          // 창 크기 변경은 비동기라 화면이 따라올 때까지 기다린다 (최대 5초)
          while ((v.canvas[0] !== v.inner[0] || v.canvas[1] !== v.inner[1]) && Date.now() - since < 5000) {
            await run(`await wait(200);`);
            v = await read();
          }
          sizes.push({ step, outer: win.getSize(), content: win.getContentSize(), fullScreen: win.isFullScreen(), ...v, waitedMs: Date.now() - since });
        };
        for (const [w, h] of [[960, 540], [1600, 900], [400, 300]]) {
          win.setSize(w, h);
          await measure(`${w}×${h}`);
        }
        win.setFullScreen(true);
        await measure("전체 화면");
        win.setFullScreen(false);
        await measure("전체 화면에서 돌아옴");
      }
      const file = fs.existsSync(saveFile()) ? fs.readFileSync(saveFile(), "utf8") : null;
      const broken = path.join(app.getPath("userData"), "save.broken.json");
      console.log("SMOKE", JSON.stringify({ ...title, paused, screens, sheets, errors, minimize, opened, second, sizes, fileRuns: file === null ? null : (safeRuns(file) ?? "깨짐"), broken: fs.existsSync(broken) ? fs.readFileSync(broken, "utf8") : null }));
      // 제목 화면으로 다시 열고 종료 버튼으로 앱이 닫히는지 본다 (안 닫히면 위의 시간 초과)
      win.webContents.once("did-finish-load", () => void run(`await wait(500); act("quit").click();`).catch(() => {}));
      win.webContents.reload();
    } catch (e) {
      console.log("SMOKE 실패", String(e));
      app.exit(1);
    }
  });
}

function safeRuns(text) {
  try {
    return JSON.parse(text).runs;
  } catch {
    return null;
  }
}
app.on("window-all-closed", () => app.quit());
