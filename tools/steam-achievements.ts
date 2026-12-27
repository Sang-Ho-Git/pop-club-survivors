/**
 * 스팀웍스 업적 등록용 표. 코드의 업적 목록에서 만든다 (손으로 고치지 않는다).
 *   node tools/steam-achievements.ts   → docs/steam-achievements.json, docs/steam-achievements.md
 * 코드와 어긋나면 tests/steam.test.ts가 실패한다.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { EN } from "../src/i18n/en.ts";
import { translate } from "../src/i18n/translate.ts";
import { ACHIEVEMENTS } from "../src/progression/achievements.ts";

const english = (ko: string): string => EN[ko] ?? translate(ko);

/** 스팀웍스의 언어 이름은 koreana·english */
export function steamAchievements() {
  return ACHIEVEMENTS.map((a) => ({
    apiName: a.id,
    displayName: { koreana: a.name, english: english(a.name) },
    description: { koreana: a.desc, english: english(a.desc) },
    hidden: false,
    iconAchieved: `assets/store/achievements/${a.id}.png`,
    iconUnachieved: `assets/store/achievements/${a.id}_locked.png`,
  }));
}

export const steamJson = (): string => `${JSON.stringify(steamAchievements(), null, 2)}\n`;

export function steamTable(): string {
  const cell = (s: string): string => s.replaceAll("|", "\\|");
  const rows = steamAchievements().map((a, i) => `| ${i + 1} | \`${a.apiName}\` | ${cell(a.displayName.koreana)} | ${cell(a.displayName.english)} | ${cell(a.description.koreana)} | ${cell(a.description.english)} | ${a.hidden ? "예" : "아니오"} | \`${a.apiName}.png\` | \`${a.apiName}_locked.png\` |`);
  return `# 스팀웍스 업적 등록 표 (${rows.length}개)

\`node tools/steam-achievements.ts\`가 코드에서 만든 파일이다. 손으로 고치지 않는다.
스팀웍스 '업적' 화면에서 API Name을 그대로 넣고, 언어는 English와 Korean(koreana)을 채운다. 아이콘은 \`assets/store/achievements/\`(256×256).

| # | API Name | 이름 | Name | 설명 | Description | 숨김 | 열림 아이콘 | 잠김 아이콘 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows.join("\n")}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("../docs/steam-achievements.json", import.meta.url), steamJson());
  writeFileSync(new URL("../docs/steam-achievements.md", import.meta.url), steamTable());
  console.log(`업적 ${ACHIEVEMENTS.length}개를 docs/steam-achievements.{json,md}에 적었다`);
}
