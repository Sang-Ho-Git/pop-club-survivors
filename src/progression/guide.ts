import type { SaveData } from "./save.ts";

/**
 * 캐릭터별 '첫 판 길잡이'를 본 목록. 목록이 없는 옛 세이브는 해 본 캐릭터를 본 것으로 친다.
 * '다시 보기'는 빈 목록으로 만든다 (해 본 캐릭터도 다시 나온다).
 */
export const guidesSeen = (save: SaveData): string[] => save.guides ?? Object.keys(save.characters).filter((id) => save.characters[id]!.runs > 0);

export const wantsGuide = (save: SaveData, id: string): boolean => !guidesSeen(save).includes(id);

export function markGuide(save: SaveData, id: string): SaveData {
  const seen = guidesSeen(save);
  return { ...save, guides: seen.includes(id) ? seen : [...seen, id] };
}

/** 처음 만나는 화면에 붙는 한 줄 (강화 카드·다시 뽑기·상자·정비 상점·소동). 캐릭터 id와 겹치지 않게 '@'를 붙여 같은 목록에 적는다 */
export type FirstKey = "@levelup" | "@reroll" | "@chest" | "@shop" | "@commotion" | "@prism";

/** 아직 안 본 것. 길잡이 목록이 없던 옛 세이브로 이미 여러 판 한 사람에게는 띄우지 않는다 ('다시 보기'를 누르면 목록이 생겨 다시 나온다) */
export const wantsFirst = (save: SaveData, key: FirstKey): boolean => wantsGuide(save, key) && !(save.guides === undefined && save.runs >= 5);
