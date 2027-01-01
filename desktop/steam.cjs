// 스팀으로 가는 길은 여기 한 곳이다 (Electron 없이 시험할 수 있게 뺐다).
// steam_appid.txt(앱 ID 한 줄)·steamworks.js·켜 둔 스팀 가운데 하나라도 없으면 아무 일도 하지 않는다.

/** 알리지 못한 업적을 다시 해 보는 간격과 횟수: 켜자마자는 스팀이 통계를 아직 못 받았을 수 있다 */
const RETRY_MS = 5000;
const RETRY_TIMES = 6;

/**
 * @param {object} o
 * @param {typeof import("node:fs")} o.fs
 * @param {string} o.idFile steam_appid.txt의 자리
 * @param {() => any} o.load steamworks.js를 불러온다
 * @param {(...a: unknown[]) => void} [o.log]
 * @param {number} [o.retryMs]
 * @returns {{ on: boolean, achieve(id: unknown): void, stop(): void }}
 */
function connectSteam({ fs, idFile, load, log = console.log, retryMs = RETRY_MS }) {
  const off = { on: false, achieve() {}, stop() {} };
  let sw;
  let steam;
  try {
    // 앱 ID 파일이 없는 것은 스팀판이 아니라는 뜻이라 아무것도 남기지 않는다
    if (!fs.existsSync(idFile)) return off;
    const text = fs.readFileSync(idFile, "utf8").trim();
    if (!/^[1-9]\d*$/.test(text)) throw new Error(`steam_appid.txt에는 앱 ID 숫자 한 줄만: ${JSON.stringify(text.slice(0, 40))}`);
    sw = load();
    steam = sw.init(Number(text));
  } catch (e) {
    log("스팀 없이 실행:", String(e && e.message ? e.message : e));
    return off;
  }
  // 오버레이를 못 켜도 업적은 알린다. 앱이 준비되기 전에 불러야 한다 (명령줄 스위치를 더한다)
  try {
    sw.electronEnableSteamOverlay();
  } catch (e) {
    log("스팀 오버레이 없이 실행:", String(e && e.message ? e.message : e));
  }

  /** 스팀에 알린 것 */
  const done = new Set();
  /** 아직 못 알린 것 → 해 본 횟수 */
  const waiting = new Map();
  let timer = null;

  const tell = (id) => {
    try {
      // activate는 알리고 저장까지 하며, 못 했으면 false다
      if (steam.achievement.isActivated(id) || steam.achievement.activate(id)) {
        done.add(id);
        waiting.delete(id);
        return;
      }
    } catch (e) {
      log("업적 실패:", id, String(e));
    }
    const tried = (waiting.get(id) ?? 0) + 1;
    waiting.set(id, tried);
  };
  const later = () => {
    if (timer !== null || ![...waiting.values()].some((n) => n < RETRY_TIMES)) return;
    timer = setTimeout(() => {
      timer = null;
      for (const [id, tried] of [...waiting]) if (tried < RETRY_TIMES) tell(id);
      // 끝까지 안 되면 스팀웍스에 그 API 이름이 없는 것이다. 다음에 켤 때 게임이 다시 알린다
      for (const [id, tried] of waiting) if (tried === RETRY_TIMES) log("업적을 스팀에 알리지 못했다:", id);
      later();
    }, retryMs);
    timer.unref?.();
  };

  return {
    on: true,
    achieve(id) {
      const name = String(id);
      if (done.has(name) || waiting.has(name)) return;
      tell(name);
      later();
    },
    stop() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}

module.exports = { connectSteam, RETRY_TIMES };
