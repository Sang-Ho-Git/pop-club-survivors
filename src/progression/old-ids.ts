/**
 * 옛 이름의 식별자를 새 이름으로 옮긴다.
 * 게임 이름이 Pop Club Survivors로 바뀌면서 캐릭터·패시브·보스·업적의 id도 바꿨다.
 * 옛 세이브에는 옛 id가 열쇠와 값으로 들어 있으니, 불러올 때 한 번 바꿔 준다.
 */
import { QUESTS } from "./quests.ts";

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

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);

/** 두 기록에서 큰 쪽: 수는 큰 값, 배열·객체는 칸마다, 견줄 수 없으면 새 이름의 것 */
function larger(a: unknown, b: unknown): unknown {
  if (b === undefined) return a;
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (Array.isArray(a) && Array.isArray(b)) return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => larger(a[i], b[i]));
  if (isRec(a) && isRec(b)) return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, larger(a[k], b[k])]));
  return b;
}

/**
 * 옛 id와 새 id가 함께 든 세이브: id를 바꾸기 전 빌드가 새 세이브를 이어 쓰면 새 id의 기록은 그대로 두고 옛 id로 0부터 다시 적는다.
 * 캐릭터별 기록·강화·친구 미션은 어느 쪽도 버리지 않고 합친다. 그 밖의 칸은 새 이름의 값을 남긴다.
 */
function join(section: string, id: string, old: unknown, now: unknown): unknown {
  if (section === "meta") return larger(old, now);
  if (section === "quests" && Array.isArray(old) && Array.isArray(now)) {
    const list = QUESTS.chars[id]?.quests ?? [];
    return (larger(old, now) as number[]).map((max, i) => {
      const q = list[i];
      return q?.mode === "total" ? Math.min(q.n, (Number(old[i]) || 0) + (Number(now[i]) || 0)) : max;
    });
  }
  if (section === "characters" && isRec(old) && isRec(now)) {
    const out = larger(old, now) as Rec;
    for (const k of ["runs", "wins"]) out[k] = (Number(old[k]) || 0) + (Number(now[k]) || 0);
    // 끝없는 밤의 무기는 더 멀리 간 판의 것
    const far = (Number(old.endlessBest) || 0) > (Number(now.endlessBest) || 0) ? old : now;
    if (far.endlessBuild !== undefined) out.endlessBuild = far.endlessBuild;
    return out;
  }
  return now;
}

/** 값 전체(객체의 열쇠와 글 값, 배열 안까지)를 훑어 옛 id를 새 id로 바꾼 새 값을 돌려준다. section은 이 값이 들어 있던 칸 이름 */
export function renameOldIds<T>(v: T, section = ""): T {
  if (typeof v === "string") return renameOldIdText(v) as unknown as T;
  if (Array.isArray(v)) return v.map((x) => renameOldIds(x)) as unknown as T;
  if (v && typeof v === "object") {
    const out: Rec = {};
    const twice: [string, unknown][] = [];
    for (const [k, x] of Object.entries(v as Rec)) {
      const nk = renameOldIdText(k);
      // 새 열쇠가 이미 있으면(두 이름이 함께 든 세이브) 새 이름의 값을 먼저 적고 뒤에서 합친다
      if (nk !== k && Object.prototype.hasOwnProperty.call(v, nk)) twice.push([nk, x]);
      else out[nk] = renameOldIds(x, k);
    }
    for (const [k, x] of twice) out[k] = join(section, k, renameOldIds(x), out[k]);
    return out as T;
  }
  return v;
}
