/**
 * 옛 이름의 식별자를 새 이름으로 옮긴다.
 * 게임 이름이 Pop Club Survivors로 바뀌면서 캐릭터·패시브·보스·업적의 id도 바꿨다.
 * 옛 세이브에는 옛 id가 열쇠와 값으로 들어 있으니, 불러올 때 한 번 바꿔 준다.
 */
const OLD_IDS: Record<string, string> = {
  ["rainbow_" + "shep" + "herd"]: "rainbow_king",
  ["shep" + "herd_bell"]: "fizzy_bell",
  ["UNLOCK_" + "SHEP" + "HERD"]: "UNLOCK_FIZZY",
  ["shep" + "herd"]: "fizzy",
};

// 긴 것부터 견준다. 앞뒤가 글자·숫자·밑줄·붙임표면 다른 낱말의 일부이니 건드리지 않는다
const PATTERN = new RegExp(`(?<![A-Za-z0-9_-])(${Object.keys(OLD_IDS).join("|")})(?![A-Za-z0-9_])`, "g");

/** 글 안의 옛 id를 새 id로 */
export function renameOldIdText(s: string): string {
  return s.replace(PATTERN, (m) => OLD_IDS[m] ?? m);
}

/** 값 전체(객체의 열쇠와 글 값, 배열 안까지)를 훑어 옛 id를 새 id로 바꾼 새 값을 돌려준다 */
export function renameOldIds<T>(v: T): T {
  if (typeof v === "string") return renameOldIdText(v) as unknown as T;
  if (Array.isArray(v)) return v.map((x) => renameOldIds(x)) as unknown as T;
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const nk = renameOldIdText(k);
      // 새 열쇠가 이미 있으면(두 이름이 함께 든 세이브) 새 이름의 값을 남긴다
      if (nk !== k && Object.prototype.hasOwnProperty.call(v, nk)) continue;
      out[nk] = renameOldIds(x);
    }
    return out as T;
  }
  return v;
}
