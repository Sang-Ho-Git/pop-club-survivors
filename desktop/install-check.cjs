// 만든 설치 파일을 실제로 설치해 보고 확인한다. smoke.cjs는 저장소의 코드를 바로 띄우므로 "설치본에 빠진 파일"은 못 잡는다.
//   npm run dist:win|dist:linux 뒤에 node install-check.cjs
// 윈도우: 설치 프로그램을 조용히 설치 → 띄움 → 삭제. 리눅스: dist/linux-unpacked를 띄운다.
// 진짜 세이브 자리(%APPDATA%\PopClubSurvivors, ~/.config/PopClubSurvivors)를 쓰므로 CI에서만 돈다. 내 컴퓨터에서 돌리려면 CI=1을 주되,
// 그 자리에 세이브가 이미 있으면 멈춘다.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const WIN = process.platform === "win32";
const MAX_MB = 150; // 지금 80~110MB. 크게 늘면 무언가 잘못 들어간 것

let failed = 0;
function check(label, ok, detail = "") {
  console.log(`${ok ? "통과" : "실패"} ${label}`);
  if (!ok) {
    failed++;
    if (detail) console.log(detail);
  }
}

// CI의 pwsh가 넘긴 PSModulePath를 두면 Windows PowerShell이 서명 모듈을 못 읽는다
function powershell(command) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== "psmodulepath"));
  const r = spawnSync("powershell", ["-NoProfile", "-Command", command], { encoding: "utf8", env });
  if (!r.stdout?.trim()) console.log(r.stderr);
  return (r.stdout ?? "").trim();
}

const userData = path.join(WIN ? process.env.APPDATA : (process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config")), "PopClubSurvivors");
if (!process.env.CI) {
  console.log("CI가 아니면 돌리지 않는다 (진짜 세이브 자리를 쓴다)");
  process.exit(2);
}
if (fs.existsSync(path.join(userData, "save.json"))) {
  console.log(`세이브가 이미 있어 멈춘다: ${userData}`);
  process.exit(2);
}

const dist = path.join(__dirname, "dist");
const packages = fs.readdirSync(dist).filter((n) => /\.(exe|zip|AppImage)$/.test(n));
for (const n of packages) {
  const mb = fs.statSync(path.join(dist, n)).size / 1024 / 1024;
  check(`${n}: ${mb.toFixed(1)}MB (${MAX_MB}MB 이하)`, mb > 30 && mb <= MAX_MB);
}

let appDir;
if (WIN) {
  const setup = packages.find((n) => n.endsWith(".exe"));
  check("설치 프로그램이 있다", !!setup);
  if (!setup) process.exit(1);
  // 서명 상태는 알려 주기만 한다. 서명이 없으면 처음 실행할 때 '알 수 없는 게시자' 경고가 뜬다
  const sig = powershell(`(Get-AuthenticodeSignature -LiteralPath '${path.join(dist, setup)}').Status`);
  console.log(`  · 코드 서명: ${sig || "알 수 없음"}${sig === "NotSigned" ? " (실행할 때 '알 수 없는 게시자' 경고가 뜬다)" : ""}`);
  appDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-install-")), "app");
  // NSIS: /D=는 마지막에, 따옴표 없이
  const r = spawnSync(path.join(dist, setup), ["/S", `/D=${appDir}`], { windowsVerbatimArguments: true, timeout: 180000 });
  check("조용한 설치가 끝난다", r.status === 0 && !r.error, `status ${r.status} ${r.error?.code ?? ""}`);
} else {
  appDir = path.join(dist, "linux-unpacked");
}

const files = fs.existsSync(appDir) ? fs.readdirSync(appDir) : [];
const isApp = (n) => (WIN ? n.endsWith(".exe") && !n.startsWith("Uninstall") : !/^chrome|\.|^lib/.test(n) && (fs.statSync(path.join(appDir, n)).mode & 0o111) !== 0 && fs.statSync(path.join(appDir, n)).isFile());
const exe = files.find(isApp);
check("실행 파일이 있다", !!exe, JSON.stringify(files));
for (const n of ["THIRD-PARTY-NOTICES.txt", "LICENSE.electron.txt", "LICENSES.chromium.html", path.join("resources", "app.asar")])
  check(`설치 폴더에 ${n}`, fs.existsSync(path.join(appDir, n)));
if (!exe) process.exit(1);

// 바로 가기 이름은 팡클럽 (시작 메뉴·바탕 화면)
const shortcuts = WIN ? [path.join(process.env.APPDATA, "Microsoft", "Windows", "Start Menu", "Programs", "팡클럽.lnk"), path.join(os.homedir(), "Desktop", "팡클럽.lnk")] : [];
for (const s of shortcuts) check(`바로 가기가 생긴다: ${path.basename(path.dirname(s))}\\팡클럽.lnk`, fs.existsSync(s), s);
if (WIN) {
  check("실행 파일 이름이 팡클럽.exe", exe === "팡클럽.exe", exe);
  // 아이콘은 눈으로 봐야 해서 기록에 base64 PNG로 남긴다
  const icon = powershell(`Add-Type -AssemblyName System.Drawing; $m = New-Object IO.MemoryStream; [System.Drawing.Icon]::ExtractAssociatedIcon('${path.join(appDir, exe)}').ToBitmap().Save($m, [System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($m.ToArray())`);
  console.log(`  · 아이콘 ${icon}`);
}

function launch(label, env = {}, program = path.join(appDir, exe)) {
  const r = spawnSync(program, ["--smoke", "--no-sandbox", "--lang=ko"], { env: { ...process.env, ...env }, encoding: "utf8", timeout: 120000 });
  // 줄 중간에서도 찾는다: AppImage를 풀어 실행하면 런타임이 늦게 비우는 파일 목록의 잘린 줄 뒤에 앱의 SMOKE 줄이 붙는다
  const line = (r.stdout ?? "").split("\n").map((l) => l.slice(Math.max(0, l.indexOf("SMOKE {")))).find((l) => l.startsWith("SMOKE {"));
  check(`${label}: 켜지고 정상 종료`, r.status === 0 && !r.error && !!line, `status ${r.status} ${r.error?.code ?? ""}\n${r.stdout}\n${r.stderr}`);
  return line ? JSON.parse(line.slice(6)) : {};
}

// 처음 실행: 아무것도 없는 컴퓨터
const first = launch("설치본 처음 실행");
check("제목 화면이 뜨고 콘솔 오류가 없다", first.buttons?.includes("종료") && first.errors?.length === 0, JSON.stringify(first));
check("사용자 데이터 폴더가 PopClubSurvivors에 생긴다", fs.existsSync(userData), userData);

// 세이브를 넣고 두 번 켠다: 읽고, 끄고 다시 켜도 남는다
const sample = path.join(__dirname, "..", "tools", "saves", "meta2500.json");
const runs = JSON.parse(fs.readFileSync(sample, "utf8")).runs;
fs.mkdirSync(userData, { recursive: true });
fs.copyFileSync(sample, path.join(userData, "save.json"));
const readRuns = () => JSON.parse(fs.readFileSync(path.join(userData, "save.json"), "utf8")).runs;
check("세이브 자리의 save.json을 읽는다", launch("설치본 두 번째 실행").runs === runs && readRuns() === runs);
check("다시 켜도 세이브가 남는다", launch("설치본 세 번째 실행").runs === runs && readRuns() === runs);

const fault = launch("설치본 고장 대비", { SMOKE_FAULTS: "1" });
check("설치본에서 새 판이 열리고 절전에 멈춘다", fault.playing === true && fault.paused === true, JSON.stringify({ playing: fault.playing, paused: fault.paused }));
const log = path.join(userData, "logs", "error.log");
check("오류 기록 파일이 logs/error.log에 생긴다", fs.existsSync(log) && fs.readFileSync(log, "utf8").includes("점검용 오류"), log);

// 리눅스는 올리는 AppImage 그대로도 띄워 본다 (FUSE가 없는 CI라 풀어서 실행). 창이 화면(작업 영역)을 넘지 않아야 한다
if (!WIN) {
  const image = packages.find((n) => n.endsWith(".AppImage"));
  if (image) {
    const got = launch("AppImage", { APPIMAGE_EXTRACT_AND_RUN: "1" }, path.join(dist, image));
    const { outer: o, area: a } = got.opened ?? {};
    check("AppImage: 제목 화면이 뜨고 창이 화면 안", got.buttons?.includes("종료") && got.errors?.length === 0 && !!o && o.width <= a.width + 1 && o.height <= a.height + 1, JSON.stringify(got));
    console.log(`  · AppImage 창 ${JSON.stringify(got.opened)}`);
  }
}

if (WIN) {
  const un = fs.readdirSync(appDir).find((n) => n.startsWith("Uninstall") && n.endsWith(".exe"));
  check("삭제 프로그램이 있다", !!un);
  if (un) {
    // _?=를 주면 삭제 프로그램이 임시 폴더로 옮겨 가지 않아 끝날 때까지 기다릴 수 있다
    const r = spawnSync(path.join(appDir, un), ["/S", `_?=${appDir}`], { argv0: `"${path.join(appDir, un)}"`, windowsVerbatimArguments: true, timeout: 180000 });
    check("조용한 삭제가 끝나고 실행 파일이 없어진다", r.status === 0 && !fs.existsSync(path.join(appDir, exe)), `status ${r.status} ${r.error?.code ?? ""}`);
    for (const s of shortcuts) check(`삭제하면 바로 가기가 없어진다: ${path.basename(path.dirname(s))}`, !fs.existsSync(s), s);
    check("삭제해도 세이브는 남는다", fs.existsSync(path.join(userData, "save.json")) && readRuns() === runs);
  }
}

process.exit(failed ? 1 : 0);
