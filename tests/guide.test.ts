import { describe, expect, it } from "vitest";
import { guidesSeen, markGuide, wantsFirst, wantsGuide } from "../src/progression/guide.ts";
import { newSave, parseSave, serializeSave } from "../src/progression/save.ts";

describe("캐릭터별 첫 판 길잡이", () => {
  it("새 세이브에서는 모두 나오고, 본 뒤에는 안 나온다", () => {
    const save = newSave();
    expect(wantsGuide(save, "olly")).toBe(true);
    const seen = markGuide(save, "olly");
    expect(wantsGuide(seen, "olly")).toBe(false);
    expect(wantsGuide(seen, "cue")).toBe(true);
    expect(markGuide(seen, "olly").guides).toEqual(["olly"]);
  });

  it("목록이 없는 옛 세이브는 해 본 캐릭터를 본 것으로 친다", () => {
    const save = { ...newSave(), characters: { cue: { runs: 2, wins: 0, bestStage: 3 } } };
    expect(guidesSeen(save)).toEqual(["cue"]);
    expect(wantsGuide(save, "cue")).toBe(false);
    expect(wantsGuide({ ...save, guides: [] }, "cue")).toBe(true); // 다시 보기
  });

  it("세이브에 남는다", () => {
    const back = parseSave(serializeSave(markGuide(newSave(), "frost")));
    expect(back.ok && back.save.guides).toEqual(["frost"]);
  });
});

it("처음 만나는 화면의 한 줄은 한 번만, 옛 세이브로 여러 판 한 사람에게는 띄우지 않는다", () => {
  const fresh = newSave();
  expect(wantsFirst(fresh, "@chest")).toBe(true);
  expect(wantsFirst(markGuide(fresh, "@chest"), "@chest")).toBe(false);
  // 첫 판 안내를 본 새 사람은 뒤늦게 처음 만나는 것도 본다
  expect(wantsFirst({ ...markGuide(fresh, "olly"), runs: 30 }, "@commotion")).toBe(true);
  const old = { ...fresh, runs: 30 };
  delete old.guides;
  expect(wantsFirst(old, "@chest")).toBe(false);
  expect(wantsFirst({ ...old, guides: [] }, "@chest")).toBe(true);
});
