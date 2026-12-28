/** 데스크톱 오류 기록: 개인 경로를 지우고, 크기를 넘기면 넘기고, 같은 오류는 한 번만 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { watchErrors, type ErrorEntry } from "../web/errorlog.ts";

const log = createRequire(import.meta.url)("../desktop/errorlog.cjs") as {
  scrub(t: unknown, extra?: string[]): string;
  formatEntry(e: Record<string, unknown>, extra: string[], now?: Date): string;
  appendLog(fs: unknown, userData: string, line: string): boolean;
  limiter(max?: number): (key: string) => boolean;
  logDir(userData: string): string;
  MAX_BYTES: number;
};

describe("오류 기록", () => {
  it("폴더 경로와 계정 이름을 지우고 파일 이름·줄 번호는 남긴다", () => {
    const stack = "Error: x\n at f (file:///C:/Users/Hong Gildong/AppData/Local/pop/resources/app.asar/game.html:12:3)\n at g (C:\\Users\\hong\\pop\\main.cjs:4:1)\n at /home/hong/.config/PopClubSurvivors/save.json";
    const s = log.scrub(stack, ["hong"]);
    expect(s).not.toMatch(/Users|home|hong|Gildong|AppData/i);
    expect(s).toContain("game.html:12:3");
    expect(s).toContain("main.cjs:4:1");
    expect(s).toContain("save.json");
  });

  it("정해 둔 칸만 담는다", () => {
    const line = log.formatEntry({ kind: "error", message: "터짐", stage: 14, character: "clap", size: "1280x720@1", secret: "x" }, [], new Date(0));
    expect(JSON.parse(line)).toEqual({ time: "1970-01-01T00:00:00.000Z", kind: "error", size: "1280x720@1", stage: 14, character: "clap", message: "터짐" });
  });

  it("크기 상한을 넘으면 옛 파일로 넘기고 두 개만 남는다", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pop-log-"));
    const line = `${"가".repeat(3000)}\n`;
    for (let i = 0; i < 100; i++) expect(log.appendLog(fs, dir, line)).toBe(true);
    const files = fs.readdirSync(log.logDir(dir)).sort();
    expect(files).toEqual(["error.log", "error.old.log"]);
    for (const f of files) expect(fs.statSync(path.join(log.logDir(dir), f)).size).toBeLessThanOrEqual(log.MAX_BYTES);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("디스크에 못 써도 던지지 않는다", () => {
    const broken = { mkdirSync: () => { throw new Error("가득"); } };
    expect(log.appendLog(broken, "/x", "y\n")).toBe(false);
  });

  it("같은 오류는 한 번, 모두 합쳐도 상한까지만", () => {
    const allow = log.limiter(3);
    expect([allow("a"), allow("a"), allow("b"), allow("c"), allow("d")]).toEqual([true, false, true, true, false]);
  });

  it("화면의 오류와 거부를 상황과 함께 넘기고, 웹판에서는 아무것도 걸지 않는다", () => {
    const on: Record<string, (ev: never) => void> = {};
    const target = { addEventListener: (t: string, f: (ev: never) => void) => void (on[t] = f) };
    watchErrors(undefined, () => ({}), target);
    expect(Object.keys(on)).toEqual([]);
    const got: ErrorEntry[] = [];
    watchErrors((e) => got.push(e), () => ({ screen: "play", stage: 3 }), target);
    on.error!({ error: new Error("터짐") } as never);
    on.unhandledrejection!({ reason: "그냥 글" } as never);
    expect(got.map((e) => [e.kind, e.message, e.screen, e.stage])).toEqual([["error", "터짐", "play", 3], ["rejection", "그냥 글", "play", 3]]);
    expect(got[0]!.stack).toContain("터짐");
  });
});
