import { describe, expect, it } from "vitest";
import { carryOldKeys } from "../web/old-keys.ts";

function store(init: Record<string, string>) {
  const m = new Map(Object.entries(init));
  return { m, get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("옛 이름의 저장소 열쇠 옮기기", () => {
  it("옛 열쇠만 있으면 모두 새 이름으로 복사하고 옛 것은 남긴다 (깨진 글도 그대로)", () => {
    const s = store({ "pop-shepherd-save-v1": "{깨진", "pop-shepherd-save-v1-prev": '{"runs":3}', "pop-shepherd-volume": "0.5", other: "x" });
    carryOldKeys(s);
    expect(s.getItem("pop-club-survivors-save-v1")).toBe("{깨진");
    expect(s.getItem("pop-club-survivors-save-v1-prev")).toBe('{"runs":3}');
    expect(s.getItem("pop-club-survivors-volume")).toBe("0.5");
    expect(s.getItem("pop-shepherd-save-v1")).toBe("{깨진");
    expect(s.getItem("pop-club-survivors-other")).toBeNull();
  });
  it("새 것이 있으면 새 것이 우선이고, 옛 '한 벌 전'도 가져오지 않는다", () => {
    const s = store({ "pop-shepherd-save-v1": "old", "pop-shepherd-save-v1-prev": "older", "pop-shepherd-keys": "a", "pop-club-survivors-save-v1": "new" });
    carryOldKeys(s);
    expect(s.getItem("pop-club-survivors-save-v1")).toBe("new");
    expect(s.getItem("pop-club-survivors-save-v1-prev")).toBeNull();
    expect(s.getItem("pop-club-survivors-keys")).toBe("a");
  });
  it("한 번만 옮긴다: 새 세이브를 지워도 옛 것이 되살아나지 않는다", () => {
    const s = store({ "pop-shepherd-save-v1": "old" });
    carryOldKeys(s);
    s.m.delete("pop-club-survivors-save-v1");
    carryOldKeys(s);
    expect(s.getItem("pop-club-survivors-save-v1")).toBeNull();
  });
});
