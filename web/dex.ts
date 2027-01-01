// 도감 화면: 모은 것과 남은 것. 목록은 데이터에서 읽는다 (캐릭터·무기·적·업적이 늘면 저절로 늘어난다).
// main.ts의 화면 도구를 넘겨받는다 (main.ts와 덜 얽히게).
import { COMMOTION_IDS } from "../src/combat/commotion.ts";
import { COMMOTION_ICON, COMMOTION_TEXT } from "./commotion.ts";
import { NIGHTS, nightRanks, nightStory } from "../src/progression/endless.ts";
import { CAMPAIGN, CHARACTERS, ENEMIES, WEAPONS } from "../src/data/index.ts";
import { COMBOS } from "../src/progression/combos.ts";
import { BRANCH_LEVEL, weaponLevel } from "../src/weapons/weapons.ts";
import { DECOR } from "../src/progression/decor.ts";
import { FULL_STARS, starsOf } from "../src/progression/mastery.ts";
import { ACHIEVEMENTS, earned, BADGE_STAND_IN } from "../src/progression/achievements.ts";
import { questsOf } from "../src/progression/quests.ts";
import { stageKinds, achievementProgress, branchesOf, canEvolve, collection, knownDex, obtainableEnemies, obtainableWeapons, percent } from "../src/progression/dex.ts";
import type { SaveData } from "../src/progression/save.ts";
import { icon, portrait } from "./art.ts";
import badgesUrl from "./art/badges.avif";
import { BADGE_COLS, BADGE_IDS } from "./badges.ts";
import { watchSheet } from "./sheets.ts";

watchSheet(badgesUrl, "no-badges");
import { freshCount, isFresh } from "./dex-new.ts";
import { enemyPortrait, friendPortrait, thingPortrait, type Thing } from "./render.ts";
import { uiIcon, type UiIcon } from "./ui-icons.ts";

export interface DexUi {
  el: (tag: string, cls?: string, text?: string) => HTMLElement;
  button: (label: string, onClick: () => void, cls?: string, act?: string) => HTMLButtonElement;
  row: (children: HTMLElement[], cls?: string) => HTMLElement;
  show: (nodes: HTMLElement[], cls?: string) => void;
  charName: (id: string) => string;
  /** 잠긴 캐릭터의 조건과 진행 글 */
  lockText: (id: string) => string;
  /** 체력·방어 같은 수치 한 줄 */
  stats: (id: string) => string;
  /** 잠긴 캐릭터를 여는 조건 한 줄 */
  condition: (id: string) => string;
  /** 입고 있는 옷까지 넣은 얼굴 색 (CSS filter, 기본이면 빈 글) */
  faceFilter: (id: string) => string;
  /** 솜씨 별 줄 */
  starRow: (n: number) => HTMLElement;
  /** 이름 줄 (별 다섯이면 왕관) */
  charTitle: (text: string, crowned: boolean) => HTMLElement;
  back: () => void;
  /** 캐릭터 카드 차례 (선택 화면과 같게) */
  order: string[];
  /** 그 캐릭터는 이렇게 논다 (한두 줄) */
  tip: (id: string) => string;
}

const num = (n: number): string => n.toLocaleString("ko-KR");

const TABS = [
  ["characters", "캐릭터"],
  ["weapons", "무기"],
  ["enemies", "방울"],
  ["achievements", "업적"],
  ["records", "기록"],
] as const;
type Tab = (typeof TABS)[number][0];
const TAB_ICON: Record<Tab, UiIcon> = { characters: "level", weapons: "burst", enemies: "bubble", achievements: "trophy", records: "clock" };
/** 탭의 분모가 무엇을 세는지 */
const COUNTS: Record<Tab, string> = {
  characters: "캐릭터마다 세 칸: 열기 · 완주 · 하드 완주 · 친구 미션을 하나 끝낼 때마다 코인과 꾸미기",
  weapons: "무기마다: 써 보기 · 진화 · 두 가지 스타일 모두 끝까지 키우기",
  enemies: "만난 방울의 종류",
  achievements: "달성한 업적",
  records: "지금까지의 기록 (수집률에는 넣지 않는다)",
};
let tab: Tab = "characters";
/** 보던 탭에 새 칸이 없으면 새 칸이 있는 첫 탭을 연다 */
export function showFreshTab(): void {
  if (freshCount(tab) === 0) tab = TABS.find(([id]) => freshCount(id) > 0)?.[0] ?? tab;
}

/** 적 한 줄 설명. 새 적은 data/enemies.json의 desc를 먼저 쓴다 */
const ENEMY_DESC: Record<string, string> = {
  jelly: "가장 흔한 방울. 같은 색 둘에 그 색 공을 맞히면 터진다.",
  gray: "색이 없어 무리에 끼지 않는다. 공을 맞히면 그 공 색으로 물든다.",
  stone: "무겁고 단단하다. 잘 밀리지 않는다.",
  spiky: "닿으면 더 아프다. 무기로는 밀리지 않고 팡 충격파에는 날아간다.",
  runner: "겁이 많아 가까이 가면 달아난다.",
  chief_jelly: "엘리트. 작은 방울을 거느린다.",
  chameleon: "엘리트. 몸 색을 계속 바꾼다.",
  armored: "엘리트. 앞쪽 갑옷 때문에 팡 피해를 절반만 받는다. 등 뒤에서 터뜨리자.",
  wool_giant: "보스. 바닥을 내려찍고 작은 방울을 내보낸다.",
  rainbow_king: "마지막 보스. 색을 바꾸며 방울 무리를 부른다.",
};
function enemyDesc(id: string): string {
  const def = ENEMIES[id] as { desc?: string; rank?: string } | undefined;
  return def?.desc ?? ENEMY_DESC[id] ?? (def?.rank === "boss" ? "보스 방울." : def?.rank === "elite" ? "엘리트 방울." : "방울 나라의 주민.");
}

function badge(ui: DexUi, id: string, done: boolean): HTMLElement {
  // 새 업적은 전용 그림을 그리기 전까지 비슷한 그림을 빌린다
  const k = BADGE_IDS.indexOf(BADGE_STAND_IN[id] ?? id);
  const e = ui.el("i", done ? "badge" : "badge locked");
  e.setAttribute("aria-hidden", "true");
  if (k < 0) {
    // 그림 시트에 아직 없는 업적 (tools/build-badges.mjs를 다시 돌리면 생긴다)
    e.textContent = "★";
    return e;
  }
  const rows = Math.ceil(BADGE_IDS.length / BADGE_COLS);
  e.style.backgroundImage = `url("${badgesUrl}")`;
  e.style.backgroundSize = `${BADGE_COLS * 100}% ${rows * 100}%`;
  e.style.backgroundPosition = `${((k % BADGE_COLS) / Math.max(1, BADGE_COLS - 1)) * 100}% ${(Math.floor(k / BADGE_COLS) / Math.max(1, rows - 1)) * 100}%`;
  return e;
}

function meter(ui: DexUi, cur: number, max: number): HTMLElement {
  const bar = ui.el("span", "tbar");
  bar.style.setProperty("--p", `${Math.round((100 * cur) / Math.max(1, max))}%`);
  return bar;
}

/** 해낸 것·남은 것 딱지들: 색만이 아니라 체크 표시로도 가른다 */
function marks(ui: DexUi, list: [boolean, string, string?][]): HTMLElement {
  return ui.row(
    list.map(([on, text, kind]) => ui.el("span", `mk${on ? " on" : ""}${kind ? ` ${kind}` : ""}`, text)),
    "mks",
  );
}

function card(ui: DexUi, cls: string, parts: (HTMLElement | null)[]): HTMLElement {
  const c = ui.el("div", `dex-card ${cls}`.trim());
  for (const p of parts) if (p) c.append(p);
  return c;
}

/** 지난번에 본 뒤로 새로 모은 칸에 딱지를 붙인다 (색만이 아니라 글로도) */
function tagFresh(ui: DexUi, group: Tab, id: string, c: HTMLElement): HTMLElement {
  if (isFresh(group, id)) {
    c.classList.add("is-new");
    c.append(ui.el("b", "new-tag", "새로"));
  }
  return c;
}

/** 캐릭터 탭의 차례: 여는 순서(기본) / 곧 열릴 친구 먼저 */
let nearFirst = false;
/** 잠긴 친구가 열리기까지 나아간 정도 (0~100) */
const unlockRate = (save: SaveData, id: string): number => achievementProgress(save, `UNLOCK_${id.toUpperCase()}`)[0];
const lockedOnes = (ui: DexUi, save: SaveData): string[] => ui.order.filter((id) => CHARACTERS[id] && !save.unlocked.includes(id));

/** 정렬 단추. 잠긴 친구가 둘 이상일 때만 (하나면 차례가 달라지지 않는다) */
function sortButton(ui: DexUi, save: SaveData): HTMLElement[] {
  if (tab !== "characters" || lockedOnes(ui, save).length < 2) return [];
  const b = ui.button(nearFirst ? "차례: 곧 열릴 친구 먼저" : "차례: 여는 순서대로", () => {
    nearFirst = !nearFirst;
    renderDex(ui, save);
    // 다시 그린 뒤에도 이 단추에 머문다 (패드·키보드로 거듭 누를 수 있게)
    document.querySelector<HTMLElement>(".dex-sort")?.focus({ preventScroll: true });
  }, "btn ghost toggle dex-sort", "dex-sort");
  return [b];
}

/** 캐릭터 탭에서 펼쳐 둔 친구 */
let opened = "";

function characterFace(ui: DexUi, id: string, cls: string): HTMLElement | null {
  const face = portrait(id);
  if (!face) return null;
  const img = document.createElement("img");
  img.src = face.src;
  img.alt = "";
  img.className = cls;
  const filter = ui.faceFilter(id);
  if (filter) img.style.filter = filter;
  return img;
}

/** 캐릭터 탭: 작은 카드 스무 장(얼굴·이름·별, 잠긴 친구는 별 대신 막대)과, 고른 한 명만 펼친 칸. 전에는 카드마다 미션 셋까지 적어 글이 빽빽했다 */
function characterCards(ui: DexUi, save: SaveData): HTMLElement[] {
  const ids = ui.order.filter((id) => CHARACTERS[id]);
  const shut = lockedOnes(ui, save);
  const list = nearFirst && shut.length > 1 ? [...shut.sort((a, b) => unlockRate(save, b) - unlockRate(save, a)), ...ids.filter((id) => save.unlocked.includes(id))] : ids;
  if (!list.includes(opened)) opened = list[0] ?? "";
  const box = ui.el("div", "dex-open");
  const tiles = new Map<string, HTMLElement>();
  const open = (id: string): void => {
    opened = id;
    for (const [k, t] of tiles) {
      t.classList.toggle("on", k === id);
      t.setAttribute("aria-pressed", String(k === id));
    }
    box.replaceChildren(...characterOpen(ui, save, id));
    box.classList.toggle("locked", !save.unlocked.includes(id));
  };
  for (const id of list) {
    const has = save.unlocked.includes(id);
    const got = starsOf(save, id).filter((s) => s.done).length;
    const t = ui.button("", () => open(id), has ? (got >= FULL_STARS ? "dex-tile mastered" : "dex-tile") : "dex-tile locked");
    t.dataset.friend = id;
    const pic = characterFace(ui, id, "tile-face");
    if (pic) t.append(pic);
    t.append(ui.charTitle(ui.charName(id), got >= FULL_STARS), has ? ui.starRow(got) : meter(ui, unlockRate(save, id), 100));
    // 방향키·패드로는 옮겨 가는 대로 펼쳐진다
    t.addEventListener("focus", () => open(id));
    tiles.set(id, tagFresh(ui, "characters", id, t));
  }
  open(opened);
  return [ui.row([...tiles.values()], "dex-tiles"), box];
}

/** 펼친 한 명: 누구인가 · 전적과 수치 | 솜씨 별 다섯 | 친구 미션 셋. 잠긴 친구는 여는 조건과 저마다의 진행 */
function characterOpen(ui: DexUi, save: SaveData, id: string): HTMLElement[] {
  const has = save.unlocked.includes(id);
  const r = save.characters[id];
  const pic = characterFace(ui, id, "open-face");
  const who = ui.el("div", "open-who");
  if (!has) {
    const [rule = "", ...ways] = ui.lockText(id).split(" · ");
    who.append(ui.el("strong", "", ui.charName(id)), ui.el("p", "open-rule", rule), ...ways.map((w) => ui.el("p", "", w)), ui.el("p", "marks", `${unlockRate(save, id)}%`), meter(ui, unlockRate(save, id), 100));
    return [...(pic ? [pic] : []), who];
  }
  const stars = starsOf(save, id);
  const got = stars.filter((s) => s.done).length;
  const night = [...(r?.endlessBest ? [`끝없는 밤 ${r.endlessBest}스테이지`] : []), ...(r?.prankBest ? [`장난 ${r.prankBest}개 완주`] : [])];
  who.append(
    ui.charTitle(ui.charName(id), got >= FULL_STARS),
    ui.el("p", "dex-tip", ui.tip(id)),
    ui.el("p", "", r?.runs ? `${r.runs}판 · 최고 ${r.bestStage}스테이지` : "아직 해 본 적 없다"),
    ...(night.length > 0 ? [ui.el("p", "", night.join(" · "))] : []),
    marks(ui, [[(r?.wins ?? 0) > 0, `완주 ${r?.wins ?? 0}`], [save.feats.hardWinners.includes(id), "하드 완주"], ...(r?.endlessBest ? NIGHTS.map((n): [boolean, string] => [(r.endlessBest ?? 0) >= n.from, `밤 ${n.from}`]) : [])]),
    ui.el("p", "open-stats", ui.stats(id)),
  );
  const task = (done: boolean, text: string, value?: number, goal?: number): HTMLElement => {
    const p = ui.el("p", done ? "task done" : "task");
    p.append(ui.el("span", "", text));
    if (!done && goal !== undefined) p.append(ui.el("b", "", `${num(value ?? 0)}/${num(goal)}`));
    return p;
  };
  const col = (title: string, list: HTMLElement[]): HTMLElement => {
    const c = ui.el("div", "open-col");
    c.append(ui.el("h3", "", title), ...list);
    return c;
  };
  return [
    ...(pic ? [pic] : []),
    who,
    col(`솜씨 별 ${got}/${stars.length}`, stars.map((s) => task(s.done, s.text, s.value, s.goal))),
    // 친구 미션 셋: 하나 깰 때마다 코인과 꾸미기
    col("친구 미션", questsOf(save, id).map((q) => task(q.done, q.text, q.value, q.n))),
  ];
}

/** 아직 안 들어 본 무기: 누가 들고 시작하는지, 아니면 카드에서 나온다고 */
function owner(ui: DexUi, weapon: string): string {
  const who = Object.keys(CHARACTERS).find((c) => CHARACTERS[c]!.startWeapon === weapon);
  return who ? `${ui.charName(who)}의 시작 무기` : "레벨업과 상점에서 나온다";
}
/** 이 방울이 처음 나오는 캠페인 스테이지 (없으면 0) */
const firstStage = (id: string): number => CAMPAIGN.findIndex((s) => stageKinds(s).includes(id)) + 1;
const metAt = (n: number): string => (n > 0 ? `${n}스테이지에서 만난다` : "아직 만난 적 없다");

/** 거의 비어 있는 탭의 한 줄: 무엇을 하면 차는지 */
function emptyHint(ui: DexUi, save: SaveData): HTMLElement[] {
  const d = knownDex(save);
  const say = (text: string): HTMLElement[] => {
    const p = ui.el("p", "notice first dex-hint");
    p.append(uiIcon("guide"), ui.el("span", "", text));
    return [p];
  };
  if (tab === "weapons" && d.used.length <= 1) return say("레벨업 카드와 상점에서 무기를 골라 들면 제 색으로 채워진다");
  if (tab === "enemies" && d.seen.length === 0) return say("그림자는 앞으로 만날 방울이다. 만나면 이름과 상대하는 법이 적힌다");
  if (tab === "achievements" && save.achieved.length === 0) return say("판을 하다 보면 저절로 달성된다. 막대가 찬 것이 가까운 업적이다");
  if (tab === "records" && save.runs <= 1) return say("판을 할 때마다 쌓인다. 어두운 칸은 아직 0이다");
  return [];
}

/** 작은 칸 여럿과 고른 하나만 펼친 칸 (캐릭터 탭과 같은 문법). 방향키·패드로는 옮겨 가는 대로 펼쳐진다 */
const chosen: Record<string, string> = {};
function tilesAndOpen(ui: DexUi, group: Tab, ids: string[], tile: (id: string) => HTMLElement[], cls: (id: string) => string, detail: (id: string) => HTMLElement[]): HTMLElement[] {
  const box = ui.el("div", "dex-open one");
  const tiles = new Map<string, HTMLElement>();
  const open = (id: string): void => {
    chosen[group] = id;
    for (const [k, t] of tiles) {
      t.classList.toggle("on", k === id);
      t.setAttribute("aria-pressed", String(k === id));
    }
    box.replaceChildren(...detail(id));
  };
  for (const id of ids) {
    const t = ui.button("", () => open(id), `dex-tile ${cls(id)}`.trim());
    t.dataset.item = id;
    t.append(...tile(id));
    t.addEventListener("focus", () => open(id));
    tiles.set(id, tagFresh(ui, group, id, t));
  }
  open(ids.includes(chosen[group] ?? "") ? chosen[group]! : ids[0]!);
  return [ui.row([...tiles.values()], `dex-tiles of-${group}`), box];
}

function weaponTiles(ui: DexUi, save: SaveData): HTMLElement[] {
  const d = knownDex(save);
  // 들어 본 무기가 먼저: 처음에는 물음표만 앞줄을 채웠다
  const ids = obtainableWeapons().sort((a, b) => Number(d.used.includes(b)) - Number(d.used.includes(a)));
  const pic = (id: string): HTMLElement[] => {
    const ic = icon(id, save.feats.evolved.includes(id));
    if (ic && !d.used.includes(id)) ic.classList.add("unseen");
    return ic ? [ic] : [];
  };
  /** 스타일 둘과 진화 [해 봤나, 글] */
  const steps = (id: string): [boolean, string][] => {
    const def = WEAPONS[id]!;
    return [...branchesOf(id).map((b): [boolean, string] => [d.branches.includes(`${id}:${b}`), weaponLevel(def, BRANCH_LEVEL, b).note]), ...(canEvolve(id) ? [[save.feats.evolved.includes(id), def.levels.find((l) => l.lv === "evo")?.note ?? ""] as [boolean, string]] : [])];
  };
  return tilesAndOpen(ui, "weapons", ids, (id) => {
    const dots = ui.el("span", "tile-dots");
    for (const [on] of steps(id)) dots.append(ui.el("i", on ? "on" : ""));
    return [...pic(id), ui.el("strong", "", d.used.includes(id) ? WEAPONS[id]!.name : "?"), dots];
  }, (id) => (d.used.includes(id) ? "" : "locked"), (id) => {
    const used = d.used.includes(id);
    const who = ui.el("div", "open-who");
    who.append(ui.el("strong", "", used ? WEAPONS[id]!.name : "?"), ui.el("p", "open-rule", used ? (WEAPONS[id]!.levels[0]?.note ?? "") : owner(ui, id)), ...(used ? [ui.el("p", "", owner(ui, id))] : []));
    const col = ui.el("div", "open-col");
    col.append(ui.el("h3", "", "스타일 둘과 진화"), ...steps(id).map(([on, text]) => {
      const p = ui.el("p", on ? "task done" : "task");
      p.append(ui.el("span", "", used ? text : "?"));
      return p;
    }));
    return [...pic(id), who, col];
  });
}

/** 짝 효과 모음: 아직 안 들어 본 쪽은 그림자와 '?'. 이름과 효과는 늘 보인다 (이런 게 있다는 것을 알게) */
function duoCards(ui: DexUi, save: SaveData): HTMLElement[] {
  const d = knownDex(save);
  return COMBOS.map((c) => {
    const icons = ui.row(
      c.weapons.map((w) => {
        const ic = icon(w) ?? ui.el("span", "", "?");
        if (!d.used.includes(w)) ic.classList.add("unseen");
        return ic;
      }),
      "duo-icons",
    );
    const all = c.weapons.every((w) => d.used.includes(w));
    return card(ui, all ? "duo-card" : "duo-card locked", [
      icons,
      ui.el("strong", "", c.name),
      ui.el("span", "", c.weapons.map((w) => (d.used.includes(w) ? WEAPONS[w]!.name : "?")).join(" + ")),
      ui.el("span", "marks", c.desc),
    ]);
  });
}

function enemyTiles(ui: DexUi, save: SaveData): HTMLElement[] {
  const d = knownDex(save);
  const ids = [...new Set([...obtainableEnemies(), ...d.seen.filter((id) => ENEMIES[id])])];
  const pic = (id: string): HTMLElement => {
    const def = ENEMIES[id]!;
    const c = enemyPortrait(id, def.rank ?? "normal", def.trait ?? null, 144);
    c.className = "dex-foe";
    c.setAttribute("aria-hidden", "true");
    if (!d.seen.includes(id)) c.classList.add("unseen");
    return c;
  };
  return tilesAndOpen(ui, "enemies", ids, (id) => [pic(id), ui.el("strong", "", d.seen.includes(id) ? ENEMIES[id]!.name : "?")], (id) => (d.seen.includes(id) ? "" : "locked"), (id) => {
    const seen = d.seen.includes(id);
    const who = ui.el("div", "open-who");
    who.append(ui.el("strong", "", seen ? ENEMIES[id]!.name : "?"), ui.el("p", "open-rule", seen ? enemyDesc(id) : metAt(firstStage(id))));
    if (seen) who.append(ui.el("p", "marks", `쓰러뜨림 ${(d.defeated[id] ?? 0).toLocaleString("ko-KR")}`), ui.el("p", "", metAt(firstStage(id))));
    return [pic(id), who];
  });
}

/** 판에서 만나는 장치와 줍는 것: 이름, 하는 일, 처음 나오는 스테이지 (모으는 것이 아니라 알려 주기만) */
const THINGS: [Thing, string, string, number][] = [
  ["block", "블록", "공과 방울이 부딪혀 튕긴다", 1],
  ["bomb", "색 폭탄", "주우면 화면 안의 그 색 방울이 모두 터진다", 1],
  ["cherry", "체리", "주우면 체력이 찬다. 오래 두면 사라진다", 1],
  ["stream", "젤리 길", "위에 있으면 방울도 주인공도 느려진다", 2],
  ["bumper", "꽃 범퍼", "닿은 방울이 튕겨 다닌다", 3],
  ["fog", "안개", "주인공 둘레만 환하다", 4],
  ["chest", "보물 상자", "엘리트를 쓰러뜨리면 얻고, 스테이지가 끝나면 연다", 3],
  ["wind", "돌풍", "날아가는 공과 방울이 바람에 휜다", 8],
];

/** 도감 칸의 그림 (읽어 주는 기기는 이름만 읽는다) */
function pictured(c: HTMLCanvasElement, unseen = false): HTMLCanvasElement {
  c.className = unseen ? "dex-foe unseen" : "dex-foe";
  c.setAttribute("aria-hidden", "true");
  return c;
}

function thingCards(ui: DexUi, save: SaveData): HTMLElement[] {
  // 깬 다음 스테이지까지는 가 봤다
  const been = save.runs > 0 ? save.bestStage + 1 : 0;
  return THINGS.map(([id, name, does, from]) => {
    const met = been >= from;
    return card(ui, met ? "" : "locked", [pictured(thingPortrait(id, 144), !met), ui.el("strong", "", met ? name : "?"), ui.el("span", "", met ? does : metAt(from))]);
  });
}

/** 업적을 볼 차례대로 묶는다: 방금 받은 것 → 거의 다 된 것 → 나아가는 중 → 아직 → 받은 것(가까운 날부터). 전에는 정한 차례 그대로라 93% 찬 것이 아래에 묻혔다 */
function achievementGroups(ui: DexUi, save: SaveData): [string, HTMLElement[]][] {
  const got = new Set([...save.achieved, ...earned(save)]);
  // 캐릭터 합류 업적은 캐릭터를 늘어놓는 차례대로 (다른 업적의 자리는 그대로)
  const joins = ACHIEVEMENTS.filter((a) => a.id.startsWith("UNLOCK_")).sort((a, b) => ui.order.indexOf(a.id.slice(7).toLowerCase()) - ui.order.indexOf(b.id.slice(7).toLowerCase()));
  let next = 0;
  const all = ACHIEVEMENTS.map((x) => (x.id.startsWith("UNLOCK_") ? joins[next++]! : x)).map((a) => {
    const done = got.has(a.id);
    const [cur, max] = achievementProgress(save, a.id);
    const day = save.achievedOn?.[a.id] ?? "";
    return { a, done, cur, max, rate: cur / Math.max(1, max), day };
  });
  type Item = (typeof all)[number];
  const draw = ({ a, done, cur, max, rate, day }: Item): HTMLElement => {
    const join = a.id.startsWith("UNLOCK_");
    const percentOnly = join || a.id === "META_FULL";
    return tagFresh(ui, "achievements", a.id, card(ui, done ? "ach done" : rate > 0 ? "ach locked going" : "ach locked", [
      badge(ui, a.id, done),
      ui.el("strong", "", a.name),
      // 못 연 친구는 '뽀글을 연다'만으로는 무엇을 할지 모른다: 여는 조건을 적는다
      ui.el("span", "", join && !done ? ui.condition(a.id.slice(7).toLowerCase()) || a.desc : a.desc),
      ui.el("span", done ? "marks got" : "marks", done ? "달성" : max <= 1 ? "아직" : percentOnly ? `${cur}%` : `${cur.toLocaleString("ko-KR")} / ${max.toLocaleString("ko-KR")}`),
      done ? (day ? ui.el("span", "got-day", day.replaceAll("-", ".")) : null) : meter(ui, cur, max),
    ]));
  };
  const fresh = all.filter((x) => isFresh("achievements", x.a.id));
  const rest = all.filter((x) => !fresh.includes(x));
  const going = rest.filter((x) => !x.done && x.rate > 0).sort((x, y) => y.rate - x.rate);
  const near = going.filter((x) => x.rate >= NEAR).slice(0, 5);
  const done = rest.filter((x) => x.done).sort((x, y) => (x.day < y.day ? 1 : x.day > y.day ? -1 : 0));
  const groups: [string, Item[]][] = [
    ["새로 받은 업적", fresh],
    ["조금만 더", near],
    ["나아가는 중", going.filter((x) => !near.includes(x))],
    ["아직", rest.filter((x) => !x.done && x.rate === 0)],
    [`받은 업적 ${done.length}`, done],
  ];
  return groups.filter(([, list]) => list.length > 0).map(([title, list]) => [title, list.map(draw)]);
}
/** '조금만 더'에 드는 나아간 정도 */
const NEAR = 0.7;

function playTime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}시간 ${m}분` : `${m}분`;
}

/** 작은 얼굴 (입은 옷 색까지) */
function friendFace(ui: DexUi, id: string): HTMLElement | null {
  const face = portrait(id);
  if (!face) return null;
  const img = document.createElement("img");
  img.src = face.src;
  img.alt = "";
  img.className = "rec-face";
  const filter = ui.faceFilter(id);
  if (filter) img.style.filter = filter;
  return img;
}

/** 친구별 최고 기록: 해 본 친구만, 멀리 간 차례로 한 줄씩. 스무 명이면 두 단 */
function friendRecords(ui: DexUi, save: SaveData): HTMLElement[] {
  const list = ui.order
    .filter((id) => CHARACTERS[id] && (save.characters[id]?.runs ?? 0) > 0)
    .map((id) => ({ id, r: save.characters[id]! }))
    .sort((a, b) => (b.r.endlessBest ?? 0) - (a.r.endlessBest ?? 0) || b.r.wins - a.r.wins || b.r.bestStage - a.r.bestStage || b.r.runs - a.r.runs);
  if (list.length === 0) return [];
  const cell = (ic: UiIcon, label: string, v: number): HTMLElement => {
    const c = ui.el("span", v > 0 ? "rec-n" : "rec-n zero", num(v));
    c.prepend(uiIcon(ic));
    c.title = label;
    return c;
  };
  const lines = list.map(({ id, r }) => {
    const line = ui.el("div", "rec-line");
    const face = friendFace(ui, id);
    if (face) line.append(face);
    line.append(ui.el("strong", "", ui.charName(id)), cell("flag", "판 수", r.runs), cell("level", "최고 스테이지", r.bestStage), cell("trophy", "완주", r.wins), cell("moon", "끝없는 밤 최고", r.endlessBest ?? 0));
    return line;
  });
  const key = ui.el("p", "small rec-key");
  for (const [ic, label] of [["flag", "판 수"], ["level", "최고 스테이지"], ["trophy", "완주"], ["moon", "끝없는 밤 최고"]] as [UiIcon, string][]) {
    const k = ui.el("span", "", label);
    k.prepend(uiIcon(ic));
    key.append(k);
  }
  return [ui.el("h3", "dex-sub", "친구별 최고 기록 · 멀리 간 친구부터"), key, ui.row(lines, "rec-table")];
}

/** 기록 칸들과, 따로 묶는 끝없는 밤 순위 */
function recordCards(ui: DexUi, save: SaveData): [HTMLElement[], HTMLElement[]] {
  const d = knownDex(save);
  const n = (v: number): string => v.toLocaleString("ko-KR");
  // 주간 도장은 세 가지를 저마다의 그림과 개수로
  const stamps = ui.el("strong", "stamp-count");
  (["bronze", "silver", "gold"] as const).forEach((k, i) => stamps.append(uiIcon(k), String(save.weekly.stamps[i] ?? 0)));
  const rows: [UiIcon, string, string | HTMLElement][] = [
    ["flag", "판 수", n(save.runs)],
    ["trophy", "완주", n(save.wins)],
    ["level", "최고 스테이지", n(save.bestStage)],
    ["skull", "하드 완주 횟수", n(save.hardWins)],
    ["moon", "끝없는 밤 최고", n(save.endlessBest)],
    ["cal", "오늘의 도전 한 날", n(save.daily.days)],
    ["c_ring", "지나간 소동", `${d.commotions?.length ?? 0} / ${COMMOTION_IDS.length}`],
    ["weekly", "주간 도장 (동·은·금)", stamps],
    ["deco", "꾸미기 장식", `${save.decor.owned.length} / ${DECOR.length}`],
    ["clock", "플레이 시간", playTime(d.playSeconds)],
    ["bubble", "터뜨린 방울", n(save.totals.poppedEnemies)],
    ["burst", "한 판 최다 팡", n(save.bests.poppedEnemies)],
    ["chain", "가장 긴 연쇄", n(save.bests.maxChain)],
    ["bank", "쿠션 팡", n(save.totals.cushionPops)],
    ["bank", "3쿠션 이상", n(save.totals.threeCushions)],
    ["skull", "쓰러뜨린 엘리트", n(save.feats.elites)],
    ["level", "한 판 최고 레벨", n(save.feats.level)],
  ];
  const stats = rows.map(([i, k, v]) => card(ui, v === "0" || v === "0분" ? "stat zero" : "stat", [uiIcon(i), ui.el("span", "", k), typeof v === "string" ? ui.el("strong", "", v) : v]));
  // 소동 칸에는 여섯 그림을 함께: 지나온 것은 제 색, 아직인 것은 어둡게
  const six = ui.el("div", "six");
  for (const id of COMMOTION_IDS) {
    const ic = uiIcon(COMMOTION_ICON[id]);
    const seen = d.commotions?.includes(id) ?? false;
    if (!seen) ic.classList.add("unseen");
    ic.setAttribute("title", seen ? COMMOTION_TEXT[id][0] : "???");
    six.append(ic);
  }
  stats[rows.findIndex((r) => r[0] === "c_ring")]!.append(six);
  // 끝없는 밤: 캐릭터마다 가장 멀리 간 기록과 그때 든 무기 (멀리 간 차례)
  const nights = nightRanks(save)
    .filter((x) => CHARACTERS[x.id])
    .map(({ id, best }, rank) => {
      const r = save.characters[id]!;
      const build = ui.el("div", "night-build");
      for (const entry of r.endlessBuild ?? []) {
        const [w, lv] = entry.split(":");
        const ic = WEAPONS[w!] ? icon(w!, lv === "evo") : null;
        if (ic) {
          ic.setAttribute("title", WEAPONS[w!]!.name);
          build.append(ic);
        }
      }
      return card(ui, "stat night", [friendFace(ui, id) ?? uiIcon("moon"), ui.el("span", "", `${rank + 1}위 ${ui.charName(id)}`), ui.el("strong", "", `${best}스테이지`), ui.el("em", "night-title", nightStory(best)), build]);
    });
  return [stats, nights];
}

const BUILD: Record<Tab, (ui: DexUi, save: SaveData) => HTMLElement[]> = {
  characters: () => [],
  weapons: () => [],
  enemies: () => [],
  achievements: () => [],
  records: (ui, save) => recordCards(ui, save)[0],
};

export function renderDex(ui: DexUi, save: SaveData): void {
  const t = collection(save);
  const tabs = ui.row(
    TABS.map(([id, label]) => {
      const c = id === "records" ? null : t[id];
      const b = ui.button("", () => {
        tab = id;
        renderDex(ui, save);
        window.scrollTo(0, 0);
      }, id === tab ? "ctab on" : "ctab");
      b.append(uiIcon(TAB_ICON[id]), ui.el("strong", "", label));
      if (c) b.append(ui.el("span", "", `${c.have}/${c.total}`), meter(ui, c.have, c.total));
      const n = freshCount(id);
      if (n > 0) b.append(ui.el("b", "new-count", `+${n}`));
      b.setAttribute("aria-pressed", String(id === tab));
      b.dataset.dexTab = id;
      return b;
    }),
    "dex-tabs",
  );
  const head = ui.el("div", "dex-head");
  const whole = ui.row([ui.el("h2", "", `도감 · 수집률 ${percent(save)}%`), meter(ui, percent(save), 100)], "dex-title");
  head.append(whole, tabs, ui.el("p", "small by-pad dex-pad", "LB · RB로 탭을 넘기고, 오른쪽 스틱으로 아래를 본다"), ui.row([ui.el("p", "small dex-count", `${COUNTS[tab]}${tab === "records" ? "" : " · 수집률은 앞의 네 탭과 꾸미기 장식, 주간 도장 세 가지를 합친 비율"}`), ...sortButton(ui, save)], "dex-count-row"));
  // 판 중반의 손님 (combat/visits.ts): 모으는 것이 아니라 알려 주기만
  const guests = tab === "enemies" ? [ui.el("h3", "dex-sub", "판 중반의 손님 · 4·6~9스테이지에 한 번씩 들른다"), ui.row([
    card(ui, "", [pictured(friendPortrait("pale", 144)), ui.el("strong", "", "도우러 오는 친구"), ui.el("span", "", "다른 친구가 10초쯤 곁에서 색 공을 던져 준다. 아직 안 연 친구라면 합류 조건을 알려 준다")]),
    card(ui, "", [pictured(enemyPortrait("jelly", "normal", "gift", 144)), ui.el("strong", "", "선물 방울"), ui.el("span", "", "리본을 단 방울이 도망 다닌다. 터뜨리면 골드, 체리, 색 폭탄 가운데 하나가 나온다")]),
  ], "dex-grid dex-duos"), ui.el("h3", "dex-sub", "판에서 만나는 것"), ui.row(thingCards(ui, save), "dex-grid dex-duos dex-things")] : [];
  const duos = tab === "weapons" ? [ui.el("h3", "dex-sub", "짝 효과 · 두 무기를 함께 들면 작은 덤이 붙는다"), ui.row(duoCards(ui, save), "dex-grid dex-duos")] : [];
  const nights = tab === "records" ? recordCards(ui, save)[1] : [];
  const extra = tab === "records" ? [...friendRecords(ui, save), ...(nights.length > 0 ? [ui.el("h3", "dex-sub", "끝없는 밤 순위 · 가장 멀리 간 친구부터"), ui.row(nights, "dex-grid dex-records")] : [])] : [...duos, ...guests];
  const body = tab === "characters" ? characterCards(ui, save) : tab === "weapons" ? weaponTiles(ui, save) : tab === "enemies" ? enemyTiles(ui, save) : tab === "achievements" ? achievementGroups(ui, save).flatMap(([title, list]) => [ui.el("h3", "dex-sub", title), ui.row(list, "dex-grid dex-achievements")]) : [ui.row(BUILD[tab](ui, save), `dex-grid dex-${tab}`)];
  ui.show([head, ...emptyHint(ui, save), ...body, ...extra, ui.row([ui.button("뒤로", ui.back, "btn ghost", "back")], "row meta-foot")], "panel dex");
  // 고른 탭에 초점 (LB·RB로 바꿔도 패드 A가 보이는 탭을 누른다)
  document.querySelector<HTMLElement>(".dex-tabs .on")?.focus({ preventScroll: true });
}

/** 패드 LB·RB: 옆 탭으로 */
export function stepDexTab(ui: DexUi, save: SaveData, dir: number): void {
  const i = TABS.findIndex(([id]) => id === tab);
  tab = TABS[(i + dir + TABS.length) % TABS.length]![0];
  renderDex(ui, save);
  window.scrollTo(0, 0);
}
