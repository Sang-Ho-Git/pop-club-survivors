import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CAMPAIGN, CHARACTERS } from "../src/data/index.ts";

/** 시험 진입 빌드가 없는 캐릭터는 #auto-...-sN이 조용히 1스테이지에서 시작한다 (후룩·야호·차곡·두근이 그랬다) */
it("모든 캐릭터에 2~15스테이지 진입 빌드가 있다 (없으면: node tools/dev-builds.ts --chars <이름>)", () => {
  const builds = JSON.parse(readFileSync(new URL("../web/dev-builds.json", import.meta.url), "utf8")) as Record<string, Record<string, unknown>>;
  const missing = Object.keys(CHARACTERS).filter((c) => CAMPAIGN.some((_, i) => i > 0 && !builds[c]?.[String(i + 1)]));
  expect(missing).toEqual([]);
});
