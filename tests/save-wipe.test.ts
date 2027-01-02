/** 저장 지우기: 데스크톱 세이브 파일과 사본 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { newSave, pickSaveText, serializeSave } from "../src/progression/save.ts";

const file = createRequire(import.meta.url)("../desktop/savefile.cjs") as {
  readSave(fs: unknown, file: string): string | null;
  readBackup(fs: unknown, file: string): string | null;
  writeSave(fs: unknown, file: string, text: string): boolean;
  wipeSave(fs: unknown, path: unknown, file: string, text: string): boolean;
  migrateSave(fs: unknown, path: unknown, oldDirs: string[], newDir: string): boolean;
};

const played = serializeSave({ ...newSave(), runs: 7, coins: 700 });
const fresh = serializeSave(newSave());
const dir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "pop-wipe-"));

describe("저장 지우기", () => {
  it("새 세이브를 쓰고 옛 진행이 든 사본(.bak · .tmp · 깨진 원본)을 지운다", () => {
    const d = dir();
    const f = path.join(d, "save.json");
    file.writeSave(fs, f, played);
    for (const extra of [`${f}.bak`, `${f}.tmp`, `${f}.bak.tmp`, path.join(d, "save.broken.json")]) fs.writeFileSync(extra, played);
    expect(file.wipeSave(fs, path, f, fresh)).toBe(true);
    expect(fs.readdirSync(d)).toEqual(["save.json"]);
    expect(file.readSave(fs, f)).toBe(fresh);
    expect(file.readBackup(fs, f)).toBeNull();
    // 다음에 켤 때: 브라우저에 옛 저장이 남아 있어도 파일이 기준이다
    expect(pickSaveText(file.readSave(fs, f), played).text).toBe(fresh);
    // 옛 이름의 폴더에 남은 저장이 다시 옮겨 오지 않는다
    const old = dir();
    file.writeSave(fs, path.join(old, "save.json"), played);
    expect(file.migrateSave(fs, path, [old], d)).toBe(false);
    expect(file.readSave(fs, f)).toBe(fresh);
  });

  it("파일에 못 쓰면 아무것도 지우지 않는다", () => {
    const d = dir();
    const f = path.join(d, "save.json");
    file.writeSave(fs, f, played);
    fs.writeFileSync(`${f}.bak`, played);
    const full = { ...fs, writeFileSync: () => { throw new Error("가득"); } };
    expect(file.wipeSave(full, path, f, fresh)).toBe(false);
    expect(file.readSave(fs, f)).toBe(played);
    expect(file.readBackup(fs, f)).toBe(played);
  });
});
