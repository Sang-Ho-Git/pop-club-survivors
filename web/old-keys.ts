/**
 * 옛 이름(pop-shepherd-*)의 브라우저 저장소 열쇠를 새 이름으로 한 번 옮긴다. 옛 것은 지우지 않는다.
 * 새 열쇠가 이미 있으면 그것이 우선이다. 다른 모듈이 저장소를 읽기 전에 돌아야 해서 main.ts가 맨 먼저 들여온다.
 */
export const OLD_PREFIX = "pop-shepherd-";
export const NEW_PREFIX = "pop-club-survivors-";
const DONE = `${NEW_PREFIX}moved`;

export function carryOldKeys(s: Pick<Storage, "length" | "key" | "getItem" | "setItem">): void {
  if (s.getItem(DONE) !== null) return;
  const old: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(OLD_PREFIX)) old.push(k);
  }
  // 새 세이브가 이미 있으면 옛 '한 벌 전'도 가져오지 않는다 (새 것이 깨졌을 때 훨씬 옛 판으로 돌아가지 않게)
  const hasSave = s.getItem(`${NEW_PREFIX}save-v1`) !== null;
  for (const k of old) {
    const name = k.slice(OLD_PREFIX.length);
    if (hasSave && name.startsWith("save")) continue;
    const to = NEW_PREFIX + name;
    const value = s.getItem(k);
    if (value !== null && s.getItem(to) === null) s.setItem(to, value);
  }
  // 옮길 것이 없었어도 적는다. 중간에 자리가 모자라 실패하면 적지 않고 다음에 다시 한다
  s.setItem(DONE, "1");
}

try {
  if (typeof localStorage !== "undefined") carryOldKeys(localStorage);
} catch {
  // 저장소가 막혀 있거나 가득 찼다: 게임은 그대로 뜬다
}
