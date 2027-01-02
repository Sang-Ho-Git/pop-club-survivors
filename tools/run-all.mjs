/**
 * 전부 돌리기 (하루 한 번 정기 점검): 검사 → 빌드(경고도 실패) → 브라우저 점검 → 세이브 퍼즈(조금).
 * 화면 배치·다시 읽기 점검은 셋씩 나란히(--jobs 1이면 차례로), 누르는 때를 재는 점검(input·keys)은 혼자 돌린다. 항목마다 걸린 시간과 마지막 줄을, 끝에 한 줄 요약을 낸다. 하나라도 실패하면 종료 코드 1.
 *   node tools/run-all.mjs [--full] [--only check,keys] [--logs 폴더]      (npm run check:all)
 * 검사가 시간 초과로만 실패하면(바쁜 기계) 같은 검사를 시험 시간 제한만 늘려 한 번 더 돌리고 그렇게 적는다.
 * --full: 마지막 준비·코인 정산과 2분 넘는 점검(젤리·생기는 자리·창 바꿈·제목 글 대비)을 더하고 세이브 퍼즈를 200가지로. 브라우저 점검은 전역에 설치된 Playwright를 쓴다.
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const full = process.argv.includes("--full");
const only = arg("only")?.split(",");
const logs = arg("logs") ? resolve(arg("logs")) : mkdtempSync(join(tmpdir(), "pop-run-all-"));
mkdirSync(logs, { recursive: true });
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const env = { ...process.env, NODE_PATH: process.env.NODE_PATH ?? execFileSync(npm, ["root", "-g"], { encoding: "utf8" }).trim() };

/** [이름, 명령, 인자, 출력에 있으면 실패인 것] */
const STEPS = [
  ["check", npm, ["run", "check"]],
  // 빌드는 경고를 내고도 0으로 끝난다 (글꼴에 없는 한글 등)
  ["build", npm, ["run", "build:web"], /글꼴에 없는|▲ \[WARNING\]|\bwarning\b/i],
  // 20MB 넘는 파일 알림 (막지 않는다. '!' 줄은 통과해도 보여 준다)
  ["big-files", process.execPath, ["tools/big-files.mjs"]],
  // 나란히 돌려도 되는 것 (긴 것부터)
  ...(full ? [["save-fuzz", process.execPath, ["tools/save-fuzz.mjs", "--count", "200", "--workers", "2"], undefined, true]] : []),
  ...["ui-fit", "resume-check", ...(full ? ["crown-check"] : []), "focus-check", "hud-check", "hud-fade-check", "select-fit", "menu-sounds", "save-safety", "daily-check", "save-move-check", "quickkey-check", "reopen-check", "sound-nodes-check", "music-check", "title-check", "hit-fx-check", "boss-hud-check", "menu-input-check", "focus-lost-check", "old-save-check", "extreme-check", "quit-check", "safe-focus-check", "deck-check", "flow", "floor-contrast", "css-nest-check", "levelup-check", "card-fit", "resize-check", "sound-check", ...(full ? ["jelly-check", "spawn-check", "window-check", "title-contrast"] : [])].map((n) => [n.replace("-check", ""), process.execPath, [`tools/${n}.mjs`], undefined, true]),
  ...(full ? [] : [["save-fuzz", process.execPath, ["tools/save-fuzz.mjs", "--count", "30"], undefined, true]]),
  // 누른 것이 먹는지 시간을 재며 보는 것은 다른 것과 함께 돌리지 않는다
  ...["input-check", "keys-check", "tap-check"].map((n) => [n.replace("-check", ""), process.execPath, [`tools/${n}.mjs`]]),
].filter(([name]) => !only || only.includes(name));
const jobs = Math.max(1, Number(arg("jobs") ?? 3));

const LIMIT_MIN = 60;
const clock = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)}초` : `${Math.floor(ms / 60000)}분 ${Math.round((ms % 60000) / 1000)}초`);
const run = (cmd, args) =>
  new Promise((done) => {
    let out = "";
    // 세이브 퍼즈 200가지는 27~30분이 걸린다: 30분에 끊기면 마지막 판들이 "브라우저가 닫혔다"로 실패했다
    const c = spawn(cmd, args, { cwd: root, env, timeout: LIMIT_MIN * 60000 });
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (out += d));
    c.on("error", (e) => done({ code: 1, out: `${out}\n${e.message}` }));
    c.on("close", (code, signal) => done({ code: code ?? 1, out: signal ? `${out}\n${signal}로 끝남 (${LIMIT_MIN}분 제한)` : out }));
  });

const began = Date.now();
const failed = [];
const step = async ([name, cmd, args, forbid]) => {
  const at = Date.now();
  let { code, out } = await run(cmd, args);
  // 바쁜 기계에서 시험 러너가 시간을 넘기는 일이 있다. 다른 실패가 섞였으면 그대로 실패
  let again = "";
  if (name === "check" && code !== 0 && /Test timed out|Timeout calling "onTaskUpdate"/.test(out) && !/AssertionError|error TS\d+/.test(out)) {
    writeFileSync(join(logs, `${name}.first.log`), out);
    for (const [c, a] of [[npm, ["run", "typecheck"]], [npm, ["test", "--", "--testTimeout=60000", "--maxWorkers=2"]], [process.execPath, ["tools/i18n-missing.mjs"]]]) {
      ({ code, out } = await run(c, a));
      if (code !== 0) break;
    }
    again = " (시간 초과로 제한을 늘려 다시 돌림)";
  }
  writeFileSync(join(logs, `${name}.log`), out);
  const warned = forbid?.exec(out)?.[0];
  const ok = code === 0 && !warned;
  if (!ok) failed.push(name);
  const lines = out.trim().split("\n");
  console.log(`${ok ? "✓" : "✗"} ${name.padEnd(12)} ${clock(Date.now() - at).padEnd(8)} ${lines.at(-1)?.trim().slice(0, 100) ?? ""}${again}`);
  if (ok) for (const l of lines.filter((l) => l.startsWith("! "))) console.log(`    ${l.slice(0, 200)}`);
  if (!ok) console.log(lines.filter((l) => /✗|✘|FAIL|Error|error|실패|warning|글꼴에 없는/.test(l)).slice(0, 8).map((l) => `    ${l.trim().slice(0, 200)}`).join("\n"));
};
for (let i = 0; i < STEPS.length; ) {
  if (!STEPS[i][4]) {
    await step(STEPS[i++]);
    continue;
  }
  const group = [];
  while (i < STEPS.length && STEPS[i][4]) group.push(STEPS[i++]);
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let next = group.shift(); next; next = group.shift()) await step(next);
    }),
  );
}
console.log(`${failed.length ? `실패 ${failed.join(", ")}` : "모두 통과"} (${STEPS.length - failed.length}/${STEPS.length}, ${clock(Date.now() - began)}) · 기록 ${logs}`);
process.exit(failed.length ? 1 : 0);
