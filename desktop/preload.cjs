// 게임 페이지에 데스크톱 기능을 내준다 (window.popDesktop)
const { contextBridge, ipcRenderer } = require("electron");
let fullscreen = false;
ipcRenderer.on("app-fullscreen", (_ev, on) => {
  fullscreen = on;
});
contextBridge.exposeInMainWorld("popDesktop", {
  /** 시작할 때 파일에 있던 세이브 (없으면 null) */
  initialSave: ipcRenderer.sendSync("save-read"),
  /** 한 번 전에 저장한 것 (세이브가 깨졌을 때 되돌린다) */
  backupSave: ipcRenderer.sendSync("save-backup"),
  onSaveResult: (cb) => ipcRenderer.on("save-result", (_ev, ok) => cb(ok)),
  saveWritten: (text) => ipcRenderer.send("save-write", text),
  achieve: (id) => ipcRenderer.send("achieve", id),
  quit: () => ipcRenderer.send("quit"),
  logError: (entry) => ipcRenderer.send("log-error", entry),
  openFolder: (which) => ipcRenderer.send("open-folder", which),
  backupBroken: (text) => ipcRenderer.send("save-broken", text),
  toggleFullscreen: () => ipcRenderer.send("toggle-fullscreen"),
  isFullscreen: () => fullscreen,
  onFocus: (cb) => ipcRenderer.on("app-focus", (_ev, on) => cb(on)),
  onMinimize: (cb) => ipcRenderer.on("app-minimized", (_ev, on) => cb(on)),
  onFullscreen: (cb) => ipcRenderer.on("app-fullscreen", (_ev, on) => cb(on)),
});
