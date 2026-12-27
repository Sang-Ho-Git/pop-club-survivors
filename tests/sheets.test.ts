/** 그림 시트를 못 읽으면 빈 칸 대신 대신 모양을 켠다 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { watchSheet } from "../web/sheets.ts";

const run = (ok: boolean): string[] => {
  const added: string[] = [];
  const probe = { onerror: null as (() => void) | null, src: "" };
  watchSheet("data:image/avif;base64,AAAA", "no-icons", () => probe, { classList: { add: (c) => void added.push(c) } });
  expect(probe.src).toContain("avif");
  if (!ok) probe.onerror?.();
  return added;
};

describe("그림 시트 읽기 실패", () => {
  it("실패했을 때만 표시를 남긴다", () => {
    expect(run(true)).toEqual([]);
    expect(run(false)).toEqual(["no-icons"]);
  });

  it("아이콘·배지 시트 둘 다 지켜보고, 표시마다 대신 모양이 있다", () => {
    const read = (p: string): string => readFileSync(new URL(p, import.meta.url), "utf8");
    expect(read("../web/art.ts")).toContain('watchSheet(icons, "no-icons")');
    expect(read("../web/dex.ts")).toContain('watchSheet(badgesUrl, "no-badges")');
    const css = read("../web/index.html");
    expect(css).toContain(".no-icons .ico");
    expect(css).toContain(".no-badges .badge");
  });
});
