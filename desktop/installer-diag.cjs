// 윈도우 설치 프로그램이 조용한 설치에서 죽는 일(0xC0000005)을 가리는 진단. CI에서만: node installer-diag.cjs <조건> <설치 파일> <횟수>
// 조건: base(/D= 있음) · nodir(기본 자리) · hangul(경로에 한글) · space(경로에 빈칸) · cmd(cmd start /wait) · sig(직전에 서명 확인) · sleep(서명 확인 뒤 3초 쉼) · noav(Defender 실시간 검사 끔)
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const [variant, setup, times] = process.argv.slice(2);
if (process.platform !== "win32" || !process.env.CI) process.exit(2);
const psEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== "psmodulepath"));
const ps = (cmd) => (spawnSync("powershell", ["-NoProfile", "-Command", cmd], { encoding: "utf8", env: psEnv }).stdout ?? "").trim();
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const run = (exe, args) => spawnSync(exe, args, { windowsVerbatimArguments: true, timeout: 180000 });

if (variant === "noav") ps("Set-MpPreference -DisableRealtimeMonitoring $true");
console.log(`조건 ${variant} · 실시간 검사 ${ps("(Get-MpComputerStatus).RealTimeProtectionEnabled")} · ${ps("(Get-CimInstance Win32_OperatingSystem).Caption")}`);

const root = fs.mkdtempSync(path.join(os.tmpdir(), "popclub-diag-"));
const fallback = path.join(process.env.LOCALAPPDATA, "Programs");
const results = [];
for (let i = 1; i <= Number(times); i++) {
  const dir = path.join(root, variant === "hangul" ? `한글폴더${i}` : variant === "space" ? `app dir ${i}` : `app${i}`);
  if (variant === "sig" || variant === "sleep") ps(`(Get-AuthenticodeSignature -LiteralPath '${setup}').Status`);
  if (variant === "sleep") sleep(3000);
  const since = new Date().toISOString();
  const t = Date.now();
  let r;
  if (variant === "nodir") r = run(setup, ["/S"]);
  else if (variant === "cmd") r = run("cmd.exe", ["/d", "/c", `start "" /wait "${setup}" /S /D=${dir}`]);
  else r = run(setup, ["/S", `/D=${dir}`]);
  // 설치된 자리: /D=가 없으면 기본 자리에서 찾는다
  const found = variant !== "nodir" ? dir : (fs.existsSync(fallback) ? fs.readdirSync(fallback).map((n) => path.join(fallback, n)).find((d) => fs.existsSync(path.join(d, "resources", "app.asar"))) : undefined);
  const ok = r.status === 0 && !r.error && !!found && fs.existsSync(path.join(found, "resources", "app.asar"));
  results.push(ok);
  console.log(`${i}회: ${ok ? "성공" : "실패"} status ${r.status} ${r.error?.code ?? ""} ${((Date.now() - t) / 1000).toFixed(1)}초 ${found ?? ""}`);
  if (!ok) {
    sleep(5000);
    console.log("  레지스트리의 설치 자리:", ps("Get-ChildItem HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall | ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object DisplayName -like '*0.1.0*' | ForEach-Object { $_.UninstallString }"));
    console.log(ps(`Get-WinEvent -FilterHashtable @{LogName='Application'; Id=1000,1001; StartTime=[datetime]'${since}'} -ErrorAction SilentlyContinue | Select-Object -First 3 | ForEach-Object { $_.Message }`));
  }
  // 다음 회차가 '처음 설치'와 같게 지운다
  if (found && fs.existsSync(found)) {
    const un = fs.readdirSync(found).find((n) => n.startsWith("Uninstall") && n.endsWith(".exe"));
    if (un) {
      const u = spawnSync(path.join(found, un), ["/S", `_?=${found}`], { argv0: `"${path.join(found, un)}"`, windowsVerbatimArguments: true, timeout: 180000 });
      if (u.status !== 0) console.log(`  삭제 status ${u.status}`);
    }
    fs.rmSync(found, { recursive: true, force: true });
  }
}
console.log(`결과 ${variant}: 첫 설치 ${results[0] ? "성공" : "실패"} · 전체 실패 ${results.filter((x) => !x).length}/${results.length}`);
