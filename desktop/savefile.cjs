// 세이브 파일 쓰기·읽기 (fs를 받아서 테스트할 수 있게 뺐다)
// 쓰기: 임시 파일에 쓰고 이름을 바꾼다. 윈도우에서 백신·클라우드가 파일을 잡고 있으면 이름 바꾸기가 실패할 수 있어
// 그때는 본 파일에 바로 덮어쓴다. 그것도 실패하면 임시 파일이 남고, 다음에 켤 때 더 새것이면 그것을 쓴다.
// 임시 파일부터 못 쓰면(디스크 가득) 본 파일은 건드리지 않는다: 바로 덮어쓰면 멀쩡한 세이브가 잘렸다.
// 덮어쓰기 전의 온전한 세이브는 .bak에 한 벌 남긴다.

function writeSave(fs, file, text) {
  const tmp = file + ".tmp";
  try {
    fs.writeFileSync(tmp, text);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // 잘린 임시 파일은 readSave가 JSON이 아니라서 버린다
    }
    return false;
  }
  keepPrevious(fs, file, text);
  try {
    fs.renameSync(tmp, file);
    return true;
  } catch {
    try {
      fs.writeFileSync(file, text);
    } catch {
      return false;
    }
    try {
      fs.unlinkSync(tmp);
    } catch {
      // 남아 있어도 본 파일이 더 새것이다
    }
    return true;
  }
}

/** 지금 본 파일이 온전하면 .bak에 (이것이 실패해도 저장은 한다) */
function keepPrevious(fs, file, next) {
  const main = read(fs, file);
  if (!main || main.text === next || !isJson(main.text)) return;
  try {
    fs.writeFileSync(file + ".bak.tmp", main.text);
    fs.renameSync(file + ".bak.tmp", file + ".bak");
  } catch {
    // 옛 .bak이 그대로 남는다
  }
}

/** 한 번 전에 저장한 것 (없으면 null) */
function readBackup(fs, file) {
  return read(fs, file + ".bak")?.text ?? null;
}

function read(fs, file) {
  try {
    return { text: fs.readFileSync(file, "utf8"), time: fs.statSync(file).mtimeMs };
  } catch {
    return null;
  }
}

function isJson(text) {
  try {
    return typeof JSON.parse(text) === "object";
  } catch {
    return false;
  }
}

/**
 * 시작할 때 쓸 세이브 글 (없으면 null). 임시 파일이 온전한 JSON이고, 본 파일이 없거나 더 낡았거나 깨졌으면 그것.
 * (본 파일에 바로 덮어쓰다 끊기면 잘린 본 파일이 임시 파일보다 새것으로 남는다)
 */
function readSave(fs, file) {
  const main = read(fs, file);
  const tmp = read(fs, file + ".tmp");
  if (tmp && isJson(tmp.text) && (!main || tmp.time > main.time || !isJson(main.text))) return tmp.text;
  return main ? main.text : null;
}

/**
 * 옛 저장 폴더(oldDirs, 앞의 것부터)에서 새 폴더로 옮겨 온다. 새 폴더에 세이브가 이미 있으면 아무것도 하지 않는다.
 * 옛 것은 지우지 않는다. 세이브와 한 벌 전(.bak), 창 자리(window.json), 설정이 든 브라우저 저장소 폴더를 새 쪽에 없는 것만 복사한다.
 */
function migrateSave(fs, path, oldDirs, newDir) {
  const file = path.join(newDir, "save.json");
  if (fs.existsSync(file) || fs.existsSync(file + ".tmp")) return false;
  const oldDir = [oldDirs].flat().find((d) => path.resolve(d) !== path.resolve(newDir) && (readSave(fs, path.join(d, "save.json")) !== null || fs.existsSync(path.join(d, "Local Storage"))));
  if (!oldDir) return false;
  try {
    fs.mkdirSync(newDir, { recursive: true });
    // 하나가 안 옮겨져도 나머지는 옮긴다
    for (const name of ["Local Storage", "window.json", "save.json.bak"]) {
      try {
        const from = path.join(oldDir, name);
        const to = path.join(newDir, name);
        if (fs.existsSync(from) && !fs.existsSync(to)) fs.cpSync(from, to, { recursive: true });
      } catch {
        // 설정·창 자리를 못 옮겨도 세이브는 옮긴다
      }
    }
  } catch {
    return false;
  }
  const text = readSave(fs, path.join(oldDir, "save.json"));
  return text === null ? true : writeSave(fs, file, text);
}

/**
 * 저장 지우기(처음부터 다시): 새 세이브를 본 파일에 쓰고, 옛 진행이 되살아날 수 있는 사본을 지운다.
 * 파일은 남긴다: 지우면 옛 이름의 폴더에서 다시 옮겨 오고(migrateSave), 스팀 클라우드도 새 파일을 올려야 옛것을 덮는다.
 * 본 파일을 못 쓰면 false이고 아무것도 지우지 않는다.
 */
function wipeSave(fs, path, file, text) {
  if (!writeSave(fs, file, text)) return false;
  for (const old of [file + ".bak", file + ".bak.tmp", file + ".tmp", path.join(path.dirname(file), "save.broken.json")]) {
    try {
      fs.unlinkSync(old);
    } catch {
      // 없으면 그만
    }
  }
  return true;
}

module.exports = { writeSave, readSave, readBackup, migrateSave, wipeSave };
