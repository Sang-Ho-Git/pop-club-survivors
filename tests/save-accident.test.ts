/** 저장 중 사고: 디스크 가득, 깨진 파일, 더 새 버전, 아주 오래된 저장 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { browserStore, loadSave, memoryStore, newSave, parseSave, pickSaveText, recordRun, serializeSave, writeSave } from "../src/progression/save.ts";

const file = createRequire(import.meta.url)("../desktop/savefile.cjs") as {
  readSave(fs: unknown, file: string): string | null;
  readBackup(fs: unknown, file: string): string | null;
  writeSave(fs: unknown, file: string, text: string): boolean;
};

const played = (runs: number) => ({ ...newSave(), runs, coins: runs * 100 });
const text = (runs: number) => serializeSave(played(runs));
const temp = (): string => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pop-save-")), "save.json");

describe("데스크톱 세이브 파일", () => {
  it("저장할 때마다 한 번 전 것을 .bak에 남긴다", () => {
    const f = temp();
    expect(file.writeSave(fs, f, text(1))).toBe(true);
    expect(file.readBackup(fs, f)).toBeNull();
    file.writeSave(fs, f, text(2));
    expect(file.readBackup(fs, f)).toBe(text(1));
    // 깨진 본 파일은 .bak을 덮지 않는다
    fs.writeFileSync(f, "{깨짐");
    file.writeSave(fs, f, text(3));
    expect(file.readBackup(fs, f)).toBe(text(1));
  });

  it("디스크가 가득 차 임시 파일부터 못 쓰면 본 파일을 건드리지 않는다", () => {
    const f = temp();
    file.writeSave(fs, f, text(1));
    const full = {
      ...fs,
      writeFileSync: (p: string, t: string) => {
        fs.writeFileSync(p, t.slice(0, 5));
        throw Object.assign(new Error("가득"), { code: "ENOSPC" });
      },
    };
    expect(file.writeSave(full, f, text(2))).toBe(false);
    expect(file.readSave(fs, f)).toBe(text(1));
    expect(fs.existsSync(`${f}.tmp`)).toBe(false);
  });
});

describe("깨진 세이브 되돌리기", () => {
  it("지금 것이 깨졌으면 한 번 전 것으로 되돌리고 알린다", () => {
    const store = memoryStore();
    writeSave(store, played(1));
    writeSave(store, played(2));
    store.text = '{"version":2,"ru';
    let broken = "";
    let recovered = false;
    expect(loadSave(store, (t) => (broken = t), () => (recovered = true)).runs).toBe(1);
    expect(broken).toBe('{"version":2,"ru');
    expect(recovered).toBe(true);
    // 되돌린 것을 저장해도 깨진 글이 한 벌 전 자리를 덮지 않는다
    writeSave(store, played(3));
    expect(parseSave(store.backup!).ok).toBe(true);
  });

  it("더 새 버전의 저장은 읽지 않고 원본을 넘긴다", () => {
    const newer = JSON.stringify({ ...played(9), version: 99 });
    let kept = "";
    expect(loadSave(memoryStore(newer), (t) => (kept = t)).runs).toBe(0);
    expect(kept).toBe(newer);
  });

  it("파일과 브라우저 저장이 다 깨졌을 때만 .bak을 쓴다", () => {
    expect(pickSaveText("{깨짐", text(2), text(1))).toEqual({ text: text(2), rejected: "{깨짐" });
    expect(pickSaveText("{깨짐", null, text(1))).toEqual({ text: text(1), rejected: "{깨짐", recovered: true });
    expect(pickSaveText(null, null, text(1))).toEqual({ text: text(1), rejected: null, recovered: true });
    expect(pickSaveText(null, null, null)).toEqual({ text: null, rejected: null });
  });

  it("아주 오래된 저장(주말 전 구조)은 진행을 그대로 읽는다", () => {
    const old = JSON.stringify({ version: 2, coins: 700, meta: {}, runs: 12, wins: 2, bestStage: 15, unlocked: ["olly", "cue"], characters: { olly: { runs: 12, wins: 2, bestStage: 15 } } });
    const s = loadSave(memoryStore(old));
    expect([s.coins, s.runs, s.wins, s.characters.olly?.wins]).toEqual([700, 12, 2, 2]);
    expect(s.unlocked).toContain("cue");
    // 새 판을 적어도 그대로 이어진다
    expect(recordRun(s, { character: "olly", reached: 3, won: false, coins: 10 }).runs).toBe(13);
  });
});

describe("브라우저 저장 공간", () => {
  afterEach(() => vi.unstubAllGlobals());
  const box = (limit: number) => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      removeItem: (k: string) => m.delete(k),
      setItem: (k: string, v: string) => {
        const used = [...m].reduce((a, [kk, vv]) => a + (kk === k ? 0 : vv.length), 0);
        if (used + v.length > limit) throw new Error("가득");
        m.set(k, v);
      },
    });
    return m;
  };

  it("자리가 모자라면 한 벌 전 것을 버리고 지금 것을 남기고, 그래도 안 되면 false", () => {
    const m = box(text(1).length * 1.5);
    const store = browserStore("k");
    expect(store.write(text(1))).toBe(true);
    expect(store.write(text(2))).toBe(true);
    expect(m.get("k")).toBe(text(2));
    expect(store.write("x".repeat(10_000))).toBe(false);
    expect(m.get("k")).toBe(text(2));
  });
});

describe("데스크톱: 세이브 파일에 못 쓴 뒤", () => {
  const at = (runs: number): string => JSON.stringify({ version: 2, coins: 0, meta: {}, runs });
  it("옛 파일이 브라우저 저장의 새 진행을 덮지 않는다", () => {
    expect(pickSaveText(at(3), at(5), null, true)).toEqual({ text: at(5), rejected: null, local: true });
    expect(pickSaveText(at(5), at(5), null, true)).toMatchObject({ local: true });
  });
  it("실패가 없었거나, 파일 쪽이 더 많이 했으면 (클라우드) 파일이 기준", () => {
    expect(pickSaveText(at(3), at(5)).text).toBe(at(3));
    expect(pickSaveText(at(9), at(5), null, true).text).toBe(at(9));
    expect(pickSaveText(at(3), "{", null, true).text).toBe(at(3));
  });
});
