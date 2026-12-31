// 데스크톱판 점검: 앱을 네 번 띄워 제목 화면·업적 호출·일시정지·세이브·종료를 확인한다.
//   node copy-game.cjs && node smoke.cjs   (화면이 없으면 xvfb-run -a node smoke.cjs)
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const electron = require("electron");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-smoke-"));
const file = (name) => path.join(dir, name);
let failed = 0;

function launch(label, env = { SMOKE_USER_DATA: dir }, lang = "ko") {
  const r = spawnSync(electron, [__dirname, "--smoke", "--no-sandbox", `--lang=${lang}`], { env: { ...process.env, ...env }, encoding: "utf8", timeout: 150000 });
  const line = (r.stdout ?? "").split("\n").find((l) => l.startsWith("SMOKE {"));
  // 시간 초과로 죽인 것도 Electron은 SIGTERM을 받아 0으로 끝난다: r.error를 함께 봐야 멈춘 것이 드러난다
  check(`${label}: 종료 버튼으로 정상 종료`, r.status === 0 && !r.error, `status ${r.status} ${r.error?.code ?? ""}\n${r.stdout}\n${r.stderr}`);
  return line ? JSON.parse(line.slice(6)) : {};
}

function check(label, ok, detail = "") {
  console.log(`${ok ? "통과" : "실패"} ${label}`);
  if (!ok) {
    failed++;
    if (detail) console.log(detail);
  }
}

const first = launch("처음 실행");
// 기본 창: 안쪽 1280×720, 화면이 작으면 작업 영역 안에서 최대. 어느 쪽이든 작업 영역을 넘지 않고 가운데
const near = (a, b) => Math.abs(a - b) <= 2;
const inArea = ({ outer: o, area: a }) => o.x >= a.x - 1 && o.y >= a.y - 1 && o.x + o.width <= a.x + a.width + 1 && o.y + o.height <= a.y + a.height + 1;
const opened = first.opened;
const wide = opened && (opened.content[0] >= 1280 || near(opened.outer.width, opened.area.width));
const tall = opened && (opened.content[1] >= 720 || near(opened.outer.height, opened.area.height));
check("기본 창: 안쪽 1280×720(또는 작업 영역 한계)이고 작업 영역 가운데", wide && tall && inArea(opened) && near(opened.outer.x - opened.area.x, (opened.area.width - opened.outer.width) / 2), JSON.stringify(opened));
console.log(`  · ${JSON.stringify(opened)}`);
check("제목: 종료가 있고 개발용 버튼이 없다", first.buttons?.includes("종료") && !first.buttons.includes("스테이지 시험") && !first.buttons.includes("테스트 설정"), JSON.stringify(first.buttons));
check("업적 호출·화면 콘솔 오류 없음", first.errors?.length === 0, JSON.stringify(first.errors));
check("포커스를 잃으면 일시정지", first.paused === true);
check("최소화한 동안에는 그리지 않고, 돌아오면 다시 그린다", first.minimize?.shown > 0 && first.minimize.hidden === 0 && first.minimize.back > 0, JSON.stringify(first.minimize));

fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), file("save.json"));
const runs = JSON.parse(fs.readFileSync(file("save.json"), "utf8")).runs;
check("세이브 파일을 이어 읽는다", launch("파일 세이브").runs === runs);

fs.rmSync(file("save.json"));
const local = launch("파일 없이 저장소만");
check("저장소 세이브를 이어 읽고 파일을 다시 만든다", local.runs === runs && local.fileRuns === runs, JSON.stringify(local));

fs.writeFileSync(file("save.json"), "{깨진 파일");
const broken = launch("깨진 파일");
check("깨진 원본을 남기고 게임이 뜬다", broken.broken === "{깨진 파일" && broken.runs === runs, JSON.stringify(broken));

// 이름 바꾸기에 실패해 임시 파일만 새것으로 남은 경우
// 복사(copyFileSync)는 윈도우에서 원본의 수정 시각을 옮겨 온다. 게임처럼 새로 쓴다
fs.writeFileSync(file("save.json.tmp"), fs.readFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json")));
fs.writeFileSync(file("save.json"), JSON.stringify({ ...JSON.parse(fs.readFileSync(file("save.json.tmp"), "utf8")), runs: 1 }));
fs.utimesSync(file("save.json"), new Date(Date.now() - 60000), new Date(Date.now() - 60000));
check("임시 파일이 더 새것이면 그것을 읽는다", launch("임시 파일").runs === runs);

// 직접 덮어쓰다 끊긴 본 파일: 임시 파일보다 새것이어도 깨졌으면 임시 파일을 읽는다
fs.writeFileSync(file("save.json.tmp"), fs.readFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json")));
fs.utimesSync(file("save.json.tmp"), new Date(Date.now() - 60000), new Date(Date.now() - 60000));
fs.writeFileSync(file("save.json"), '{"version":');
check("잘린 본 파일 대신 온전한 임시 파일을 읽는다", launch("잘린 파일").runs === runs);

// 창 상태 되살리기
const area = opened.area;
const state = (v) => fs.writeFileSync(file("window.json"), JSON.stringify(v));
const want = { x: area.x + 8, y: area.y + 8, width: 1000, height: 600 };
state({ bounds: want });
const back = launch("창 자리 저장").opened;
check("저장한 창 크기·위치를 되살린다", back && ["x", "y", "width", "height"].every((k) => near(back.outer[k], want[k])), JSON.stringify(back));
check("끝낼 때 창 상태를 남긴다", JSON.parse(fs.readFileSync(file("window.json"), "utf8")).bounds?.width >= 900);
state({ bounds: { x: 90000, y: 90000, width: 1000, height: 600 } });
const lost = launch("화면 밖 자리").opened;
check("저장한 자리가 화면 밖이면 기본 창", lost && inArea(lost) && lost.outer.width >= Math.min(1280, area.width) - 2, JSON.stringify(lost));
state({ bounds: want, fullScreen: true });
const full = launch("전체 화면 저장").opened;
check("전체 화면으로 끝냈으면 전체 화면으로 켠다", full?.fullScreen === true, JSON.stringify(full));
fs.rmSync(file("window.json"), { force: true });

// 두 번째 실행과 창 크기·전체 화면
const win = launch("두 번 실행", { SMOKE_USER_DATA: dir, SMOKE_SECOND: "1" });
check("두 번째 실행은 화면 없이 바로 끝나고 먼저 창에 알려진다", win.second?.status === 0 && !win.second.ran && win.second.seen, JSON.stringify(win.second));
// 최소 크기(960×540)는 바깥 크기로 지켜지고, 화면 안쪽은 캔버스가 꽉 채우며 가로로 넘치지 않는다
const fills = (v) => v.canvas[0] === v.inner[0] && v.canvas[1] === v.inner[1] && v.over === 0 && v.outer[0] >= 960 && v.outer[1] >= 540;
check("창 크기·전체 화면을 바꿔도 화면이 창을 채운다", win.sizes?.length === 5 && win.sizes.every(fills) && win.errors?.length === 0, [...(win.sizes ?? []).map((v) => JSON.stringify(v)), JSON.stringify(win.errors)].join("\n"));
// 통과해도 잰 값을 남긴다 (운영체제마다 안쪽 크기가 달라 기록이 필요하다)
for (const v of win.sizes ?? []) console.log(`  · ${JSON.stringify(v)}`);

// 새 화면들이 오류 없이 열린다 (완주한 적 있는 세이브라야 끝없는 밤·오늘의 도전·꾸미기가 보인다)
fs.rmSync(file("save.json.tmp"), { force: true });
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), file("save.json"));
const shown = launch("새 화면", { SMOKE_USER_DATA: dir, SMOKE_SCREENS: "1" });
for (const [name, result] of Object.entries(shown.screens ?? {})) check(`화면: ${name}`, result === "ok", result);
check("화면 열두 곳을 모두 열었고 콘솔 오류가 없다", Object.keys(shown.screens ?? {}).length === 12 && shown.errors?.length === 0, JSON.stringify(shown.errors));
// 그림 시트가 디코드되고 불투명한 칸이 있다 (AVIF를 못 읽는 Electron이면 아이콘이 통째로 빈다)
check("판 그림(바닥·보스·기믹)이 모두 그려진다", shown.sheets?.art?.total > 50 && shown.sheets.art.bad.length === 0, JSON.stringify(shown.sheets?.art ?? shown.sheets));
check("아이콘·배지 그림 시트가 실제로 그려진다", shown.sheets?.icons > 0.2 && shown.sheets?.badges > 0.2 && shown.sheets?.failed.length === 0, JSON.stringify(shown.sheets));
check("--dev 없이는 화면 어디에도 개발 단추가 없다", !shown.buttons?.some((b) => /개발자 도구|스테이지 시험|테스트 설정/.test(b)), JSON.stringify(shown.buttons));

// 판 이어 하기: 정비 상점에서 창을 닫아도 남고, 저장소가 없어도 save.json만으로 돌아온다
const rdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-resume-"));
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), path.join(rdir, "save.json"));
const made = launch("정비 상점에서 창 닫기", { SMOKE_USER_DATA: rdir, SMOKE_RESUME: "make" });
const onDisk = JSON.parse(fs.readFileSync(path.join(rdir, "save.json"), "utf8")).resume;
check("창을 닫으면 save.json에 이어 할 판이 남는다", made.shop === true && !!onDisk && made.errors?.length === 0, JSON.stringify(made));
console.log(`  · 이어 할 판 ${onDisk ? (JSON.stringify(onDisk).length / 1024).toFixed(1) : "-"}KB`);
const again = launch("다시 켜서 이어 하기", { SMOKE_USER_DATA: rdir, SMOKE_RESUME: "read" });
check("다시 켜면 이어 하기로 같은 정비 상점에 온다", /STAGE 2/.test(again.label ?? "") && again.shop === true, JSON.stringify(again));
fs.rmSync(path.join(rdir, "Local Storage"), { recursive: true, force: true });
const fileOnly = launch("세이브 파일만으로 이어 하기", { SMOKE_USER_DATA: rdir, SMOKE_RESUME: "read" });
check("save.json만으로도 이어 하기가 된다", fileOnly.shop === true, JSON.stringify(fileOnly));
fs.rmSync(rdir, { recursive: true, force: true });

// 세이브 파일에 못 쓰는 동안(읽기 전용·디스크 가득: 임시 파일 자리에 폴더를 두어 만든다) 한 것이 다음에 켤 때 남는다
const wdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-nowrite-"));
const wfile = path.join(wdir, "save.json");
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), wfile);
fs.mkdirSync(`${wfile}.tmp`);
const stale = fs.readFileSync(wfile, "utf8");
const blocked = launch("파일에 못 쓰는 채 정비 상점에서 닫기", { SMOKE_USER_DATA: wdir, SMOKE_RESUME: "make" });
check("파일에 못 써도 게임은 돌고 옛 파일은 그대로", blocked.shop === true && blocked.errors?.length === 0 && fs.readFileSync(wfile, "utf8") === stale, JSON.stringify(blocked));
fs.rmdirSync(`${wfile}.tmp`);
const healed = launch("다시 켜기", { SMOKE_USER_DATA: wdir, SMOKE_RESUME: "read" });
check("다시 켜면 못 쓴 동안의 판이 남아 있고 파일에도 적힌다", healed.shop === true && !!JSON.parse(fs.readFileSync(wfile, "utf8")).resume, JSON.stringify(healed));
fs.rmSync(wdir, { recursive: true, force: true });

// 판 도중에 닫아도(창 닫기·Alt+F4) 마지막 정비 상점의 판이 남는다
const mdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-mid-"));
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), path.join(mdir, "save.json"));
const mid = launch("판 도중에 창 닫기", { SMOKE_USER_DATA: mdir, SMOKE_RESUME: "make", SMOKE_RESUME_MID: "1" });
const left = JSON.parse(fs.readFileSync(path.join(mdir, "save.json"), "utf8")).resume;
check("판 도중에 닫아도 이어 할 판이 남는다", mid.playing === true && left?.run?.stageIndex === 0, JSON.stringify({ mid, stage: left?.run?.stageIndex }));
fs.rmSync(mdir, { recursive: true, force: true });

// 첫 실행 → 설정 바꿈(언어·소리·전체 화면) → 끔 → 다시 켬: 설정과 세이브가 남는다
const sdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-settings-"));
const changed = launch("설정 바꾸고 닫기", { SMOKE_USER_DATA: sdir, SMOKE_SETTINGS: "change" });
const kept = launch("설정 바꾼 뒤 다시 켜기", { SMOKE_USER_DATA: sdir, SMOKE_SETTINGS: "read" });
const want0 = (v) => v.lang === "English" && v.mute === "1" && Math.abs(v.sfx - 0.5) < 0.001 && v.fullScreen === true && v.errors?.length === 0;
check("처음 실행에서 언어·소리·전체 화면을 바꾼다", want0(changed), JSON.stringify(changed));
check("다시 켜면 설정과 세이브가 그대로다", want0(kept) && kept.fullLabel === "On" && kept.runs === changed.runs, JSON.stringify({ changed, kept }));
fs.rmSync(sdir, { recursive: true, force: true });

// 판 도중의 전체 화면 전환과 최소화
const pdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-play-"));
const play = launch("판 도중에 창 바꾸기", { SMOKE_USER_DATA: pdir, SMOKE_PLAY: "1" });
check("판 도중에 전체 화면을 켜고 꺼도 판이 이어진다", play.switched?.length === 2 && play.switched.every((v) => v.is === v.on && !v.after.paused && v.after.time > v.before.time + 0.3), JSON.stringify(play.switched));
check("최소화했다 돌아오면 일시정지이고 판 시각이 그대로다", play.away?.paused === true && play.back?.paused === true && Math.abs(play.back.time - play.away.time) < 0.05, JSON.stringify(play));
check("이어 하면 판이 다시 흐른다", play.resumed?.paused === false && play.resumed.time > play.back?.time + 0.3 && play.errors?.length === 0, JSON.stringify(play));
fs.rmSync(pdir, { recursive: true, force: true });

// R·패드 Y 바로 다시, 글자 200%의 설정, 메뉴 소리
const kdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-keys-"));
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), path.join(kdir, "save.json"));
const keyed = launch("단축키·글자 크기·메뉴 소리", { SMOKE_USER_DATA: kdir, SMOKE_KEYS: "1" });
check("결과가 뜨자마자 누른 R은 받지 않고, 잠시 뒤의 R과 패드 Y는 바로 다시", keyed.quick && keyed.early === "result" && keyed.later === "play" && keyed.again && keyed.padY === "play", JSON.stringify(keyed));
check("글자 크기 200%에서도 설정의 단추가 옆으로 나가지 않는다", keyed.big?.outside === 0, JSON.stringify(keyed.big));
check("메뉴에서 옮길 때 소리가 나고, 음소거면 만들지 않는다", keyed.sound > 0 && keyed.muted === 0 && keyed.errors?.length === 0, JSON.stringify(keyed));
fs.rmSync(kdir, { recursive: true, force: true });

// 쓰러진 직후·결과 창에서 닫았다 열기: 세이브 파일에 코인·판 수가 한 번만
const after = (mode) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-reopen-"));
  launch(`닫기 ${mode}`, { SMOKE_USER_DATA: d, SMOKE_REOPEN: mode });
  const got = launch(`다시 열기 ${mode}`, { SMOKE_USER_DATA: d, SMOKE_REOPEN: "read" });
  fs.rmSync(d, { recursive: true, force: true });
  return got;
};
const full0 = after("result:3000");
check("결과를 다 본 뒤 닫으면 한 판·코인이 파일에 남는다", full0.runs === 1 && full0.fileRuns === 1 && full0.coins > 0 && full0.fileCoins === full0.coins && !full0.left, JSON.stringify(full0));
for (const mode of ["fall:0", "fall:650", "result:0", "result:350"]) {
  const got = after(mode);
  check(`${mode}에서 닫았다 열어도 같다`, got.runs === 1 && got.fileRuns === 1 && got.coins === full0.coins && got.fileCoins === full0.coins && !got.left && got.errors?.length === 0, JSON.stringify({ got, full0 }));
}

// 고장 대비: 오류 기록, 폴더 단추, 절전, 모니터 분리, 화면 프로세스 죽음
const fdir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-fault-"));
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), path.join(fdir, "save.json"));
const fault = launch("고장 대비", { SMOKE_USER_DATA: fdir, SMOKE_FAULTS: "1" });
const logged = (kind, text) => fault.log?.find((l) => l.kind === kind && l.message.includes(text));
const whole = JSON.stringify(fault.log ?? []);
check("화면의 오류·거부가 버전·화면 크기와 함께 기록 파일에 남는다", !!logged("error", "점검용 오류")?.version && !!logged("error", "점검용 오류")?.size && !!logged("rejection", "점검용 거부"), whole);
check("기록에 폴더 경로가 없다", !whole.includes("file://") && !whole.includes(fault.home) && !whole.includes(__dirname), whole);
check("설정의 폴더 단추가 세이브 폴더와 기록 폴더를 연다", fault.opened?.length === 2 && fault.opened[0] === fdir && fault.opened[1] === path.join(fdir, "logs"), JSON.stringify(fault.opened));
check("절전에 들어가면 판이 멈춘다", fault.playing === true && fault.paused === true, JSON.stringify(fault));
check("모니터가 빠지면 창이 남은 화면으로 온다", fault.inside === true, JSON.stringify(fault.bounds));
check("화면 프로세스가 죽으면 적고 다시 불러온다", fault.reloaded === true && fault.title === true && !!fault.log?.some((l) => l.kind === "renderer-gone"), JSON.stringify(fault));
fs.rmSync(fdir, { recursive: true, force: true });

// 옛 폴더(PopClub, 더 옛날의 한글 팡클럽)의 세이브는 새 폴더로 옮겨 오고, 옛 것은 남는다
const appData = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-appdata-"));
const oldFile = path.join(appData, "팡클럽", "save.json");
const newFile = path.join(appData, "PopClubSurvivors", "save.json");
fs.mkdirSync(path.dirname(oldFile), { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), oldFile);
const moved = launch("옛 폴더에서 옮기기", { SMOKE_APP_DATA: appData });
check("옛 폴더의 세이브를 영문 폴더로 옮겨 읽고 옛 것은 남긴다", moved.runs === runs && fs.existsSync(newFile) && fs.existsSync(oldFile), JSON.stringify(moved));
// 새 폴더에 이미 있으면 옛 것으로 덮지 않는다
fs.writeFileSync(oldFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(oldFile, "utf8")), runs: 99 }));
check("새 폴더 세이브가 있으면 옛 것으로 덮지 않는다", launch("다시 실행", { SMOKE_APP_DATA: appData }).runs === runs);
fs.rmSync(appData, { recursive: true, force: true });

// 직전 이름(PopClub) 폴더만 있는 컴퓨터. 옛 한글 폴더도 있으면 PopClub이 우선. 브라우저 저장소의 옛 열쇠도 화면이 옮겨 읽는다
const renamed = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-renamed-"));
for (const [folder, n] of [["PopClub", runs], ["팡클럽", runs + 50]]) {
  fs.mkdirSync(path.join(renamed, folder), { recursive: true });
  fs.writeFileSync(path.join(renamed, folder, "save.json"), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(__dirname, "..", "tools", "saves", "meta2500.json"), "utf8")), runs: n }));
}
const carried = launch("PopClub 폴더에서 옮기기", { SMOKE_APP_DATA: renamed });
check("PopClub 폴더의 세이브를 새 폴더로 옮겨 읽고 옛 것은 남긴다", carried.runs === runs && fs.existsSync(path.join(renamed, "PopClubSurvivors", "save.json")) && fs.existsSync(path.join(renamed, "PopClub", "save.json")), JSON.stringify(carried));
fs.rmSync(renamed, { recursive: true, force: true });

// 처음 켜면 시스템 언어를 따른다: 한국어면 한국어(위의 모든 점검), 그 밖은 영어
for (const lang of ["en-US", "ja"]) {
  const ldir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-club-survivors-lang-"));
  const got = launch(`시스템 언어 ${lang}`, { SMOKE_USER_DATA: ldir, SMOKE_LANG: "1" }, lang);
  check(`시스템 언어가 ${lang}이면 영어로 켜진다`, got.title === "Pop Club Survivors" && got.buttons?.includes("Play"), JSON.stringify({ title: got.title, buttons: got.buttons }));
  fs.rmSync(ldir, { recursive: true, force: true });
}

fs.rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
