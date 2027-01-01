/** 스팀 출시 준비: 업적 등록 표, 라이선스 고지, 버전·이름·언어 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultLang, hasHangul } from "../src/i18n/translate.ts";
import { ACHIEVEMENTS } from "../src/progression/achievements.ts";
import { steamAchievements, steamJson, steamTable } from "../tools/steam-achievements.ts";

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("스팀 업적 등록 표", () => {
  it("문서의 표가 코드의 업적 목록과 같다 (다르면 node tools/steam-achievements.ts)", () => {
    expect(read("docs/steam-achievements.json")).toBe(steamJson());
    expect(read("docs/steam-achievements.md")).toBe(steamTable());
  });

  it("API 이름은 겹치지 않고, 두 언어가 다 있고, 아이콘은 256×256 한 쌍", () => {
    const list = steamAchievements();
    expect(list.length).toBe(ACHIEVEMENTS.length);
    expect(new Set(list.map((a) => a.apiName)).size).toBe(list.length);
    for (const a of list) {
      expect(a.apiName).toMatch(/^[A-Z0-9_]+$/);
      for (const t of [a.displayName, a.description]) {
        expect(t.koreana.length).toBeGreaterThan(0);
        expect(hasHangul(t.english), `${a.apiName}: ${t.english}`).toBe(false);
      }
      for (const f of [a.iconAchieved, a.iconUnachieved]) {
        expect(existsSync(new URL(`../${f}`, import.meta.url)), f).toBe(true);
        const png = readFileSync(new URL(`../${f}`, import.meta.url));
        expect([png.readUInt32BE(16), png.readUInt32BE(20)], f).toEqual([256, 256]);
      }
    }
  });

  it("업적이 열리면 지나는 한 곳: 게임 → preload → 본체의 스팀 호출", () => {
    // 게임 쪽에서 스팀을 부르는 곳은 tellSteam 하나다
    expect(read("web/main.ts").match(/desktop\.achieve\(/g)).toHaveLength(1);
    expect(read("desktop/preload.cjs")).toContain('achieve: (id) => ipcRenderer.send("achieve", id)');
    expect(read("desktop/main.cjs")).toContain("if (!SMOKE) steam.achieve(id);");
    expect(read("desktop/steam.cjs")).toContain("steam.achievement.activate(");
  });
});

describe("라이선스 고지", () => {
  it("쓰는 글꼴과 라이브러리가 적혀 있고, 게임 안과 설치본에 들어간다", () => {
    const n = read("assets/THIRD-PARTY-NOTICES.txt");
    for (const word of ["Jua", "Bagel Fat One", "SIL OPEN FONT LICENSE Version 1.1", "Electron contributors", "steamworks.js", "LICENSES.chromium.html"]) expect(n).toContain(word);
    for (const font of [...read("web/fonts.css").matchAll(/font-family: "([^"]+)"/g)].map((m) => m[1]!)) expect(n).toContain(font);
    // 게임이 실행 때 쓰는 npm 패키지가 생기면 여기도 고지를 더해야 한다
    expect(JSON.parse(read("package.json")).dependencies).toBeUndefined();
    expect(Object.keys(JSON.parse(read("desktop/package.json")).optionalDependencies)).toEqual(["steamworks.js"]);
    expect(read("web/main.ts")).toContain('import notices from "../assets/THIRD-PARTY-NOTICES.txt"');
    // 번역기가 긴 영어 고지를 훑지 않는다 (영어 화면이 멈췄다)
    expect(read("web/main.ts")).toContain("pre.dataset.noTranslate");
    const build = JSON.parse(read("desktop/package.json")).build;
    expect(build.files).toContain("THIRD-PARTY-NOTICES.txt");
    expect(build.extraFiles).toContain("THIRD-PARTY-NOTICES.txt");
  });
});

describe("언어 자동 선택", () => {
  it("시스템 언어가 한국어면 한국어, 그 밖은 영어", () => {
    expect([defaultLang("ko"), defaultLang("ko-KR"), defaultLang("en-US"), defaultLang("ja"), defaultLang(undefined)]).toEqual(["ko", "ko", "en", "en", "en"]);
  });
});
