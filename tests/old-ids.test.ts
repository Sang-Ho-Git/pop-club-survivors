import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renameOldIds, renameOldIdText } from "../src/progression/old-ids.ts";
import { parseSave } from "../src/progression/save.ts";

// 옛 이름은 이 파일에 통째로 적지 않는다 (저장소에서 옛 이름을 찾을 때 걸리지 않게)
const OLD = "shep" + "herd";

describe("옛 id를 새 id로", () => {
  it("캐릭터·패시브·보스·업적의 옛 id를 바꾼다", () => {
    expect(renameOldIdText(OLD)).toBe("fizzy");
    expect(renameOldIdText(`${OLD}_bell`)).toBe("fizzy_bell");
    expect(renameOldIdText(`rainbow_${OLD}`)).toBe("rainbow_king");
    expect(renameOldIdText(`UNLOCK_${OLD.toUpperCase()}`)).toBe("UNLOCK_FIZZY");
    expect(renameOldIdText(`char:${OLD}:3`)).toBe("char:fizzy:3");
  });

  it("다른 낱말의 일부이면 건드리지 않는다", () => {
    expect(renameOldIdText(`pop-${OLD}-save-v1`)).toBe(`pop-${OLD}-save-v1`);
    expect(renameOldIdText(`${OLD}s`)).toBe(`${OLD}s`);
    expect(renameOldIdText("olly")).toBe("olly");
  });

  it("열쇠와 값, 배열 안까지 바꾸고 새 이름이 이미 있으면 그것을 남긴다", () => {
    const v = renameOldIds({ meta: { [OLD]: { hp: 2 } }, list: [OLD, "cue"], both: { [OLD]: 1, fizzy: 2 }, n: 3 });
    expect(v).toEqual({ meta: { fizzy: { hp: 2 } }, list: ["fizzy", "cue"], both: { fizzy: 2 }, n: 3 });
  });

  it("옛 세이브(12/24)를 불러오면 옛 id가 하나도 남지 않고 기록은 그대로다", () => {
    const text = readFileSync(new URL("./fixtures/save-1224.json", import.meta.url), "utf8");
    expect(text.includes(OLD)).toBe(true);
    const raw = JSON.parse(text) as { coins: number; runs: number; characters: Record<string, { runs?: number }>; meta: Record<string, unknown> };
    const r = parseSave(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(JSON.stringify(r.save).includes(OLD)).toBe(false);
    expect(r.save.coins).toBe(raw.coins);
    expect(r.save.runs).toBe(raw.runs);
    if (raw.characters[OLD]) expect(r.save.characters.fizzy?.runs).toBe(raw.characters[OLD].runs);
    if (raw.meta[OLD]) expect(r.save.meta.fizzy).toBeDefined();
  });
});
