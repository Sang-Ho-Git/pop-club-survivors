// 출시 뒤 고장을 알아보기 위한 오류 기록. 사용자 데이터 폴더의 logs/error.log에 한 줄에 하나씩 남긴다.
// 담는 것은 시각·게임 판·화면 크기·스테이지·캐릭터·오류 글과 스택뿐이다. 폴더 경로(사용자 이름이 든다)는 지운다.
const path = require("node:path");

const MAX_BYTES = 256 * 1024; // 넘으면 error.old.log로 넘기고 새로 쓴다 (두 개까지만)
const MAX_TEXT = 4000;

/** 글에서 파일 경로를 파일 이름만 남기고 지운다. extra는 더 지울 것 (홈 폴더·계정 이름) */
function scrub(text, extra = []) {
  let s = String(text ?? "").slice(0, MAX_TEXT);
  // file:///C:/Users/이름/…/game.html → game.html (빈칸이 든 폴더 이름도)
  s = s.replace(/file:\/\/[^\n()]*\//g, "");
  // C:\Users\이름\… 과 /home/이름/…, /Users/이름/…
  s = s.replace(/[A-Za-z]:[\\/](?:[^\\/\n:()]+[\\/])+/g, "").replace(/(?<![\w.])\/(?:home|Users|root|tmp|var|opt|mnt|media|run)\/(?:[^/\n:()]+\/)*/g, "");
  for (const e of extra) if (e && e.length > 2) s = s.split(e).join("~");
  return s;
}

const FIELDS = ["version", "screen", "size", "stage", "character"];

/** 한 줄짜리 기록. entry = { kind, message, stack?, version?, screen?, size?, stage?, character? } */
function formatEntry(entry, extra, now = new Date()) {
  const out = { time: now.toISOString(), kind: scrub(entry.kind, extra) };
  for (const k of FIELDS) if (entry[k] !== undefined && entry[k] !== null && entry[k] !== "") out[k] = typeof entry[k] === "number" ? entry[k] : scrub(entry[k], extra).slice(0, 40);
  out.message = scrub(entry.message, extra);
  if (entry.stack) out.stack = scrub(entry.stack, extra);
  return JSON.stringify(out) + "\n";
}

const logDir = (userData) => path.join(userData, "logs");
const logFile = (userData) => path.join(logDir(userData), "error.log");

/** 덧붙인다. 기록 때문에 게임이 죽으면 안 되므로 실패는 false로만 */
function appendLog(fs, userData, line) {
  try {
    fs.mkdirSync(logDir(userData), { recursive: true });
    const file = logFile(userData);
    let size = 0;
    try {
      size = fs.statSync(file).size;
    } catch {
      // 처음
    }
    if (size + Buffer.byteLength(line) > MAX_BYTES && size > 0) fs.renameSync(file, path.join(logDir(userData), "error.old.log"));
    fs.appendFileSync(file, line);
    return true;
  } catch {
    return false;
  }
}

/** 한 번 켠 동안 남기는 수를 막는다 (매 프레임 나는 오류가 디스크를 채우지 않게). 같은 글은 한 번만 */
function limiter(max = 50) {
  const seen = new Set();
  return (key) => {
    if (seen.size >= max || seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}

module.exports = { scrub, formatEntry, appendLog, limiter, logDir, logFile, MAX_BYTES };
