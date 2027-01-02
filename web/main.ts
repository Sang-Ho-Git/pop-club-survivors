import "./old-keys.ts"; // 다른 모듈보다 먼저: 옛 이름의 저장소 열쇠를 옮긴다
import { rebuildGrid, step } from "../src/core/game.ts";
import { spawnEnemy } from "../src/combat/spawner.ts";
import { launch } from "../src/world/physics.ts";
import { RULES } from "../src/core/rules.ts";
import type { Card, CharacterStats, Enemy, Game, Input, MatchColor, PrismId } from "../src/core/types.ts";
import { NO_INPUT } from "../src/core/types.ts";
import { CAMPAIGN, CHARACTERS, ENEMIES, META, PASSIVES, SHOP, stage, WEAPONS } from "../src/data/index.ts";
import type { MetaNode } from "../src/data/index.ts";
import { botCardScore, botChooseBranch, botChooseCard, needsBranch, canReroll, rerollChoice, resolveChoice, validateFrontChoice, xpTotalFor } from "../src/progression/levelup.ts";
import { botInput } from "../src/sim/bot.ts";
import { applyMeta, costFor, isUnlocked, nodesFor, runCoins, effectiveLevel, suggestNode } from "../src/progression/meta.ts";
import type { MetaSpecials } from "../src/progression/meta.ts";
import { addPassive, recomputeStats } from "../src/progression/passives.ts";
import * as TS from "../src/progression/testsave.ts";
import { adapt, FX_LABEL, FX_MODES, lowEffects, measurable, newQuality, frameDt, newRefresh, observeGap, refreshMs } from "./quality.ts";
import type { FxMode } from "./quality.ts";
import { runOutcome } from "../src/progression/outcome.ts";
import { ENDLESS, endlessCoins, endlessStage, isEndlessUnlocked, bestGap, MILESTONES, newMilestone, nightRanks, nightStory, nextNight } from "../src/progression/endless.ts";
import { surgeMax } from "../src/progression/levelup.ts";
import { buyDecor, DECOR, DECOR_UNLOCK, decorOpen, shownDecor, toggleDecor, upgradeCount } from "../src/progression/decor.ts";
import { drawDecor } from "./decor.ts";
import { addStage, contributions, emptyStory, LOW_HP, rookieTip, storyLines } from "../src/progression/story.ts";
import type { RunStory } from "../src/progression/story.ts";
import { BOONS, DAILY_BONUS, dailyChallenge, dailyKey, dailyMeta, isDailyUnlocked, recordDaily } from "../src/progression/daily.ts";
import type { DailyChallenge, DailyRecord } from "../src/progression/daily.ts";
import { ECLIPSE_AT } from "../src/combat/bosses.ts";
import { prismBlock } from "../src/combat/prism.ts";
import { killSpecial } from "../src/combat/pops.ts";
import { COMMOTION_IDS } from "../src/combat/commotion.ts";
import type { CommotionId } from "../src/combat/commotion.ts";
import { COMMOTION_ICON, COMMOTION_TEXT, commotionPic, commotionStage, commotionTint, drawCommotionEdge } from "./commotion.ts";
import { liveGame, readLive, readResume, RESUME_VERSION, resumeGame, resumeMeta, stageGame, takeLive, tallyResult } from "../src/sim/resume.ts";
import type { PendingChests, Live as LiveSave, LiveRun, Resume, ResumeRun, RunTally } from "../src/sim/resume.ts";
import type { MetaProfile } from "../src/progression/meta.ts";
import { AIM_MODES, assistAim } from "../src/sim/aim.ts";
import type { AimMode } from "../src/sim/aim.ts";
import { padNext } from "./padnav.ts";
import type { PadDir } from "./padnav.ts";
import { prepAfter, prepOpen } from "../src/progression/lastprep.ts";
import type { PrepId } from "../src/progression/lastprep.ts";
import { crowdCard, forkAfter, forkOpen, pactWeapon, takeFork } from "../src/progression/fork.ts";
import type { ForkId, ForkState } from "../src/progression/fork.ts";
import { isWeeklyUnlocked, WEEKLY_WINS, recordWeekly, STAMPS, stampsOf, weekKey, weeklyChallenge } from "../src/progression/weekly.ts";
import { activeCombos, combosWith } from "../src/progression/combos.ts";
import { interruptedToast, restartNotices, tutorialMayShow } from "./notices.ts";
import type { Notice, RunNews } from "./notices.ts";
import { achievementName, grant, THRESHOLD } from "../src/progression/achievements.ts";
import type { Live } from "../src/progression/achievements.ts";
import { stepMark } from "./steps.ts";
import { drawSparkle, sparkleBurst, sparkleCount, sparkleMark, SPARKLE_PLAIN } from "./sparkle-fx.ts";
import { buySparkle, SPARKLES, sparkleOf, toggleSparkle } from "../src/progression/sparkle.ts";
import { FIRST_STEPS, stepsLeft } from "../src/progression/first-steps.ts";
import { applyQuests, perksOf, QUESTS, questsOf, startWeaponUse } from "../src/progression/quests.ts";
import { guidesSeen, markGuide, wantsGuide, wantsFirst, type FirstKey } from "../src/progression/guide.ts";
import type { RunResult } from "../src/progression/save.ts";
import { acknowledgeRefund, browserStore, newSave, firstRunGift, earlyBonus, cheerCoins, prankReward, loadSave, parseSave, pickSaveText, profileOf, recordRun, SAVE_VERSION, serializeSave, spendOnMeta, treeProgress, writeSave } from "../src/progression/save.ts";
import type { SaveData } from "../src/progression/save.ts";
import { FULL_STARS, SHINE_STARS, starCount, starsOf } from "../src/progression/mastery.ts";
import { nextGoal } from "../src/progression/goal.ts";
import { nextTargets, type Target } from "../src/progression/targets.ts";
import { conditionProgress, emptyExtras, isCharacterUnlocked, isHardUnlocked, isWeaponUnlocked, lockedWeapons, newlyUnlocked, newlyUnlockedExtras, nextUnlock, stageExtras, statValue, conditionLabel, UNLOCKS } from "../src/progression/unlocks.ts";
import { dexHasNews, emptyDex, knownDex, markDexViewed, mergeDex, percent } from "../src/progression/dex.ts";
import type { Dex } from "../src/progression/dex.ts";
import { renderDex, showFreshTab, stepDexTab } from "./dex.ts";
import { markDexSeen, openDexSeen, startDexSeen, DEX_SEEN_KEY } from "./dex-new.ts";
import type { DexUi } from "./dex.ts";
import { hardCoins } from "../src/progression/hard.ts";
import type { UnlockCondition } from "../src/progression/unlocks.ts";
import { grantEvolutionChest, openChest, openHeldChest } from "../src/progression/chest.ts";
import { buy, openShop, refreshShop, reroll } from "../src/progression/shop.ts";
import type { ShopItem, ShopState } from "../src/progression/shop.ts";
import { carryOf, startStage } from "../src/sim/campaign.ts";
import type { Carry } from "../src/sim/campaign.ts";
import { makeWeapon, weaponLevel, MAX_LEVEL, BRANCH_LEVEL } from "../src/weapons/weapons.ts";
import { isPranksUnlocked, PRANK_IDS, PRANK_REWARDS, PRANK_TEXT, prankCoinMul, validPranks } from "../src/progression/pranks.ts";
import type { PrankId } from "../src/progression/pranks.ts";
import { currentLang, koText, setLang } from "./i18n.ts";
import { defaultLang, LANG_LABEL, LANGS, translate } from "../src/i18n/translate.ts";
import type { CharacterDef, StageDef } from "../src/core/types.ts";
import { ART, icon, portrait, skinFilter } from "./art.ts";
import { fitResult } from "./result-fit.ts";
import { installUiIcons, uiIcon, type UiIcon } from "./ui-icons.ts";
import { watchErrors, type ErrorEntry } from "./errorlog.ts";
import { autoUiScale, chosenUiScale } from "./uiscale.ts";
import { keepTap } from "./tapbuffer.ts";
import { INTRO_TINT, setBossIntro } from "./boss-intro.ts";
import { drawMenuShow, showCheer } from "./menu-show.ts";
import { drawEnding, drawFallen, drawVictory } from "./ending.ts";
import type { Ending, EndingKind } from "./ending.ts";
import { drawStageWipe, WIPE_TIME } from "./stage-wipe.ts";
import notices from "../assets/THIRD-PARTY-NOTICES.txt";
import { computeView, drawBubble, drawCulprit, drawDowned, hideEnemy, enemyPortrait, setHeroDrop, drawEdgeLight, drawMenuBackdrop, drawMenuHeroes, drawWorld, setHeroHit, noteResize, drawTail, menuSpots, stampBurst, prepareFloor, setTextZones, setTextFloor, PALETTE, textLoad, friendPortrait, setColorAssist, setHeroPerks, setHeroSkin, setHeroStars, setLowEffects, DRUM_BEAT_HZ } from "./render.ts";
import type { Aim, Fx, View } from "./render.ts";
import { readyClusters } from "../src/combat/ball.ts";
import { getVolume, isMuted, setMusicMood, setMusicScene, setMusicStage, setMuted, setVolume, sfx, setAsleep, hushJingles, soundCount, soundTally, unlock } from "./audio.ts";
import { bossSong, nightPlace } from "./music.ts";
import { fireflyBurst } from "./fireflies.ts";

/**
 * 시험 진입로 빌드: 봇 런에서 스테이지 N 시작 때 실제로 넘어온 상태 (tools/dev-builds.ts로 만든다).
 * 플레이어에게는 필요 없어 게임 파일에 넣지 않고, 시험 진입할 때만 옆 파일(dev-builds.js)에서 읽는다.
 */
let DEV_BUILDS: Record<string, Record<string, Carry>> | null = null;
function withDevBuilds(then: () => void): void {
  if (DEV_BUILDS) return then();
  const done = (): void => {
    DEV_BUILDS = (globalThis as { __popDevBuilds?: Record<string, Record<string, Carry>> }).__popDevBuilds ?? {};
    if (Object.keys(DEV_BUILDS).length === 0) console.warn("dev-builds.js가 없다: 시험 판은 1스테이지에서 시작한다");
    then();
  };
  const script = document.createElement("script");
  script.src = "dev-builds.js";
  script.onload = done;
  script.onerror = done;
  document.head.append(script);
}

/* ───────────────────────── 기본 ───────────────────────── */

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} 없음`);
  return el as T;
};
const canvas = $<HTMLCanvasElement>("game");
// 불투명 캔버스: 모든 픽셀을 매 프레임 칠하므로 투명도가 필요 없다 (합성할 때 섞기를 건너뛴다)
const ctx = canvas.getContext("2d", { alpha: false })!;
const overlay = $<HTMLDivElement>("overlay");
const hud = $<HTMLDivElement>("hud");
/** 데스크톱판(Electron)이 내주는 기능: 세이브 파일(스팀 클라우드용), 스팀 업적, 종료. 웹에서는 없다 */
const desktop = (window as unknown as {
  popDesktop?: {
    initialSave: string | null;
    backupSave?: string | null;
    onSaveResult?(cb: (ok: boolean) => void): void;
    wipeSave?(text: string): boolean;
    saveWritten(text: string): void;
    steam?: boolean;
    achieve(id: string): void;
    quit(): void;
    logError?(entry: ErrorEntry): void;
    openFolder?(which: "logs" | "save"): void;
    backupBroken(text: string): void;
    toggleFullscreen(): void;
    isFullscreen(): boolean;
    onFocus(cb: (on: boolean) => void): void;
    onMinimize(cb: (on: boolean) => void): void;
    onFullscreen(cb: (on: boolean) => void): void;
  };
}).popDesktop;
// 데스크톱판: 화면에서 난 오류를 어느 화면·스테이지·캐릭터였는지와 함께 기록 파일에
watchErrors(desktop?.logError?.bind(desktop), () => ({ screen, size: `${innerWidth}x${innerHeight}@${window.devicePixelRatio || 1}`, stage: run ? run.stageIndex + 1 : undefined, character: run?.character }));
const SAVE_KEY = "pop-club-survivors-save-v1";
/** 읽지 못한 세이브 원문을 남겨 두는 곳 (새 세이브가 덮어쓰기 전에) */
const UNSYNCED_KEY = `${SAVE_KEY}-unsynced`;
const BROKEN_KEY = `${SAVE_KEY}-broken`;
/** 이번에 켤 때 깨진 세이브가 있었다 (제목 화면에서 한 번 알린다) */
let saveBroken = false;
/** 깨진 세이브 대신 한 번 전에 저장한 것으로 되돌렸다 */
let saveRecovered = false;
/** 읽지 못한 것이 더 새 버전의 저장이다 */
let saveNewer = false;

/** 체력 '현재/최대' 글. 최대가 소수일 때 현재만 올림해서 '30970/30969'처럼 넘어 보이지 않게 한다 */
function hpNumbers(hp: number, max: number): string {
  const top = Math.round(max);
  return `${Math.min(top, Math.ceil(Math.max(0, hp)))}/${top}`;
}

function keepBroken(text: string): void {
  saveBroken = true;
  try {
    saveNewer = Number((JSON.parse(text) as { version?: unknown }).version) > SAVE_VERSION;
  } catch {
    // JSON이 아니면 그냥 깨진 것
  }
  try {
    localStorage.setItem(BROKEN_KEY, text);
  } catch {
    // 남길 수 없어도 게임은 된다
  }
}
// 데스크톱판은 세이브 파일이 기준이다 (저장할 때마다 파일에도 쓰므로 같고, 클라우드로 받은 새 파일이 있으면 그것을 쓴다)
try {
  if (desktop) {
    const picked = pickSaveText(desktop.initialSave, localStorage.getItem(SAVE_KEY), desktop.backupSave ?? null, localStorage.getItem(UNSYNCED_KEY) === "1");
    saveRecovered = picked.recovered === true;
    if (picked.rejected !== null) {
      keepBroken(picked.rejected);
      desktop.backupBroken(picked.rejected);
    }
    if (picked.text !== null) localStorage.setItem(SAVE_KEY, picked.text);
    // 파일이 없고 브라우저 저장만 있으면 지금 파일을 만든다 (다음 판이 끝날 때까지 클라우드에 안 올라가지 않게)
    if ((desktop.initialSave === null || picked.local) && picked.text !== null && parseSave(picked.text).ok) desktop.saveWritten(picked.text);
  }
} catch {
  // 저장소를 못 써도 게임은 된다
}
/** 저장하지 못하면 화면 아래에 띄워 두고, 다시 저장되면 거둔다 */
let saveWarning: HTMLElement | null = null;
function saveResult(ok: boolean): void {
  // 데스크톱: 파일에 못 썼다는 것을 남겨, 다음에 켤 때 옛 파일이 새 진행을 덮지 않게 한다 (pickSaveText)
  if (desktop) {
    try {
      if (ok) localStorage.removeItem(UNSYNCED_KEY);
      else localStorage.setItem(UNSYNCED_KEY, "1");
    } catch {
      // 저장소도 못 쓰면 알림만
    }
  }
  if (ok) {
    saveWarning?.remove();
    saveWarning = null;
  } else if (!saveWarning) {
    saveWarning = document.createElement("p");
    saveWarning.className = "notice save-failed";
    saveWarning.textContent = "저장하지 못했다. 디스크나 저장 공간을 비우자.";
    document.body.append(saveWarning);
  }
}
const store = ((): ReturnType<typeof browserStore> => {
  const base = browserStore(SAVE_KEY);
  if (!desktop) return { ...base, write: (text: string) => {
    const ok = base.write(text);
    saveResult(ok);
    return ok;
  } };
  desktop.onSaveResult?.(saveResult);
  // 데스크톱판은 파일이 기준이라 파일 쓰기의 결과를 알린다
  return { ...base, write: (text: string) => {
    const ok = base.write(text);
    desktop.saveWritten(text);
    return ok;
  } };
})();
let save: SaveData = loadSave(store, keepBroken, () => (saveRecovered = true));
/*
 * 웹판을 두 창에 열면 저장소는 하나인데 세이브는 창마다 따로 들고 있다: 옛 창이 무엇이든 적으면 새 창의 진행이 지워졌다.
 * 다른 창이 저장하면 그것을 받아, 이 창의 다음 변화는 그 위에 얹는다 (데스크톱은 창이 하나뿐이다)
 */
addEventListener("storage", (e) => {
  if (e.key !== SAVE_KEY || e.newValue === null) return;
  const r = parseSave(e.newValue);
  if (!r.ok) return;
  save = r.save;
  if (screen === "title" && !overlay.hidden) renderTitle();
});
startDexSeen(save);
// 언어: 고른 적이 없으면 기기 언어로 (한국어 기기만 한국어)
setLang(save.lang ?? defaultLang(navigator.language));

/** 색 공 던지기 규칙만 남겼다 (12/4: 옛 규칙 "무기로만 날리기"와 켜고 끄는 버튼을 뺐다). 엔진의 ballMode 옵션은 테스트·시뮬용으로 남아 있다 */
const ballMode = true;

/** 하드 모드 (12/4): 완주 1번에 열린다. 켜고 끈 것을 브라우저에 기억한다. 처음에는 꺼져 있다. */
const HARD_KEY = "pop-club-survivors-hard";
let hardMode = (() => {
  try {
    return localStorage.getItem(HARD_KEY) === "on";
  } catch {
    return false;
  }
})();
function setHardMode(on: boolean): void {
  hardMode = on;
  try {
    localStorage.setItem(HARD_KEY, on ? "on" : "off");
  } catch {
    // 기억하지 못해도 이번 판에는 적용된다
  }
}

/** 화면에 늘어놓는 차례: 해금이 쉬운 순서 (data/unlocks.json의 order, 잰 값은 measured) */
const CHAR_ORDER = UNLOCKS.order;
const CHAR_NAME: Record<string, string> = { fizzy: "뽀글", cue: "통통", olly: "몽글", pale: "알록", frost: "꽁꽁", boomer: "펑펑", breeze: "살랑", spark: "파직", sprout: "새록", yoyo: "빙글", twinkle: "총총", prank: "까불", gulp: "후룩", echo: "야호", stack: "차곡", thump: "두근", string: "주렁", wave: "넘실", clap: "신나", sand: "느긋" };
/** 캐릭터 소개. 숫자는 쓰지 않는다 (능력치 줄이 data/characters.json에서 만든다: 예전에 소개의 체력·쿨다운이 데이터와 어긋났다) */
const CHAR_BLURB: Record<string, string> = {
  olly: "모으기 달인. 느리지만 단단하다. 짝꿍 방울이 같은 색을 한 무리로 모아 주어, 한 방에 크게 터뜨린다. 처음이라면 몽글.",
  fizzy: "튼튼한 방패지기. 범퍼 방패를 앞세워 방울을 막고 밀어낸다. 공은 방패에서 쿠션이 된다.",
  cue: "당구 고수. 조준선이 늘 보이고 쿠션에서 속도를 덜 잃는다. 브레이크 샷이 쿠션 길을 계산해 보조 공을 쏜다.",
  pale: "물감 장인. 색 웅덩이로 주변을 한 색으로 물들여 큰 무리를 만든다.",
  frost: "얼음 술사. 방울을 얼려 멈춰 세우고, 언 방울은 팡에 맞으면 더 멀리 날아 연쇄를 잇는다.",
  boomer: "폭죽쟁이. 방울을 멀리 날린다. 폭죽 통을 두고 빠지면 방울이 벽과 무리로 날아간다.",
  breeze: "바람 춤꾼. 가장 빠르고 멀리서도 줍는다. 부채 바람으로 방울을 한쪽으로 몰아 줄을 세운다.",
  spark: "번개 수리공. 떨어져 있는 방울도 줄로 잇는다. 이은 것 하나만 터뜨리면 줄을 타고 모두 터진다.",
  sprout: "꽃밭 정원사. 새순을 심어 자리를 지킨다. 덩굴이 방울을 붙잡고, 꽃밭 안에서는 체력이 찬다.",
  yoyo: "요요 달인. 조준을 따라 요요를 끌고 다닌다. 알로 치고 곧게 당긴 줄로 방울을 쓸어 낸다.",
  twinkle: "별지기. 별을 떨어뜨려 방울을 무지개로 만든다. 무지개는 어느 색 공에도 터진다.",
  prank: "장난꾸러기. 방울의 자리를 몰래 바꿔 같은 색 셋을 만들어 낸다. 던지기만 하면 팡!",
  gulp: "간식쟁이. 가까운 방울을 삼켜 멀리 있는 같은 색 무리에 쏟아 낸다. 다섯이 모이면 팡.",
  echo: "메아리꾼. 던진 색 공을 메아리가 때때로 한 번 더 던진다. 잘 겨눌수록 두 배로 터진다.",
  string: "뜨개질쟁이. 같은 색 방울을 실에 묶어 끌고 다니다가 앞에 내려놓는다. 뭉친 무리를 묶으면 톡 터진다.",
  wave: "물놀이 대장. 터진 자리에 잔물결을 남긴다. 물결 안에서 터지면 더 크게 번진다.",
  clap: "흥이 많은 응원꾼. 박수를 치면 방울이 같은 색 쪽으로 한 걸음 다가가 모인다.",
  sand: "느긋한 낮잠꾼. 모래 자리에서는 시간이 느리게 가서, 뒤따라온 방울이 겹쳐 모인다.",
  thump: "겁 없는 아이. 방울 갑옷이 접촉 피해를 대신 맞는다. 안 맞고 버틸수록 두근이 커져서 곁에 붙은 같은 색을 터뜨린다.",
  stack: "알뜰한 저축가. 터뜨린 방울을 저금통에 모았다가, 다 차면 닿아 있는 무리를 한꺼번에 터뜨린다.",
};
/** 선택 카드의 한 줄: 그 캐릭터가 실제로 하는 일 */
const CHAR_LINE: Record<string, string> = {
  olly: "같은 색을 한 무리로 모은다",
  fizzy: "방패로 막고 밀어낸다",
  cue: "쿠션 길로 보조 공을 쏜다",
  pale: "웅덩이로 한 색을 만든다",
  frost: "얼려 멈추고 멀리 날린다",
  boomer: "폭죽 통으로 크게 날린다",
  breeze: "바람으로 방울을 쓸어 모은다",
  spark: "줄로 이어 함께 터뜨린다",
  sprout: "꽃밭에 붙잡고 회복한다",
  yoyo: "요요와 줄로 쓸어 낸다",
  twinkle: "별로 무지개 방울을 만든다",
  prank: "자리를 바꿔 셋을 만든다",
  gulp: "삼켜서 쏟아 터뜨린다",
  echo: "던진 공이 때때로 한 번 더 나간다",
  stack: "모았다가 한꺼번에 터뜨린다",
  thump: "갑옷이 대신 맞고 두근으로 터뜨린다",
  string: "묶어서 터뜨리고 모아 놓는다",
  wave: "터진 자리에 물결이 남는다",
  clap: "박수로 한 걸음씩 모은다",
  sand: "느리게 만들어 겹쳐 모은다",
};
/** 캐릭터를 처음 하는 판에 한 번 알려 주는 쓰는 법 */
const CHAR_GUIDE: Record<string, string> = {
  olly: "몽글: 짝꿍 방울이 같은 색을 모아 준다. 모인 무리에 공을 던지자",
  fizzy: "뽀글: 범퍼 방패는 걷는 쪽 앞에 선다. 방울을 막아 주고, 공은 방패에서 튕긴다",
  cue: "통통: 벽이나 블록에 한 번 튕겨 맞히면 더 세다. 조준선이 길을 보여 준다",
  pale: "알록: 색 웅덩이가 방울을 한 색으로 물들인다. 그 색 공을 던지자",
  frost: "꽁꽁: 언 방울은 터지는 충격을 받으면 더 멀리 난다. 언 방울 옆을 터뜨리자",
  boomer: "펑펑: 폭죽 통은 발밑에 놓인다. 놓고 빠지면 방울이 날아가 부딪힌다",
  breeze: "살랑: 부채 바람이 겨눈 쪽 방울을 가운데 줄로 모은다. 그 줄에 같은 색 공을 던지자",
  spark: "파직: 줄로 이어진 방울은 하나만 터뜨려도 다 따라 터진다",
  sprout: "새록: 꽃밭 안에 서면 체력이 차고, 들어온 방울은 붙잡힌다",
  yoyo: "빙글: 요요는 조준을 따라 움직인다. 줄을 휘둘러 방울을 쓸어 내자",
  twinkle: "총총: 별 맞은 무지개 방울은 어느 색 공에도 터진다. 무지개를 노리자",
  prank: "까불: 방울 자리가 바뀌어 같은 색 셋이 생긴다. 그곳에 같은 색 공을 던지자",
  gulp: "후룩: 가까운 방울을 삼켜 무리에 쏟아 낸다. 같은 색 다섯이 모이면 터진다. 모자라면 그 색 공을 던지자",
  echo: "야호: 색 공을 던지면 때때로 메아리 공이 뒤따른다. 잘 겨눠 던지면 두 번 터진다",
  string: "주렁: 같은 색 방울이 실에 묶인다. 다섯 이상 뭉친 곳을 묶으면 톡 터진다. 내려놓은 묶음에는 그 색 공을 던지자",
  wave: "넘실: 잔물결 안에서 터뜨리면 더 크게 번진다. 물결 위를 노리자",
  clap: "신나: 박수가 울리면 같은 색끼리 가까워진다. 울린 뒤에 던지자",
  sand: "느긋: 모래 자리 안에서는 방울이 느려 겹친다. 모인 곳에 같은 색 공을 던지자",
  thump: "두근: 방울 갑옷이 한 대를 대신 맞는다. 분홍 호가 다 차면 두근, 붙은 같은 색 셋을 터뜨린다. 안 맞고 버티면 커진다",
  stack: "차곡: 터뜨릴수록 저금통이 찬다. 다 차면 둘레의 무리가 한꺼번에 터진다",
};
/** 기본값(1, 쿨다운은 0)과 다른 능력치 (선택 화면의 둘째 능력치 줄) */
const STAT_NAME: [keyof CharacterDef["stats"], string][] = [
  ["knock_power", "파워"],
  ["area", "무기 범위"],
  ["chain_radius", "연쇄 범위"],
  ["pickup", "줍는 거리"],
  ["direct_dmg", "공격력"],
];
function statExtras(s: CharacterDef["stats"]): string {
  const parts = STAT_NAME.filter(([k]) => s[k] !== 1).map(([k, n]) => `${n} ${Math.round(s[k] * 100)}%`);
  if (s.cooldown !== 0) parts.push(`쿨다운 ${s.cooldown > 0 ? "−" : "+"}${Math.round(Math.abs(s.cooldown) * 100)}%`);
  return parts.join(" · ");
}

function el(tag: string, cls = "", text = ""): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  // 자물쇠는 시스템 그림 글자(컴퓨터마다 모양이 다르다) 대신 우리 그림으로
  if (text.startsWith("🔒")) {
    const lock = uiIcon("lock");
    lock.classList.add("lock");
    e.append(lock, text.slice("🔒".length).trimStart());
  } else if (text) e.textContent = text;
  return e;
}

/** act: 단추의 이름표(data-act). 뒤로 가기·자동 플레이·점검 도구는 글이 아니라 이것으로 단추를 찾는다 (글을 고쳐도 안 깨지게) */
function button(label: string, onClick: () => void, cls = "btn", act = ""): HTMLButtonElement {
  const b = el("button", cls, label) as HTMLButtonElement;
  if (act) b.dataset.act = act;
  b.type = "button";
  b.addEventListener("click", onClick);
  // 패드의 B는 어느 화면에서나 뒤로(일시정지에서는 계속)인데 보이는 곳이 없었다. 패드를 쥐고 있을 때만 보인다 (.by-pad)
  if ((act === "back" || act === "resume") && !COARSE) b.append(el("kbd", "by-pad back-key", "B"));
  return b;
}

/** 마지막으로 그린 메뉴 화면 (같은 화면을 다시 그리면 스크롤 위치를 지킨다) */
let shownScreen = "";

/**
 * 메뉴 화면을 그린다. 메뉴는 문서 전체가 스크롤된다 (body.menu): 폰에서 오버레이 안쪽 스크롤 상자를 쓰면
 * 다시 그릴 때마다 맨 위로 튀고(첫 버튼 포커스), 호스트 페이지 안에서 스크롤이 겹치던 문제가 있었다.
 * 같은 화면을 다시 그릴 때(영구 강화 구매, 상점 구매·새로고침, 캐릭터 탭)는 보던 자리를 지킨다.
 */
function show(nodes: HTMLElement[], cls = "panel"): void {
  const keep = shownScreen === screen && !overlay.hidden;
  // 판 위로 처음 뜨는 창(카드·상자·상점)은 톡 튀어나온다. 창에서 창으로 넘어갈 때는 그대로
  const fresh = overlay.hidden && !!g && (screen === "play" || screen === "shop");
  // 결과 창은 크기를 재어 맞추므로(result-fit.ts) 키우지 않고 떠오르기만 한다
  const rise = screen === "result" && shownScreen !== "result";
  const turn = !g && shownScreen !== "" && shownScreen !== screen && !overlay.hidden;
  const y = keep ? window.scrollY : 0;
  // 다시 그리기 전 포커스가 있던 버튼 (같은 글자의 버튼에 포커스를 돌려준다: 키보드로 연달아 살 때)
  const focused = keep && document.activeElement instanceof HTMLButtonElement ? koText(document.activeElement) : null;
  // 글자가 바뀌는 버튼(영구 강화를 사면 단계와 값이 바뀐다)은 자리로 찾는다
  const before = [...overlay.querySelectorAll("button")] as Element[];
  const hadQuick = !overlay.hidden && !!overlay.querySelector(".quick");
  const focusedAt = focused !== null ? before.indexOf(document.activeElement as Element) : -1;
  overlay.replaceChildren();
  const p = el("div", fresh ? `${cls} arrive` : rise ? `${cls} rise` : turn ? `${cls} turn` : cls);
  for (const n of nodes) p.append(n);
  overlay.append(p);
  overlay.hidden = false;
  if (!hadQuick && p.querySelector(".quick")) quickSince = performance.now();
  document.body.classList.add("menu");
  shownScreen = screen;
  const buttons = [...p.querySelectorAll("button")] as HTMLButtonElement[];
  // 초점을 받을 수 있는 단추: 꺼진 것과 안 보이는 것(설정의 다른 탭)은 뺀다
  const can = (b: HTMLButtonElement): boolean => !b.disabled && b.getClientRects().length > 0;
  const sameText = focused !== null ? buttons.find((b) => koText(b) === focused && can(b)) : undefined;
  // 같은 자리 버튼이 꺼졌으면(다 샀으면) 그 뒤의 첫 단추로. 음량의 −/+가 끝에 닿았으면 같은 줄의 짝으로
  const old = buttons[focusedAt];
  const pair = old?.ariaLabel ? buttons.find((b) => b.parentElement === old.parentElement && b.ariaLabel && can(b)) : undefined;
  const samePlace = focusedAt >= 0 ? (pair ?? buttons.slice(focusedAt).find(can)) : undefined;
  // 단추 수가 그대로면 자리가 먼저다: 설정의 −/+처럼 글자가 같은 단추가 여럿이라 글자로 찾으면 윗줄로 튀었다
  const inPlace = focusedAt >= 0 && buttons.length === before.length ? (can(buttons[focusedAt]!) ? buttons[focusedAt] : samePlace) : undefined;
  const target = inPlace ?? sameText ?? samePlace ?? buttons.find(can);
  target?.focus({ preventScroll: true });
  window.scrollTo(0, y);
}

function hideOverlay(): void {
  overlay.hidden = true;
  overlay.replaceChildren();
  document.body.classList.remove("menu");
  shownScreen = "";
  window.scrollTo(0, 0);
}

/* ───────────────────────── 카드 설명 ───────────────────────── */

/** 상자 보상 라벨(cardLabel) → 화면 이름 */
function rewardName(label: string): string {
  if (label === "heal") return "체력 회복";
  if (label === "gold") return `골드 +${RULES.drops.chestGold}`;
  const [kind, id] = label.split(":");
  if (!id) return label;
  if (kind === "weaponUp" || kind === "newWeapon") return `${weaponName(id)} 강화`;
  if (kind === "passiveUp" || kind === "newPassive") return `${PASSIVES[id]?.name ?? id} 강화`;
  return label;
}

/** 단어 뒤에 "으로"가 붙는지 (받침이 없거나 ㄹ이면 "로") */
function euro(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 && c % 28 !== 8;
}
function weaponName(id: string): string {
  // 도우러 온 친구가 던진 공 (combat/visits.ts)
  if (id === "friend") return "친구의 공";
  return WEAPONS[id]?.name ?? id;
}

/** 카드에 붙는 아이콘 */
function cardIcon(c: Card): HTMLElement | null {
  if (c.kind === "surge" || c.kind === "boon" || c.kind === "heal" || c.kind === "gold" || c.kind === "vigor") return icon(c.kind);
  if (c.kind === "burst") return icon(`burst_${c.id}`);
  if (c.kind === "prism") return icon(`prism_${c.id}`);
  return icon(c.id, c.kind === "evolve");
}
/** 카드 윗줄: 아이콘 + 종류 글 */
function cardHead(ic: HTMLElement | null, tag: string, no = 0): HTMLElement {
  const h = el("div", "head");
  if (ic) h.append(ic);
  const t = el("span", "tag", tag);
  // 숫자 키 번호 (키보드를 쓸 때만 보인다)
  if (no > 0 && !COARSE) t.dataset.no = String(no);
  h.append(t);
  return h;
}
/** 카드에 '전 → 후'로 보일 무기 수치: [이름, 데이터의 이름들, 작을수록 좋은가]. 앞의 것부터 셋까지 */
const WEAPON_STATS: readonly (readonly [string, readonly string[], boolean?])[] = [
  ["파워", ["knock"]],
  ["쿨다운(초)", ["cooldown"], true],
  ["범위", ["radius", "range", "reach", "length"]],
  ["피해", ["damage"]],
  ["지속(초)", ["duration", "life", "freeze"]],
  ["개수", ["maxTargets", "cap", "max", "kegs", "projectiles", "balls", "stars", "swaps", "links", "beds", "knots"]],
];
/** 패시브 한 단계의 효과: [이름, 몇 %인가, 앞에 붙는 부호] */
const PASSIVE_STATS: Record<string, readonly [string, boolean, string]> = {
  chain_radius: ["연쇄 범위", true, "+"], area: ["무기 범위", true, "+"], pickup: ["줍는 거리", true, "+"], heal_find: ["체리 확률", true, "+"], knock_power: ["파워", true, "+"],
  cooldown: ["쿨다운", true, "-"], max_hp: ["최대 체력", false, "+"], armor: ["방어", false, "+"], bounce: ["튕김", false, "+"], rainbow: ["무지개 확률", true, "+"],
  aim_assist: ["꺾임(도)", false, "±"], move_speed: ["이동 속도", true, "+"], luck: ["색 폭탄 확률", true, "+"],
};
/** 고르면 달라지는 수: [이름, 전, 후, 나빠지는가] */
function cardStats(g: Game, c: Card): [string, string, string, boolean][] {
  const out: [string, string, string, boolean][] = [];
  if (c.kind === "weaponUp") {
    const w = g.weapons.find((x) => x.def.id === c.id);
    const lv = Number(w?.level.lv);
    const branch = w?.level.branch ?? c.branch ?? null;
    if (!w || !lv || (lv + 1 >= BRANCH_LEVEL && !branch)) return out;
    const flat = (l: typeof w.level): Record<string, unknown> => ({ ...l.params, knock: l.knock, cooldown: l.cooldown, damage: l.damage });
    const [a, b] = [flat(w.level), flat(weaponLevel(w.def, lv + 1, branch ?? undefined))];
    for (const [name, keys, less] of WEAPON_STATS) {
      const k = keys.find((q) => typeof a[q] === "number" && typeof b[q] === "number" && a[q] !== b[q]);
      if (k && out.length < 3) out.push([name, String(a[k]), String(b[k]), (Number(b[k]) < Number(a[k])) !== (less ?? false)]);
    }
  } else if (c.kind === "passiveUp") {
    const lv = g.player.passives[c.id] ?? 0;
    for (const [k, v] of Object.entries(PASSIVES[c.id]?.perLevel ?? {})) {
      const s = PASSIVE_STATS[k];
      if (!s || typeof v !== "number") continue;
      const say = (n: number): string => `${s[2]}${Math.round(v * n * (s[1] ? 100 : 1))}${s[1] ? "%" : ""}`;
      out.push([s[0], say(lv), say(lv + 1), false]);
    }
  }
  return out;
}
/** 수치 줄이 다 말해 주는 패시브 강화는 같은 말을 글로 되풀이하지 않는다 (한도나 까닭이 글에만 있는 것은 글도 둔다) */
const saidByNumbers = (c: Card): boolean => c.kind === "passiveUp" && !["cooldown", "bounce", "aim_assist"].some((k) => k in (PASSIVES[c.id]?.perLevel ?? {})) && Object.keys(PASSIVES[c.id]?.perLevel ?? {}).every((k) => k in PASSIVE_STATS);
/** 카드의 수치 줄들: 이름, 전 → 후 */
function statMoves(list: readonly [string, string, string, boolean][]): HTMLElement[] {
  if (list.length === 0) return [];
  const box = el("span", "moves");
  for (const [name, from, to, worse] of list) box.append(el("small", "", name), el("i", "", from), el("b", worse ? "worse" : "", to));
  return [box];
}
/** 영구 강화 항목 중 다른 그림을 같이 쓰는 것 (나머지는 항목 id 그대로) */
const NODE_ICON: Record<string, string> = { sturdy: "vigor", purse: "gold" };
/** 상자 보상 라벨("weaponUp:kick", "heal" …)의 아이콘 */
function rewardIcon(label: string): HTMLElement | null {
  return icon(label.split(":")[1] ?? label);
}
/** 일시정지 화면의 묶음 하나: 그림 붙은 제목 아래에 칸을 늘어놓는다 */
function group(ic: HTMLElement | null, title: string, items: HTMLElement[], cls = ""): HTMLElement {
  const box = el("section", `pgroup ${cls}`.trim());
  const h = el("h3", "", title);
  if (ic) h.prepend(ic);
  box.append(h, row(items, "chips"));
  return box;
}
/** 묶음 안의 칸: 그림 · 이름 · 덧붙는 글 */
function chip(ic: HTMLElement | null, name: string, note = "", cls = ""): HTMLElement {
  const c = el("div", `chip ${cls}`.trim());
  if (ic) c.append(ic);
  c.append(el("strong", "", name));
  if (note) c.append(el("span", "", note));
  return c;
}
/** 짝 효과의 두 무기를 비스듬히 겹친 그림 */
function pairIcon(ids: readonly string[]): HTMLElement {
  const p = el("i", "ico-pair");
  for (const id of ids) p.append(icon(id) ?? "");
  return p;
}
/** 끝없는 밤 결과: 처음 넘은 20·30·40·50 축하, 지난 최고와의 차이, 이번에 든 무기 */
function endlessNight(id: string, prev: number, reached: number): { big: HTMLElement[]; more: HTMLElement[] } {
  const m = newMilestone(prev, reached);
  const next = nextNight(reached);
  // 순위 줄: 앞의 셋, 이번 캐릭터가 그 밖이면 뒤에 붙인다
  const ranks = nightRanks(save);
  const mine = ranks.findIndex((x) => x.id === id);
  const shown = ranks.map((x, i) => ({ ...x, i })).filter((x) => x.i < 3 || x.i === mine);
  // 얼마나 깊이 갔고 다음 밤까지 얼마인지만 펼쳐 둔다. 순위와 무기는 '이번 판 자세히'에
  const big = row([
    ...(m === null ? [] : [el("p", "unlock-new", `${m}스테이지 첫 돌파!`)]),
    el("p", "night-line", `이번 밤 · ${reached}스테이지, ${nightStory(reached)}`),
    ...(next ? [el("p", "small", `${next.name}까지 ${next.left}스테이지`)] : []),
  ], "night-head");
  const more = [
    el("p", "small", `끝없는 밤 최고 · ${CHAR_NAME[id] ?? id} ${save.characters[id]?.endlessBest ?? 0}스테이지 · ${bestGap(prev, reached)} · 전체 ${save.endlessBest}스테이지`),
    ...(ranks.length > 1 ? [row(shown.map((x) => el("span", x.i === mine ? "night-rank me" : "night-rank", `${x.i + 1}위 ${CHAR_NAME[x.id] ?? x.id} ${x.best}`)), "night-ranks")] : []),
    ...(g ? [row(g.weapons.map((w) => chip(icon(w.def.id, w.level.lv === "evo"), weaponName(w.def.id), lvText(w.level.lv), w.level.lv === "evo" ? "evo" : "")), "chips endless-build")] : []),
  ];
  return { big: [big], more };
}

/** 숫자 칸 (일시정지·결과) */
function stat(ic: UiIcon, label: string, value: string | number): HTMLElement {
  const c = el("div", "stat-tile");
  c.append(uiIcon(ic), el("span", "", label), el("strong", "", String(value)));
  return c;
}
/** 테두리 있는 초상 (새 옷을 입혔으면 새 옷으로). 새 옷의 색 필터가 금테까지 물들이지 않게 테두리는 바깥 상자에 둔다 */
function faceImg(id: string, cls: string): HTMLElement | null {
  const img = face(id);
  if (!img) return null;
  const box = el("span", `face-box ${cls}`);
  box.append(img);
  return box;
}

/** 스타일(갈래) 이름 (Lv4 효과 설명의 앞부분: "껌딱지: 끌어온 방울끼리 …" → "껌딱지") */
function branchName(id: string, branch: string): string {
  const def = WEAPONS[id];
  return def ? (weaponLevel(def, BRANCH_LEVEL, branch).note.split(":")[0] ?? branch) : branch;
}

/** 가진 무기의 이름: 갈래를 골랐으면 갈래 이름을 붙인다 ("풍선껌 채찍 · 껌딱지") */
function ownedName(w: { def: { id: string }; level: { branch: string | null } }): string {
  return w.level.branch ? `${weaponName(w.def.id)} · ${branchName(w.def.id, w.level.branch)}` : weaponName(w.def.id);
}

/** 진화한 무기의 이름 (진화 설명의 앞부분: "왕풍선껌 (딸랑 방울로 진화): …" → "왕풍선껌") */
function evoName(id: string): string {
  return WEAPONS[id]?.levels.find((l) => l.lv === "evo")?.note.split(" (")[0] ?? "진화";
}

function lvText(lv: number | "evo"): string {
  return lv === "evo" ? "진화" : `Lv${lv}`;
}

/** 새 무기 카드를 고르면 짝이 완성될 때: 카드 테두리와 줄로 눈에 띄게 (상점·레벨업 공용) */
function duoMark(g: Game, c: Card, b: HTMLElement): void {
  if (c.kind !== "newWeapon") return;
  for (const p of combosWith(g.weapons.map((w) => w.def.id), c.id)) {
    b.classList.add("card-duo");
    const partner = p.weapons.find((w) => w !== c.id)!;
    const line = el("span", "duo", `짝 완성! ${p.name}: ${p.desc}`);
    const ic = icon(partner);
    if (ic) line.prepend(ic);
    b.append(line);
  }
}

/** 첫 판에는 패시브 설명에서 진화 짝을 뺀다: 진화가 무엇인지 아직 본 적이 없다 (정비 화면의 상자에서 처음 만난다) */
function plainNote(note: string): string {
  if (save.runs > 0) return note;
  return currentLang() === "en" ? translate(note).replace(/ \((?:Dotty only; )?evolves [^)]*\)/, "") : note.replace(/ \([^()]*진화 재료\)/, "");
}

/** 카드 제목: 길어서 꺾일 때 "Lv5 → Lv6"이 갈라지지 않게 한 덩이로 둔다 */
function cardTitle(title: string): HTMLElement {
  const m = /^(.+) (Lv\S+ → \S+)$/.exec(title);
  if (!m) return el("strong", "", title);
  const e = el("strong", "", `${m[1]} `);
  // "Lv2 → 3": 뒤의 Lv까지 쓰면 알약이 길어 좁은 칸(상점, 글자 200%)에서 이름 아래로 밀렸다
  e.append(el("b", "", m[2]!.replace("→ Lv", "→ ")));
  return e;
}

/**
 * 카드 설명: 효과 → (다음 줄에 작게) ★ 진화 재료. 효과 안의 수치(+8%, -6%, 0.25초)는 밝게 띄운다.
 * 글을 쪼개므로 먼저 통째로 옮긴 뒤 나눈다 (조각은 번역 표에 없다). 지금 든 무기의 진화 재료면 별이 금색이다.
 */
function cardBody(text: string, byNumbers = false): HTMLElement {
  const en = currentLang() === "en";
  const full = en ? translate(text) : text;
  const out = el("span", "body");
  if (en) out.dataset.noTranslate = "";
  const m = /^([\s\S]*?)\s*\(([^()]*진화 재료|(?:Dotty only; )?evolves [^()]*)\)$/.exec(full);
  // 수치 줄이 대신 말하는 글은 감춰 둔다: 글자를 크게 키워 수치 줄을 뺀 창에서는 글이 나온다
  const say = byNumbers ? out.appendChild(el("span", "said", "")) : out;
  for (const bit of (m ? m[1]! : full).split(/([+\-−×]\d[\d.,]*%?|\d[\d.,]*(?:%|초))/)) {
    if (/^[+\-−×]?\d/.test(bit)) say.append(el("em", "", bit));
    else if (bit) say.append(bit);
  }
  if (m) {
    const mine = g?.weapons.some((w) => w.level.lv !== "evo" && m[2]!.includes(en ? translate(w.def.name) : w.def.name));
    out.append(el("small", mine ? "evo-of mine" : "evo-of", m[2]!));
  }
  return out;
}

function cardInfo(g: Game, c: Card): { title: string; body: string; tag: string } {
  switch (c.kind) {
    case "weaponUp": {
      const w = g.weapons.find((x) => x.def.id === c.id)!;
      const lv = w.level.lv as number;
      // Lv4부터는 갈래마다 효과가 다르다: 이미 고른 갈래가 있으면 그 갈래의 다음 효과, Lv3→4는 두 갈래를 모두 보여 준다
      const branch = w.level.branch ?? c.branch ?? null;
      const next = lv + 1 >= BRANCH_LEVEL ? (branch ? weaponLevel(w.def, lv + 1, branch) : null) : weaponLevel(w.def, lv + 1);
      const body = next
        ? next.note
        : (["A", "B"] as const).map((b) => weaponLevel(w.def, BRANCH_LEVEL, b).note).join("\n");
      return { title: `${ownedName(w)} ${lvText(lv)} → ${lvText(lv + 1)}`, body, tag: next ? "무기 강화" : "무기 강화 · 스타일 선택" };
    }
    case "newWeapon": {
      const def = WEAPONS[c.id]!;
      return { title: def.name, body: def.levels[0]!.note, tag: def.chars ? "새 무기 · 전용" : "새 무기" };
    }
    case "passiveUp": {
      const def = PASSIVES[c.id]!;
      return { title: `${def.name} Lv${g.player.passives[c.id]} → Lv${(g.player.passives[c.id] ?? 0) + 1}`, body: plainNote(def.note), tag: "패시브 강화" };
    }
    case "newPassive": {
      const def = PASSIVES[c.id]!;
      return { title: def.name, body: plainNote(def.note), tag: "새 패시브" };
    }
    case "heal":
      return { title: "소다 한 모금", body: `체력 ${Math.round(RULES.cards.fillerHealFrac * 100)}% 회복`, tag: "채움" };
    case "gold":
      return { title: "골드 주머니", body: `골드 +${SHOP.fillerGold}`, tag: "채움" };
    case "surge": {
      const n = g.player.surge[c.stat] ?? 0;
      const inc = Math.round(RULES.cards.surge[c.stat] * 100);
      const names = { knock_power: ["더 세게", "파워"], area: ["더 넓게", "무기 범위"], chain_radius: ["더 멀리 번지게", "연쇄 범위"], move_speed: ["더 빠르게", "이동 속도"] } as const;
      return { title: names[c.stat][0], body: `${names[c.stat][1]} +${inc}% (지금까지 ${n}번, ${surgeMax(g)}번까지)`, tag: "한계 돌파" };
    }
    case "burst": {
      const R = RULES.cards.burst;
      const T = {
        paint: ["물감 벼락", `가까운 방울 ${R.paint.count}개가 지금 공 색이 된다`],
        bombs: ["폭탄 선물", `둘레에 색 폭탄 ${R.bombs.count}개가 떨어진다`],
        push: ["큰 입바람", "둘레의 방울을 크게 밀어낸다"],
      } as const;
      return { title: T[c.id][0], body: T[c.id][1], tag: "바로 팡" };
    }
    case "prism": {
      const R = RULES.cards.prism;
      const T = {
        rain: ["소나기 구름", `${R.rain.every}초마다 가까운 방울 ${R.rain.count}개가 한 색이 된다`],
        shield: ["거품 방패", `한 대를 막아 준다. ${R.shield.every}초 뒤에 다시 찬다`],
        boom: ["폭죽 주머니", `${R.boom.pops}개를 터뜨릴 때마다 발치에 색 폭탄`],
      } as const;
      return { title: T[c.id][0], body: T[c.id][1], tag: "무지개 · 끝까지" };
    }
    case "boon": {
      const B: Record<string, [string, string]> = {
        rainbow: ["무지개 소나기", "무지개 방울이 훨씬 자주 섞여 나온다"],
        echo: ["큰 메아리", "연쇄 범위 +30%"],
        bombs: ["폭탄 축제", "색 폭탄이 세 배 자주 나온다"],
        gale: ["질풍", "이동 속도 +20%"],
        wide: ["큰 손", "무기 범위 +20%"],
        heavy: ["센 바람", "파워 +25%"],
        quick: ["재빠른 손", "무기 쿨다운 -12%"],
        cushion: ["쿠션 달인", "쿠션 보너스 두 배"],
      };
      const [title, body] = B[c.id] ?? [c.id, ""];
      return { title, body: `${body} · 이번 스테이지 끝까지만`, tag: "반짝" };
    }
    case "vigor":
      return { title: "방울막 덧대기", body: `최대 체력 +${SHOP.vigorHp} (지금 ${Math.round(g.player.maxHp)}). 살 때마다 값이 오른다`, tag: "몸 만들기" };
    case "evolve":
      return { title: `${ownedName(g.weapons.find((x) => x.def.id === c.id)!)} 진화`, body: WEAPONS[c.id]!.levels.find((l) => l.lv === "evo")!.note, tag: "진화" };
  }
}

/* ───────────────────────── 런 상태 ───────────────────────── */

type Screen = "title" | "select" | "play" | "shop" | "result" | "meta" | "testsave" | "dex";
let screen: Screen = "title";

interface Run extends RunTally {
  character: string;
  stageIndex: number;
  carry: Carry | null;
  meta: { character: CharacterDef; specials: MetaSpecials };
  seed: number;
  /** 시험 진입로(#stageN)로 시작한 판: 기록·코인에 넣지 않는다 */
  dev?: boolean;
  /** 하드 모드로 시작한 판, 시작할 때 잠겨 있던 무기 (런 도중에는 바뀌지 않는다) */
  hard?: boolean;
  /** 끝없는 밤 */
  endless?: boolean;
  /** 오늘의 도전 (일반 기록·해금에는 넣지 않는다) */
  daily?: DailyChallenge;
  /** 갈림길에서 고른 길 (다음 다섯 스테이지), 이미 지나온 갈림길 */
  fork?: ForkState;
  /** 마지막 준비에서 고른 것 */
  prep?: PrepId;
  /** 상자를 여는 화면의 상태 (닫았다 열어도 남게) */
  chests?: PendingChests;
  /** 지금 스테이지를 시작할 때 걸려 있던 길 (판 이어 하기의 상점이 쓴다) */
  stageFork?: ForkState | null;
  forked?: number[];
  /** 켠 오늘의 장난 */
  pranks?: PrankId[];
  locked?: string[];
  /** 버티기 스테이지의 소동이 있는 판 (처음 세 판과 끝없는 밤에는 없다) */
  commotion?: boolean;
  /** 시작할 때의 영구 강화 (판 이어 하기가 같은 강화로 다시 만든다) */
  profile?: MetaProfile;
}
let run: Run | null = null;
let g: Game | null = null;
let paused = false;
/** 점검용(__pop.chainScene): 시뮬을 멈추고 __pop.tick으로만 한 틱씩 진행한다 */
let freeze = false;
let fx: Fx[] = [];
let banner: { text: string; sub: string; t: number; /** 뜬 지 (초): 띠가 펼쳐지고 글이 내려앉는 데 쓴다 */ age?: number; /** 스테이지 시작 띠 */ start?: boolean; /** 대장·엘리트의 얼굴 */ pic?: HTMLCanvasElement; mood?: "boss" | "evolve"; /** 보스의 종류: 등장 연출과 띠의 색 (boss-intro.ts) */ boss?: string; /** 판을 덜 가리는 작은 알림(시계 아래의 알약)의 테두리 색 */ small?: string; /** 소동 예고: 종류의 그림과 색 */ uproar?: { id: CommotionId; tint: string } } | null = null;
/** 방금 끝난 소동의 보상 (위쪽 쪽지에 잠깐 띄운다: 판 위의 글로 띄우니 상자·도전 글과 겹쳤다) */
let uproarGold: { gold: number; until: number } | null = null;
/** 클리어 뒤 상점으로 넘어가기 전 잠깐 (s): 마무리 시간이 없어져 0:00에서 곧바로 상점이 덮이던 것을 클리어 배너·흩어지는 연출로 받친다 */
const CLEAR_HOLD = 1.3;
let clearHold = 0;
/** 마지막 틱 전의 적 목록 (클리어하면 g.enemies가 비므로, 사라지는 자리를 그리려고) */
let prevEnemies: Game["enemies"] = [];
let shop: ShopState | null = null;
let choiceShown = false;
/** 보스를 쓰러뜨린 순간을 보여 주는 시간: 이 동안은 레벨업 카드를 띄우지 않는다 (처치와 카드가 같은 틱에 겹쳐 "카드를 고르니 갑자기 클리어"처럼 보이던 것) */
let choiceHold = 0;
/** 이어지는 중인 연쇄 (끊기면 총합을 띄운다)와, 띄워 둔 총합 글자 */
let chainRun: { depth: number; pops: number; t: number } | null = null;
let chainSummary: { text: string; t: number; big: boolean } | null = null;
const CHAIN_SUMMARY_FROM = 6;
/** 느린 화면: 남은 시간(초) 동안 게임이 0.3배속으로 흐른다 (보스 처치, 쓰러짐) */
let slowMo = 0;
/** 쓰러진 뒤 결과 창까지 기다리는 시간 */
let deathHold = 0;
/** 쓰러진 뒤 흐른 시간 (연출용) */
let downAge = 0;
/** 마지막으로 닿은 방울 (쓰러지는 동안 테를 두른다) */
let culprit: Enemy | null = null;
/** 이번 틱에 맞은 공격의 이름 (몸에 닿은 것이면 없음) */
let struckBy = "";
/**
 * 무엇에 맞아 쓰러졌는가 (화면 전용이라 시뮬은 그대로 두고 자리로 찾는다).
 * 닿아서면 몸이 겹친 방울 가운데 가장 아픈 것, 공격이면 그것을 쓴 대장·엘리트나 물총 방울 가운데 가까운 것.
 */
function findCulprit(game: Game): Enemy | null {
  const p = game.player;
  const gap = (e: Enemy): number => Math.hypot(e.x - p.x, e.y - p.y) - e.radius - p.radius;
  const live = game.enemies.filter((e) => !e.dead);
  if (struckBy) return live.filter((e) => e.boss || (struckBy === "fan" && e.trait === "sniper")).sort((a, b) => gap(a) - gap(b))[0] ?? null;
  return live.filter((e) => e.state === "walk" && gap(e) < 6).sort((a, b) => b.contactDamage - a.contactDamage || gap(a) - gap(b))[0] ?? null;
}
/** 결과 창 뒤의 어둠이 옅어진 정도 (0~1) */
let downFade = 0;
let bossDown = "";
/** 보스가 쓰러진 뒤 부풀다가 터지기까지 (s). 효과·움직임 줄이기면 바로 터진다 */
const BOSS_BOOM = 0.62;
/** 이번 틱에 쓰러진 보스가 터질 때까지 남은 시간: 클리어 띠와 색종이도 그때 나온다 */
let boomIn = 0;
/** 조금 뒤에 할 연출 (판이 바뀌면 버린다) */
let later: { t: number; run: () => void }[] = [];
const soon = (t: number, run: () => void): void => {
  if (t <= 0) run();
  else later.push({ t, run });
};
/** 새 스테이지가 열리는 전환이 흐른 시간. 끝났으면 null */
let wipe: number | null = null;
let hitFlash = 0;
/** 붉은 가장자리가 사라지는 초, 그 가운데 주인공이 희게 번쩍이는 앞부분(두세 프레임) */
const HIT_FLASH = 0.3;
const HIT_WHITE = 0.05;
let shake = 0;
/** 마지막 팝 자리와 시각 (연쇄 선: 앞 팝에서 새 팝으로 잇는다) */
let lastPop: { x: number; y: number; t: number } | null = null;
/** 히트스톱: 큰 팝·연쇄 때 아주 잠깐 시뮬을 멈춘다 (화면은 계속 그린다) */
let hitStop = 0;
let aimCache: Aim | null = null;
let aimTick = 0;
const AIM_GUIDE_SECONDS = 25;

/** 이번 런에서 무기 이름 글자를 띄운 횟수 */
let weaponNameShown: Record<string, number> = {};
let guardSaid = 0;
/** 첫 판 1스테이지의 첫 연쇄를 칭찬했는가 */
let praisedChain = false;

/** 스테이지 번호(0부터)의 캠페인 id */
const stageId = (i: number): string => `stage${String(i + 1).padStart(2, "0")}`;
/** i번째 스테이지의 정의 (끝없는 밤이면 판 시드로 만든다) */
const stageDef = (i: number): StageDef => (run?.endless ? endlessStage(i + 1, run.seed) : stage(stageId(i)));
/** 이 스테이지를 깨면 판이 끝나는가 (끝없는 밤은 끝이 없다) */
const isLastStage = (): boolean => !!run && !run.endless && run.stageIndex >= CAMPAIGN.length - 1;

function startRun(characterId: string, dev = false, force: { hard?: boolean; lock?: boolean; endless?: boolean; pranks?: PrankId[]; daily?: DailyChallenge; discard?: boolean } = {}): boolean {
  // 이어 할 판이 있으면 버릴지 먼저 묻는다
  if (!dev && !botOnly()) {
    if (!force.discard && pendingRun()) {
      renderDiscard(() => startRun(characterId, dev, { ...force, discard: true }));
      return false;
    }
    if (dropResume()) writeSave(store, save);
  }
  // 영구 강화는 캐릭터별 트리: 이 캐릭터가 산 노드만 적용. 오늘의 도전은 모두 같은 표준 강화
  const meta = force.daily ? dailyMeta(force.daily) : applyMeta(CHARACTERS[characterId]!, profileOf(save, characterId));
  run = { character: characterId, stageIndex: 0, carry: null, meta, popped: 0, bestChain: 0, cushionPops: 0, threeCushions: 0, extras: emptyExtras(), elites: 0, missions: 0, noHit: false, boss: false, evolved: [], dex: emptyDex(), seed: Math.floor(Math.random() * 1_000_000), endless: force.endless === true, hard: !force.endless && (force.hard ?? (!dev && hardMode && isHardUnlocked(save))), locked: dev && !force.lock ? [] : lockedWeapons(save), pranks: force.endless ? [] : (force.pranks ?? (!dev && isPranksUnlocked(save) ? chosenPranks() : [])) };
  if (force.daily) Object.assign(run, { daily: force.daily, seed: force.daily.seed, hard: false, locked: [], pranks: force.daily.pranks });
  run.profile = force.daily ? {} : profileOf(save, characterId);
  // 도전은 누구에게나 같은 판이라 판 수와 상관없이 건다
  run.commotion = !run.endless && (!!force.daily || save.runs >= RULES.fork.minRuns || botOnly());
  weaponNameShown = {};
  guardSaid = -10;
  praisedChain = false;
  resetQuality();
  // 시험 판은 하드·무기 잠금 없이 (기록에 남지 않는 연습). 자동 플레이 점검은 #auto-...-hard / -lock 으로 켠다
  beginStage();
  return true;
}

/* ───────── 판 이어 하기: 정비 상점이 뜰 때마다 적고, 판이 끝나면 지운다 ───────── */

/** 세이브에서 이어 할 판(정비 상점과 하던 자리)을 지운다. 있었으면 true */
function dropResume(): boolean {
  liveOn = false;
  const had = dropLive();
  if (save.resume === undefined) return had;
  const { resume: _, ...rest } = save;
  save = rest;
  return true;
}

/** 지금 스테이지 도중의 하던 자리를 적는 판인가 (시험·봇 판과 스테이지 밖에서는 안 적는다) */
let liveOn = false;
/** 깬 순간을 이미 적은 판 */
let clearSaved: Game | null = null;
/** 마지막으로 적은 스테이지 시각 (초) */
let liveAt = 0;
/** 판 시간으로 이만큼마다 적는다. 일시정지·창 숨김·새로고침 때도 적는다 */
const LIVE_EVERY = 20;

function dropLive(): boolean {
  if (save.live === undefined) return false;
  const { live: _, ...rest } = save;
  save = rest;
  return true;
}

function saveLive(): void {
  // 카드를 고르는 중에도 적는다: 새로고침해도 같은 카드가 나온다.
  // 깬 뒤(cleared)·실패(failed)도 적는다: 그 순간에 닫아도 깬 것을 잃지 않고, 쓰러진 것은 되감기지 않는다
  if (!liveOn || !run || !g) return;
  const { meta: _meta, profile = {}, ...rest } = run;
  liveAt = g.time;
  try {
    save = { ...save, live: takeLive(rest, profile, stageDare, mission, g) };
  } catch (e) {
    // 적을 수 없는 상태가 생기면 판은 그대로 두고 그 앞에 적은 것을 남긴다
    console.warn("하던 자리를 적지 못했다", e);
    return;
  }
  writeSave(store, save);
}
addEventListener("pagehide", saveLive);

/** 상점 앞에서 아직 고르지 않은 것 (갈림길, 마지막 준비): 그 화면을 그리는 함수 */
function pendingChoice(): (() => void) | null {
  if (!run) return null;
  if (forkAfter(run.stageIndex) && !run.forked?.includes(run.stageIndex) && forkOpen(save.runs, run)) return renderFork;
  if (prepAfter(run.stageIndex, CAMPAIGN.length) && !run.prep && prepOpen(run)) return renderPrep;
  return null;
}

/** 상자 화면에서 닫아도 깬 스테이지와 상자를 잃지 않게, 빈 상점으로 지금을 적어 둔다 */
function saveChests(): void {
  if (!run || !g) return;
  run.chests = { held: [...g.held], log: [...chestLog], icons: chestIcons.map((a) => [...a]), settled: chestSettled, choices: g.choices };
  shop = { items: [], freeRerolls: 0, evolved: [] };
  saveResume();
  shop = null;
}

function saveResume(): void {
  if (!run || !g || !shop || run.dev || botOnly()) return;
  const { meta: _meta, carry: _carry, profile = {}, ...rest } = run;
  const data: Resume = {
    v: RESUME_VERSION,
    run: rest,
    profile,
    carry: carryOf(g),
    rng: g.rng.state(),
    shop,
    sold: shop.items.map((it) => soldInfo.get(it) ?? null),
    dare: darePick,
  };
  // 화면의 객체가 뒤에 바뀌어도 적은 것은 그대로이게 복사해 둔다
  dropLive();
  save = { ...save, resume: JSON.parse(JSON.stringify(data)) as Resume };
  writeSave(store, save);
}

/** 제목의 이어 하기 단추: 큰 글 아래에 작은 설명 (한 줄이면 제목 화면이 720px를 넘는다) */
function resumeButton(r: Pending): HTMLButtonElement {
  const b = button("", resumeRun, "btn start resume", "continue");
  const text = el("span", "resume-text");
  text.append(el("span", "", "이어 하기"), el("small", "", resumeText(r)));
  const pic = faceImg(r.run.character, "resume-face");
  if (pic) b.append(pic);
  b.append(text);
  const mode = resumeMode(r);
  if (mode) b.append(uiIcon(mode));
  return b;
}
/** 이어 할 판의 종류 그림 (일반 판이면 없다) */
function resumeMode(r: Pending): UiIcon | null {
  return r.run.daily ? (r.run.daily.week ? "weekly" : "cal") : r.run.endless ? "moon" : r.run.hard ? "skull" : null;
}
/** 이어 할 판: 스테이지 도중의 하던 자리가 있으면 그것, 없으면 정비 상점 */
interface Pending {
  run: Run & LiveRun;
  live: LiveSave<Run & LiveRun> | null;
  /** 하던 자리를 그대로 되살릴 수 있는가 (아니면 그 스테이지를 처음부터) */
  restored: boolean;
  /** 쓰러진 뒤에 닫은 판 (이어 하면 결과로) */
  fallen: boolean;
  shop: Resume<Run & ResumeRun> | null;
  /** 할 스테이지 (1부터), 레벨, 골드, 가진 것 */
  stage: number;
  level: number;
  gold: number;
  weapons: Carry["weapons"];
  passives: Carry["passives"];
}

function pendingRun(): Pending | null {
  const live = readLive<Run & LiveRun>(save.live);
  const back = live ? liveGame(live, true, ballMode) : null;
  if (live && back) {
    const c = carryOf(back.g);
    return { run: live.run, live, restored: back.restored, fallen: back.g.player.dead || back.g.phase === "failed", shop: null, stage: live.run.stageIndex + 1, level: c.level, gold: c.gold, weapons: c.weapons, passives: c.passives };
  }
  const shop = readResume<Run & ResumeRun>(save.resume);
  if (!shop) return null;
  // 상자 화면에서 닫았으면 아직 그 스테이지의 일이 남았다
  return { run: shop.run as Run & LiveRun, live: null, restored: false, fallen: false, shop, stage: shop.run.stageIndex + (shop.run.chests ? 1 : 2), level: shop.carry.level, gold: shop.carry.gold, weapons: shop.carry.weapons, passives: shop.carry.passives };
}

/** 이어 하기 단추의 글: 할 스테이지, 캐릭터, 레벨. 스테이지 도중이면 어디서부터인지도 */
function resumeText(r: Pending): string {
  const what = r.run.daily ? `${challengeName(r.run.daily)} · ` : r.run.endless ? "끝없는 밤 · " : r.run.hard ? "HARD · " : "";
  const from = r.shop?.run.chests ? " · 상자 열기" : !r.live ? "" : r.fallen ? " · 결과 보기" : r.restored ? " · 하던 자리부터" : " · 스테이지 처음부터";
  return `${what}STAGE ${r.stage} · ${CHAR_NAME[r.run.character] ?? r.run.character} · Lv${r.level}${from}`;
}

/** 스테이지 도중의 하던 자리로 돌아간다. 바로 맞지 않게 일시정지 화면에서 시작한다 */
function resumeLive(live: LiveSave<Run & LiveRun>): void {
  const back = liveGame(live, true, ballMode);
  if (!back) return renderTitle();
  run = { ...live.run, profile: live.profile, meta: resumeMeta(live.run, live.profile) };
  setHeroStars(starCount(save, run.character));
  setHeroSkin(wearsSkin(run.character));
  setHeroPerks(perksOf(save, run.character));
  g = back.g;
  run.stageFork = run.fork ?? null;
  weaponNameShown = {};
  guardSaid = -10;
  praisedChain = false;
  resetQuality();
  resetStageView();
  stageDare = live.dare;
  darePick = null;
  stageNews = g.news ? (STAGE_NEWS[g.news] ?? null) : null;
  mission = back.restored ? (live.mission as typeof mission) : null;
  banner = null;
  hintQueue = [];
  tipNow = null;
  liveOn = true;
  liveAt = g.time;
  screen = "play";
  hideOverlay();
  // 쓰러지거나 실패한 뒤에 닫았던 판은 결과로
  if (g.player.dead || g.phase === "failed") {
    liveOn = false;
    finishRun(false);
    return;
  }
  // 깬 뒤에 닫았던 판은 이어서 정산으로 (고르다 만 카드가 있으면 그것부터)
  if (g.phase === "cleared") {
    clearSaved = g;
    clearHold = 0;
    if (g.choices.length === 0) return endStage();
  }
  renderPause();
}

/** 저장해 둔 자리(스테이지 도중 또는 정비 상점)로 돌아간다 */
function resumeRun(): void {
  const live = readLive<Run & LiveRun>(save.live);
  if (live && liveGame(live, true, ballMode)) return resumeLive(live);
  const r = readResume<Run & ResumeRun>(save.resume);
  if (!r) return renderTitle();
  liveOn = false;
  run = { ...r.run, profile: r.profile, carry: r.carry, meta: resumeMeta(r.run, r.profile) };
  setHeroStars(starCount(save, run.character));
  setHeroSkin(wearsSkin(run.character));
  setHeroPerks(perksOf(save, run.character));
  g = resumeGame(r, true, ballMode);
  weaponNameShown = {};
  guardSaid = -10;
  praisedChain = false;
  resetQuality();
  resetStageView();
  stageDare = null;
  darePick = r.dare;
  stageNews = null;
  mission = null;
  banner = null;
  // 상자를 다 열고 상점까지 온 자리다
  stageClosed = true;
  chestSettled = true;
  chestAck = true;
  shop = r.shop;
  shop.items.forEach((it, i) => {
    const text = r.sold[i];
    if (text) soldInfo.set(it, text);
  });
  screen = "shop";
  hideOverlay();
  // 상자를 여는 화면에서 닫은 자리: 남은 상자와 받은 보상을 되살려 그 화면부터
  const chests = run.chests;
  if (chests) {
    shop = null;
    g.phase = "cleared";
    g.held = [...chests.held];
    chestLog = [...chests.log];
    chestIcons = chests.icons.map((a) => [...a]);
    chestSettled = chests.settled;
    chestAck = false;
    chestFresh = -1;
    if (chests.choices.length === 0) return renderChestScreen();
    g.choices = [...chests.choices];
    afterChoice = renderChestScreen;
    choiceHold = 0;
    return renderChoice();
  }
  // 고르기 전에 닫은 자리: 빈 상점을 그리지 않고 고르는 화면부터 (고르면 endStage가 상점을 연다)
  const choice = shop.items.length === 0 ? pendingChoice() : null;
  if (choice) {
    shop = null;
    return choice();
  }
  renderShop();
}

/** 업데이트로 이어 할 판을 못 불러왔을 때: 잃은 것과 남은 것을 두 줄로 */
function lostNotice(): HTMLElement {
  const e = el("div", "notice lost");
  const text = el("div");
  text.append(el("strong", "", "게임이 바뀌어 이어 할 판을 불러올 수 없었다."), el("span", "", "코인과 기록은 그대로다."));
  e.append(uiIcon("save"), text);
  return e;
}

/** 새 판을 시작하려는데 이어 할 판이 있을 때. 초점은 잃는 것이 없는 '이어 하기' */
function renderDiscard(start: () => void): void {
  const r = pendingRun();
  if (!r) return start();
  screen = "select";
  // 무엇을 버리는지 보이게: 초상, 진행, 가진 무기와 패시브
  const c = r;
  const card = el("div", "run-card");
  const pic = faceImg(r.run.character, "run-face");
  if (pic) card.append(pic);
  const info = el("div", "run-info");
  const head = el("p", "run-head", resumeText(r));
  const mode = resumeMode(r);
  if (mode) head.prepend(uiIcon(mode));
  const gold = el("span", "run-gold", `골드 ${Math.floor(c.gold)}`);
  gold.prepend(uiIcon("coin"));
  const bag = el("div", "run-bag");
  for (const w of c.weapons) {
    const ic = icon(w.id, w.lv === "evo");
    if (!ic) continue;
    const item = el("span", "run-item");
    item.title = weaponName(w.id);
    item.append(ic, ...(w.lv === "evo" ? [] : [el("small", "", String(w.lv))]));
    bag.append(item);
  }
  const extras = el("div", "run-bag");
  for (const [id, lv] of Object.entries(c.passives)) {
    const ic = icon(id);
    if (!ic) continue;
    const item = el("span", "run-item");
    item.title = PASSIVES[id]?.name ?? id;
    item.append(ic, el("small", "", String(lv)));
    extras.append(item);
  }
  info.append(head, gold, bag, ...(extras.childElementCount > 0 ? [extras] : []));
  card.append(info);
  const drop = button("버리고 새로 시작", start, "btn ghost danger", "discard");
  drop.prepend(uiIcon("trash"));
  show([
    el("h2", "", "이어 할 판이 있다"),
    card,
    el("p", "small", "새 판을 시작하면 이 판은 버려진다."),
    row([button("이어 하기", resumeRun, "btn resume", "continue"), drop, button("처음으로", () => renderTitle(), "btn ghost", "back")]),
  ], "panel discard");
  overlay.querySelector<HTMLElement>("button.resume")?.focus({ preventScroll: true });
}

/** 처음 하는 사람을 위한 안내 (스테이지 1, 처음 세 판). 시각(초)에 맞춰 하나씩 띄운다 */
/** 터치 화면인지 (안내 문구를 손가락 조작으로) */
const COARSE = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
/** 줄인 움직임 설정 (매 프레임 matchMedia를 새로 만들지 않게 한 번만) */
const REDUCED_MOTION = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

/**
 * 마지막으로 쓴 입력(키보드·마우스 / 패드). 글과 키 모양은 둘 다 그려 두고 body[data-input]로 한쪽만 보인다:
 * 창이 떠 있는 채로 손을 옮겨도 다시 그리지 않고 바뀐다 (.by-key / .by-pad, web/index.html).
 */
let inputMode: "key" | "pad" = "key";
let padUsedAt = -1e9;
function useInput(mode: "key" | "pad"): void {
  if (mode === "pad") padUsedAt = performance.now();
  if (mode === inputMode) return;
  inputMode = mode;
  document.body.dataset.input = mode;
}
/** 같은 자리의 키보드 글과 패드 글 */
const byInput = (key: string, pad: string, tag = "span"): HTMLElement[] => [el(tag, "by-key", key), el(tag, "by-pad", pad)];
/** 단추 글 뒤의 키 이름: 패드로는 못 누르니 키보드일 때만 붙는다 */
function keyTail(b: HTMLButtonElement, key: string): HTMLButtonElement {
  if (!COARSE) b.dataset.tail = key;
  return b;
}
/** 판을 바로 시작하는 단추: 초점을 옮기지 않고 R(패드 Y)로도 눌린다. R을 조작 키로 바꿔 둔 사람은 판 끝에 잘못 눌리지 않게 키보드에서는 뺀다 */
function quickStart(b: HTMLButtonElement): HTMLButtonElement {
  b.dataset.key = "r";
  b.classList.add("quick");
  if (!COARSE) b.append(...byInput("R", "Y", "kbd").slice(rBound() ? 1 : 0));
  return b;
}
const rBound = (): boolean => Object.values(binds).includes("KeyR");
/** 바로 시작 단추가 있는 창이 뜬 때: 카드에서 R(다시 뽑기)을 연달아 누르다 쓰러지면, 결과 창이 뜨자마자 다음 누름이 새 판을 열었다 */
let quickSince = 0;
const QUICK_GUARD_MS = 600;
const tooSoon = (b: Element): boolean => b.classList.contains("quick") && performance.now() - quickSince < QUICK_GUARD_MS;
/** 조작 안내의 [키, 하는 일] 짝. 글 위에 단추 모양으로 크게 보인다 (문장 속에 묻히면 처음 보는 사람이 놓친다) */
type KeyChips = [string, string][];
/** 키보드 짝과 패드 짝 (수와 차례가 같다) */
type BothChips = { key: KeyChips; pad: KeyChips } | null;
const chips = (pad: KeyChips, keys: () => KeyChips): (() => BothChips) => () => (COARSE ? null : { key: keys(), pad });
/** 판 안의 한 줄 안내. at: 이 시각(초)부터, hurt: 체력이 넷 중 하나 줄면 시각이 안 됐어도, again: 둘째·셋째 판에도 */
interface Tip {
  at: number;
  text: () => string;
  keys?: () => BothChips;
  hurt?: boolean;
  again?: boolean;
  /** 시키는 것을 벌써 해 보았는지 (그러면 일찍 걷는다) */
  done?: () => boolean;
}
/**
 * 첫 판의 조작 안내. 한 번에 하나, 사이를 띄운다: 전에는 첫 1분 내내 안내가 떠 있었고, 급할 때 쓰는 입바람은 48초에야 나와
 * 그 전에 쓰러지는 사람은 못 봤다. 연쇄는 처음 냈을 때 그 자리에서 알려 준다 ('첫 연쇄!').
 */
const HINTS_BALL: Tip[] = [
  // 시작 배너(3초)가 걷힌 뒤에: 둘이 함께 뜨면 어느 쪽도 안 읽힌다
  { at: 3, text: () => (COARSE ? "화면을 누르고 끌면 움직인다. 톡 치면 그곳으로 색 공을 던진다 (무기는 저절로 나간다)" : "색 공은 직접 던지고, 무기는 저절로 나간다"),
    done: () => (g?.stats.ballsThrown ?? 0) >= 2,
    keys: chips([["왼쪽 스틱", "이동"], ["오른쪽 스틱", "조준"], ["RT · A", "던지기"]], () => [[[binds.up, binds.left, binds.down, binds.right].map(keyLabel).join(""), "이동"], ["마우스", "조준"], ["클릭", "던지기"]]) },
  { at: 10, text: () => "같은 색 무리에 맞혀 공까지 3개가 되면 터진다. 바닥이 빛나는 무리는 지금 공으로 터뜨릴 수 있다" },
  { at: 16, text: () => "색 공은 던진 뒤 잠깐 있어야 다시 나간다. 마구 던지기보다 무리를 겨눈다" },
  { at: 22, hurt: true, again: true, text: () => (COARSE ? "둘러싸이면 입바람 버튼으로 주변 방울을 밀어낸다" : "둘러싸이면 입바람으로 주변 방울을 밀어낸다"), keys: chips([["RB · B", "입바람"]], () => [[keyLabel(binds.whistle), "입바람"]]) },
  { at: 34, again: true, text: () => (COARSE ? "오른쪽 아래 '바꾸기'로 지금 공과 다음 공을 바꾼다" : "지금 공과 다음 공을 바꾼다"), keys: chips([["LB · X", "공 바꾸기"]], () => [[`오른쪽 클릭 · ${keyLabel(binds.swap)}`, "공 바꾸기"]]) },
  { at: 46, text: () => "같은 색이 하나뿐이면 공이 그 옆에 붙는다. 다음 공으로 터뜨리면 된다" },
  { at: 58, again: true, text: () => "공은 벽과 블록(쿠션)에서 튕긴다. 튕겨서 터뜨리면 보너스가 붙는다 (한 번 +30%, 두 번 +60%)" },
];
/** 안내 하나가 걷히고 다음이 뜨기까지 비워 두는 시간 (s) */
const HINT_GAP = 2;
const HINT_KEY = "pop-club-survivors-hints-seen";
function hintsLeft(): number {
  try {
    return 3 - Number(localStorage.getItem(HINT_KEY) ?? "0");
  } catch {
    return 3;
  }
}
let hintQueue: Tip[] = [];
/** 지금 떠 있는 조작 안내, 마지막 안내가 걷힌 판 시각 */
let tipNow: Tip | null = null;
let tipEnded = -99;
/** 안내 창에 지금 그려 둔 것 */
let hintShown: Notice | null = null;
let hint: Notice | null = null;
/** 업적 알림 대기: 판 화면이 보이고 다른 안내가 없을 때 하나씩 띄운다 (상점·카드 창에 가려 사라지지 않게) */
let toasts: string[] = [];

/** 버틸 시간 글: 90초 → "1분 30초 버텨라" (예전에는 분을 반올림해 "2분 30초"로 나왔다) */
function goalTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m > 0 ? `${m}분 ` : ""}${s ? `${s}초 ` : ""}버텨라`;
}

/** 방울 나라 소식의 화면 이름 (효과는 RULES.news, 뽑기는 sim/campaign.ts의 startStage) */
const STAGE_NEWS: Record<string, { name: string; text: string }> = {
  rainbow: { name: "무지개 비", text: "무지개 방울이 자주 섞여 나온다" },
  gold: { name: "골드 바람", text: "골드가 1.5배로 나온다" },
  lucky: { name: "행운의 날", text: "색 폭탄이 두 배 자주 나온다" },
  light: { name: "가벼운 발", text: "이동 속도 +12%" },
  echo: { name: "큰 울림", text: "연쇄가 더 멀리 번진다" },
};
let stageNews: { name: string; text: string } | null = null;
// 연쇄 도전: 스테이지 6~10(보스 제외)에서 큰 연쇄를 몇 번 내면 골드를 준다. 실패해도 벌은 없다.
// (강화 세이브는 이 구간이 조용했다. 위험을 올리면 새 세이브가 죽어서, 하고 싶은 목표를 준다)
// 통통(cue)은 큰 연쇄가 드물어 거의 못 받았다 → 통통은 쿠션 팝 횟수로 센다 (강화 세이브 기준 스테이지당 40~72번).
const MISSION = { from: 5, to: 9, depth: 6, need: [1, 2, 2, 3, 3], cushionNeed: [15, 20, 25, 28, 30], gold: 60 };
let mission: { need: number; got: number; done: boolean; cushion: boolean } | null = null;
let missionEl: HTMLElement | null = null;
const missionGoal = (): string => (mission?.cushion ? `쿠션 팡 ${mission.need}번` : `×${MISSION.depth} 이상 연쇄 ${mission?.need ?? 0}번`);
const missionText = (): string => (mission ? (mission.done ? " · 도전 성공!" : mission.cushion ? ` · 도전: 쿠션 팡 ${mission.got}/${mission.need}` : ` · 도전: ×${MISSION.depth} 연쇄 ${mission.got}/${mission.need}`) : "");
function missionWin(game: Game): void {
  if (!mission) return;
  mission.done = true;
  if (run) run.missions++;
  checkAchievements();
  game.player.gold += MISSION.gold;
  banner = { text: "도전 성공!", sub: `${missionGoal()} · 골드 +${MISSION.gold}`, t: 2.2 };
  sfx.chest();
  if (auto) dbg.log.push(`도전 성공 s${(run?.stageIndex ?? 0) + 1} ${Math.round(game.time)}초`);
}

// 도전 카드: 상점에서 다음 스테이지에 거는 위험과 보상. 안 고르면 그대로다 (새 세이브는 안 고르면 된다)
type Dare = "tough" | "spicy";
const DARES: Record<Dare, { name: string; risk: string; reward: string }> = {
  tough: { name: "거센 방울", risk: `방울 체력 +${Math.round((RULES.dare.tough.hpMul - 1) * 100)}%`, reward: "클리어하면 엘리트 상자 +1" },
  spicy: { name: "매운 방울", risk: `받는 피해 +${Math.round((RULES.dare.spicy.contactMul - 1) * 100)}%`, reward: `클리어하면 골드 +${RULES.dare.spicyGold}` },
};
/** 상점에서 고른 것(다음 스테이지용)과 지금 스테이지에 걸린 것 */
let darePick: Dare | null = null;
let stageDare: Dare | null = null;

/** 스테이지 화면의 일시 상태를 비운다 */
function resetStageView(): void {
  missAt.clear();
  levelWait = null;
  lastPopAt = -9;
  stageClosed = false;
  clearHold = 0;
  chestAck = false;
  chestSettled = false;
  chestLog = [];
  chestIcons = [];
  chestFresh = -1;
  afterChoice = null;
  fx = [];
  lastPop = null;
  paused = false;
  slowMo = 0;
  deathHold = 0;
  culprit = null;
  hideEnemy(null);
  chainRun = null;
  chainSummary = null;
  choiceShown = false;
  boomIn = 0;
  later = [];
  setHeroDrop(0);
  // 전환 막을 걷으며 시작하고, 위쪽 표시는 첫 프레임에 새로 쓴다 (앞 판의 "BOSS CLEAR!"가 잠깐 남아 있었다)
  wipe = 0;
  hudTick = 5;
  hudFaded.clear();
  hud.classList.toggle("odd", !hud.classList.contains("odd"));
}

/** 합류 조건에서 "(또는 …)"를 뗀다: 친구가 온 알림은 잠깐 떠서 첫 길만 (다 적힌 것은 고르기 화면에) */
const shortRule = (text: string): string => (currentLang() === "en" ? translate(text).replace(/ \(or [^)]*\)$/, "") : text.replace(/ \(또는 [^)]*\)$/, ""));

/** 스테이지를 깨는 조건 한 줄 (시작 띠와 일시정지) */
const stageGoal = (st: NonNullable<Game["stage"]>): string => (st.clear === "boss" ? "보스를 쓰러뜨려라" : st.clear === "elites" ? `엘리트 ${st.elites?.length ?? 0}마리를 쓰러뜨려라` : goalTime(st.duration));

/** 이번 스테이지를 시작할 때 든 골드: 깬 순간의 "골드 +N"과 상점에 들어설 때의 셈에 쓴다 (그림만) */
let goldFrom: { game: Game; gold: number } | null = null;
/** 이번 스테이지에서 번 골드 (이어 한 판이면 이어 한 뒤로 주운 것) */
function stageGold(game: Game): number {
  return Math.max(0, Math.floor(game.player.gold) - Math.floor(goldFrom?.game === game ? goldFrom.gold : game.player.gold - game.stats.goldPicked));
}
function beginStage(): void {
  if (!run) return;
  hushJingles(); // 쓰러짐·완주 징글이 바로 다시 한 판에 남았다 (길게는 3초)
  setHeroStars(starCount(save, run.character));
  setHeroSkin(wearsSkin(run.character));
  setHeroPerks(perksOf(save, run.character));
  g = stageGame(run, run.meta, darePick, true, ballMode, !auto?.nonews);
  goldFrom = { game: g, gold: g.player.gold };
  run.stageFork = run.fork ?? null;
  stageDare = darePick;
  darePick = null;
  if (stageDare && auto) dbg.log.push(`도전 카드 s${run.stageIndex + 1} ${DARES[stageDare].name}`);
  resetStageView();
  screen = "play";
  hideOverlay();
  const st = g.stage!;
  const goal = stageGoal(st);
  stageNews = g.news ? (STAGE_NEWS[g.news] ?? null) : null;
  if (stageNews && auto) dbg.log.push(`소식 s${run.stageIndex + 1} ${stageNews.name}`);
  mission = run.stageIndex >= MISSION.from && run.stageIndex <= MISSION.to && st.clear !== "boss" ? (run.character === "cue" && ballMode ? { need: MISSION.cushionNeed[run.stageIndex - MISSION.from] ?? 30, got: 0, done: false, cushion: true } : { need: MISSION.need[run.stageIndex - MISSION.from] ?? 2, got: 0, done: false, cushion: false }) : null;
  // 이름·목표에 새 소식 하나만 (다섯 토막 두 줄은 읽을 새가 없었다). 나머지는 위쪽 표시와 일시정지에 있다.
  // 처음 닿는 스테이지는 지형 설명, 그 뒤에는 그 판의 소식이 먼저.
  const news = stageNews ? `소식: ${stageNews.name} (${stageNews.text})` : "";
  const note = st.note ?? "";
  const extra = [
    ...(run.stageIndex + 1 > save.bestStage ? [note, news] : [news, note]),
    stageDare ? `도전 카드: ${DARES[stageDare].name} (${DARES[stageDare].risk})` : "",
    mission ? `도전: ${missionGoal()} (골드 +${MISSION.gold})` : "",
    forkNow() ? `갈림길: ${FORK_NAME[forkNow()!]}` : "",
    run.prep && run.stageIndex === CAMPAIGN.length - 1 ? `마지막 준비: ${PREP_NAME[run.prep]}` : "",
  ].find((x) => x !== "");
  banner = { text: `${run.daily ? `${challengeName(run.daily)} · ` : ""}${run.hard ? "HARD · " : ""}${run.endless ? "끝없는 밤 · " : ""}STAGE ${run.stageIndex + 1} · START!`, sub: `${st.name} · ${goal}${extra ? ` · ${extra}` : ""}`, t: stageNews || mission || stageDare || st.note ? 4.5 : 3, start: true };
  // 클리어 순간에 뜬 업적 알림은 상점에 가려 다 못 봤을 수 있다: 다음 스테이지에서 다시
  const unread = interruptedToast(hint);
  if (unread) toasts.unshift(unread);
  heroDrop = 0;
  hint = null;
  hintQueue = run.stageIndex === 0 && hintsLeft() > 0 ? HINTS_BALL.filter((t) => t.again || hintsLeft() >= 3) : [];
  tipNow = null;
  tipEnded = -99;
  const basics = hintQueue.length > 0;
  // 첫 판 길잡이: 조작 안내가 나가는 판이면 그 뒤에. 띄우는 순간에 본 것으로 적는다
  const who = run.character;
  if (run.stageIndex === 0 && !run.daily && wantsGuide(save, who) && CHAR_GUIDE[who]) {
    save = { ...save, guides: guidesSeen(save) };
    hintQueue.push({ at: basics ? 70 : 3, text: () => {
      save = markGuide(save, who);
      writeSave(store, save);
      return CHAR_GUIDE[who]!;
    } });
  }
  if (basics) {
    try {
      localStorage.setItem(HINT_KEY, String(4 - hintsLeft()));
    } catch {
      // 기억하지 못하면 다음에도 보인다
    }
  }
  // 시작하자마자 한 번 적는다: 첫 스테이지에서 닫아도 이어 할 수 있게
  liveOn = !run.dev && !botOnly();
  liveAt = 0;
  saveLive();
}

/** 스테이지 하나의 기록을 런 기록에 더한다 */
function addRunStats(): void {
  if (!run || !g) return;
  run.story = addStage(run.story ?? emptyStory(), run.stageIndex + 1, g.weapons, g.stats.maxChain, run.lowTime ?? 0);
  run.lowTime = 0;
  run.thrown = (run.thrown ?? 0) + g.stats.ballsThrown;
  run.bestChain = Math.max(run.bestChain, g.stats.maxChain);
  run.cushionPops += g.stats.cushionPops;
  const used = startWeaponUse(g, CHARACTERS[run.character]!.startWeapon);
  run.weaponHits = (run.weaponHits ?? 0) + used.weaponHits;
  run.weaponFires = (run.weaponFires ?? 0) + used.weaponFires;
  run.threeCushions += g.stats.threeCushions;
  for (const [k, v] of Object.entries(stageExtras(g.stats, g.phase === "cleared"))) run.extras[k as keyof typeof run.extras] += v;
  run.elites += g.stats.elitesKilled;
  run.dex = mergeDex(run.dex, { defeated: g.stats.defeated, playSeconds: g.time });
  noteDex();
}

/** 지금 들고 있는 무기·갈래와 화면의 적을 도감 기록에 더한다 (여러 번 불러도 같다) */
function noteDex(): void {
  if (!run || !g) return;
  run.dex = mergeDex(run.dex, {
    used: g.weapons.map((w) => w.def.id),
    branches: g.weapons.filter((w) => w.level.branch && (w.level.lv === "evo" || w.level.lv === MAX_LEVEL)).map((w) => `${w.def.id}:${w.level.branch}`),
    seen: [...g.enemies.map((e) => e.kind), ...Object.keys(g.stats.defeated)],
  });
}

/** 지금 판에서 세이브에 아직 안 적힌 업적용 기록 (스테이지 기록을 런에 더한 뒤면 counted) */
function liveFeats(counted: boolean): Live {
  if (!run || !g) return {};
  for (const w of g.weapons) if (w.level.lv === "evo" && !run.evolved.includes(w.def.id)) run.evolved.push(w.def.id);
  if (g.stats.bossKilled > 0) run.boss = true;
  return {
    popped: run.popped + (counted ? 0 : g.stats.poppedEnemies),
    elites: run.elites + (counted ? 0 : g.stats.elitesKilled),
    maxChain: Math.max(run.bestChain, g.stats.maxChain),
    level: g.player.level,
    missions: run.missions,
    noHit: run.noHit,
    boss: run.boss,
    evolved: run.evolved,
    evoBranches: g.weapons.filter((w) => w.level.lv === "evo" && w.level.branch).map((w) => `${w.def.id}:${w.level.branch}`),
    endlessReached: run.endless ? run.stageIndex + (stageClosed || g.phase === "cleared" ? 1 : 0) : 0,
  };
}

/** 기록에 남는 판인가: 시험 판과 자동 플레이는 업적이 없다 */
const counts = (): boolean => !!run && !run.dev && !run.daily && !botOnly();

/** 지금 판까지의 기록 (친구 미션을 판 안에서 미리 셈. 저장은 판이 끝날 때 recordRun이 한다) */
function liveRun(): RunResult {
  const now = stageClosed ? 0 : 1;
  const s = g!.stats;
  const x = stageExtras(s, false);
  const w = startWeaponUse(g!, CHARACTERS[run!.character]!.startWeapon);
  return {
    character: run!.character,
    reached: run!.stageIndex,
    won: false,
    coins: 0,
    poppedEnemies: run!.popped + now * s.poppedEnemies,
    cushionPops: run!.cushionPops + now * s.cushionPops,
    threeCushions: run!.threeCushions + now * s.threeCushions,
    maxChain: Math.max(run!.bestChain, s.maxChain),
    // 안 맞은 스테이지·버틴 소동은 스테이지가 끝나야 센다
    ...(Object.fromEntries(Object.entries(run!.extras).map(([k, v]) => [k, v + (k === "cleanStages" || k === "commotions" ? 0 : now * x[k as keyof typeof x])])) as typeof x),
    weaponHits: (run!.weaponHits ?? 0) + now * w.weaponHits,
    weaponFires: (run!.weaponFires ?? 0) + now * w.weaponFires,
  };
}

/** 이 판의 기록까지 넣은 친구 미션 (일시정지 화면, 판 안 알림) */
const liveQuests = (): ReturnType<typeof questsOf> => questsOf(counts() && g ? applyQuests(save, liveRun()) : save, run!.character);

/** 일시정지 화면의 진행 글. '한 판에' 미션은 지난 최고가 아니라 이번 판에 센 수를 보여 준다 */
const questProgress = (q: ReturnType<typeof questsOf>[number]): string =>
  q.mode === "best" && g ? `이번 판 ${num(liveRun()[q.stat] ?? 0)}/${num(q.n)}` : `${num(q.value)}/${num(q.n)}`;

/** 친구 미션을 깬 순간 한 번 알린다 */
let questChecked = 0;
function checkQuests(): void {
  if (!counts() || !g) return;
  const had = questsOf(save, run!.character);
  liveQuests().forEach((q, i) => {
    const key = `quest:${i}`;
    if (!q.done || had[i]!.done || weaponNameShown[key]) return;
    weaponNameShown[key] = 1;
    sfx.achieve();
    toasts.push(`친구 미션 완료: ${q.text}`);
  });
}

/** 업적을 스팀에 알리는 한 곳 (데스크톱판만. 스팀이 붙어 있는지는 desktop/steam.cjs가 본다) */
function tellSteam(ids: readonly string[]): void {
  if (desktop) for (const id of ids) desktop.achieve(id);
}

/** 업적을 확인한다. 새로 달성하면 저장하고 스팀에 알리고, 판 안에서는 한 줄로 알린다 */
function checkAchievements(): void {
  if (!counts()) return;
  const r = grant(save, liveFeats(stageClosed), dailyKey(new Date()));
  if (r.fresh.length === 0) return;
  save = r.save;
  writeSave(store, save);
  if (desktop) {
    tellSteam(r.fresh);
    sfx.achieve();
    toasts.push(`업적 달성: ${r.fresh.map(achievementName).join(", ")}`);
  }
}

/** 스테이지가 끝난 뒤 모은 상자를 여는 화면의 상태 (스테이지마다 새로) */
let stageClosed = false;
let chestAck = false;
let chestSettled = false;
let chestLog: string[] = [];
/** chestLog와 같은 차례의 아이콘 (진화한 무기는 "evo:무기", 나머지는 보상 라벨) */
let chestIcons: string[][] = [];
/** 방금 연 상자의 보상 줄 (튀어나오는 연출을 한 번만) */
let chestFresh = -1;
/** 선택 창(레벨업·갈래)을 다 고른 뒤 돌아갈 곳 (상자 화면). 없으면 오버레이를 닫는다 */
let afterChoice: (() => void) | null = null;

function endStage(): void {
  if (!run || !g) return;
  if (!stageClosed) {
    stageClosed = true;
    run.popped += g.stats.poppedEnemies;
    addRunStats();
  }
  // 깬 스테이지를 다시 하게 두지 않는다 (상점을 적기 전에 닫으면 앞 상점부터)
  liveOn = false;
  if (dropLive()) writeSave(store, save);
  const last = isLastStage();
  // 모아 둔 상자를 다 열면 정비 상점의 진화 상자를 한 번 받는다 (마지막 스테이지는 상점이 없다)
  if (g.held.length === 0 && !chestSettled) {
    chestSettled = true;
    if (!last) {
      const ev = grantEvolutionChest(g);
      if (ev) {
        chestLog.push(`정비 상점의 진화 상자: ${ownedName(g.weapons.find((w) => w.def.id === ev)!)} 진화!`);
        chestIcons.push([`evo:${ev}`]);
        chestFresh = chestLog.length - 1;
        sfx.evolve();
      }
    }
  }
  checkAchievements();
  if (!chestAck && (g.held.length > 0 || chestLog.length > 0)) return renderChestScreen();
  if (last) {
    finishRun(true);
    return;
  }
  const choice = pendingChoice();
  if (choice) {
    // 고르기 전에 닫아도 방금 깬 스테이지를 다시 하지 않게, 빈 상점으로 여기를 적어 둔다 (이어 하면 고르는 화면부터)
    shop = { items: [], freeRerolls: 0, evolved: [] };
    saveResume();
    shop = null;
    return choice();
  }
  shop = openShop(g, { extraSlots: run.meta.specials.shopSlots, freeRerolls: run.meta.specials.freeRerolls });
  screen = "shop";
  renderShop();
  countPurse(stageGold(g));
}

/** 상점에 들어설 때 골드가 번 만큼 차르르 불어난다 (0.45초. 그사이에도 살 수 있다) */
function countPurse(earned: number): void {
  const pill = overlay.querySelector<HTMLElement>(".purse .coin-pill");
  const num = pill?.lastChild;
  if (!g || !pill || !num || earned < 1 || REDUCED_MOTION?.matches || lowEffects(quality, fxMode)) return;
  const to = Math.floor(g.player.gold);
  const text = num.textContent ?? "";
  if (!text.includes(String(to))) return;
  const from = performance.now();
  pill.classList.add("counting");
  const step = (): void => {
    const k = Math.min(1, (performance.now() - from) / 450);
    // 그사이 사거나 나가면 창이 새로 그려져 이 알약은 버려진다
    num.textContent = k < 1 ? text.replace(String(to), String(Math.round(to - earned * (1 - k) ** 2))) : text;
    if (k < 1 && pill.isConnected) requestAnimationFrame(step);
    else pill.classList.remove("counting");
  };
  step();
}

const COLOR_WORD: Record<MatchColor, string> = { red: "빨강", blue: "파랑", yellow: "노랑", green: "초록" };

/** 갈림길 이름 */
const FORK_NAME: Record<ForkId, string> = { crowd: "붐비는 길", pact: "대가를 치르는 길", pass: "곧장 가기" };

/** 지금 스테이지에 걸려 있는 갈림길 */
const forkNow = (): ForkId | null => (run?.fork && run.stageIndex < run.fork.until ? run.fork.id : null);

/** 대장을 쓰러뜨린 뒤의 갈림길: 셋 중 하나를 고르고 정비 상점으로 */
function renderFork(): void {
  if (!run || !g) return;
  screen = "shop";
  const gg = g;
  const up = pactWeapon(gg);
  const crowd = crowdCard();
  const stages = RULES.fork.stages;
  // 갈림길은 다섯 스테이지를 바꾸고 되돌릴 수 없다. 레벨업 카드와 같은 자리에 뜨므로 앞 화면 더블클릭의
  // 두 번째 클릭이 길을 골랐다: 뜨고 잠깐은 받지 않는다
  const shownAt = performance.now();
  const card = (id: ForkId, i: number, ic: HTMLElement | null, body: string, gain: string): HTMLButtonElement => {
    const b = button("", () => {
      if (performance.now() - shownAt < 400) return;
      const got = takeFork(gg, id);
      run!.forked = [...(run!.forked ?? []), run!.stageIndex];
      run!.fork = id === "pass" ? undefined : { id, until: run!.stageIndex + 1 + stages };
      if (id === "pact") run!.tookPact = true;
      sfx.forkPick(i);
      if (got.weapon) checkAchievements();
      if (auto) dbg.log.push(`갈림길 s${run!.stageIndex + 1} ${FORK_NAME[id]}`);
      endStage();
    }, "card");
    b.dataset.key = String(i + 1);
    b.dataset.fork = id;
    b.dataset.kind = `fork-${id}`;
    b.append(cardHead(ic, FORK_NAME[id]), el("strong", "", gain), el("span", "", body));
    return b;
  };
  const weapon = up ? gg.weapons.find((w) => w.def.id === up)! : null;
  show([
    el("p", "eyebrow", `STAGE ${run.stageIndex + 1} CLEAR!`),
    el("h2", "", "갈림길"),
    el("p", "lede", `고른 길은 다음 ${stages}스테이지 동안 이어진다`),
    row([
      card("crowd", 0, icon("fork_crowd"), `방울이 ${crowd.more}% 더 자주 몰려오고, 받는 피해 +${crowd.hurt}%`, `골드 +${crowd.gold}%`),
      card("pact", 1, icon("fork_pact"), `최대 체력이 ${Math.round((1 - RULES.fork.pact.hpMul) * 100)}% 준다`, weapon ? `${weaponName(weapon.def.id)} +1단계` : `골드 +${RULES.fork.pact.gold}`),
      card("pass", 2, icon("fork_pass"), "아무것도 바뀌지 않는다", "지금 그대로"),
    ], "cards fork-cards"),
  ], "panel shop fork");
  // 대가를 치르는 길이 올려 줄 무기를 그림으로도 알려 준다
  const boost = weapon ? icon(weapon.def.id) : null;
  if (boost) document.querySelector('button[data-fork="pact"] strong')?.prepend(boost);
  sfx.forkOpen();
  // 실수로 고르지 않게 처음 초점은 '곧장 가기'
  document.querySelector<HTMLElement>('button[data-fork="pass"]')?.focus({ preventScroll: true });
}

const PREP_NAME: Record<PrepId, string> = { lunch: "든든한 도시락", bombs: "색 폭탄 꾸러미", crown: "왕관 내기" };

/** 14스테이지를 깬 뒤, 무지개 대왕 앞의 마지막 준비: 셋 가운데 하나 */
function renderPrep(): void {
  if (!run || !g) return;
  screen = "shop";
  const L = RULES.lastPrep;
  // 갈림길처럼, 앞 화면 더블클릭의 두 번째 클릭이 고르지 않게 잠깐은 받지 않는다
  const shownAt = performance.now();
  const card = (id: PrepId, i: number, ic: string, gain: string, body: string): HTMLButtonElement => {
    const b = button("", () => {
      if (performance.now() - shownAt < 400) return;
      run!.prep = id;
      sfx.forkPick(i);
      if (auto) dbg.log.push(`마지막 준비 ${PREP_NAME[id]}`);
      endStage();
    }, "card");
    b.dataset.key = String(i + 1);
    b.dataset.prep = id;
    b.dataset.kind = "prep";
    b.append(cardHead(icon(ic), PREP_NAME[id]), el("strong", "", gain), el("span", "", body));
    return b;
  };
  show([
    el("p", "eyebrow", `STAGE ${run.stageIndex + 1} CLEAR!`),
    el("h2", "", "마지막 준비"),
    el("p", "lede", "다음은 무지개 대왕이다. 하나를 골라 가져간다"),
    row([
      card("lunch", 0, "heal", `최대 체력 +${Math.round((L.lunch.hpMul - 1) * 100)}%`, "체력을 가득 채우고 시작한다"),
      card("bombs", 1, "burst_bombs", `${L.bombs.every}초마다 색 폭탄`, "대왕전 내내 곁에 색 폭탄이 놓인다"),
      card("crown", 2, "gold", `이기면 코인 +${L.crown.coins}`, `대왕 체력이 ${Math.round((L.crown.bossHpMul - 1) * 100)}% 늘어난다`),
    ], "cards fork-cards"),
  ], "panel shop fork");
  sfx.forkOpen();
  document.querySelector<HTMLElement>('button[data-prep="lunch"]')?.focus({ preventScroll: true });
}

/** 정비 상점 앞: 스테이지에서 주운 상자를 하나씩 연다 */
function renderChestScreen(): void {
  if (!run || !g) return;
  screen = "shop";
  saveChests();
  const gg = g;
  const last = isLastStage();
  const n = gg.held.length;
  const icons = row(gg.held.map((k, i) => el("span", `${k === "boss" ? "chest boss" : "chest"}${i === 0 ? " next" : ""}`, `${k === "boss" ? "보스" : "엘리트"} 상자${i === 0 && n > 1 ? " ◀" : ""}`)));
  const open = (): void => {
    const r = openHeldChest(gg);
    if (!r) return;
    checkAchievements();
    if (r.evolved.length > 0) sfx.evolve();
    else sfx.chest();
    const parts = [...r.evolved.map((id) => `${ownedName(gg.weapons.find((w) => w.def.id === id)!)} 진화!`), ...r.picked.map(rewardName)];
    chestLog.push(`${r.kind === "boss" ? "보스" : "엘리트"} 상자: ${parts.join(", ") || "체력 회복"}`);
    const labels = [...r.evolved.map((id) => `evo:${id}`), ...r.picked];
    chestIcons.push(labels.length > 0 ? labels : ["heal"]);
    chestFresh = chestLog.length - 1;
    if (auto) dbg.log.push(`상자 s${run!.stageIndex + 1} ${r.kind}: ${[...r.evolved.map((x) => `진화 ${x}`), ...r.picked].join(", ") || "heal"}`);
    // 갈래가 필요한 Lv4 강화는 상자가 창을 남긴다: 다 고른 뒤 이 화면으로 돌아온다
    if (gg.choices.length > 0) {
      afterChoice = renderChestScreen;
      choiceHold = 0;
      saveChests();
      renderChoice();
    } else renderChestScreen();
  };
  show([
    el("p", "eyebrow", `STAGE ${run.stageIndex + 1} CLEAR!`),
    el("h2", "", n > 0 ? `모은 상자 ${n}개` : "받은 보상"),
    // 마지막 상자를 열면 그 자리에서 상자가 튀어 오르며 빛난다 (전에는 상자가 그냥 없어졌다)
    ...(n > 0 ? [icons] : chestFresh >= 0 && chestFresh === chestLog.length - 1 && /^(보스|엘리트) 상자/.test(chestLog[chestFresh]!) ? [row([el("span", `chest opened${chestLog[chestFresh]!.startsWith("보스") ? " boss" : ""}`)])] : []),
    ...(gg.held.length === 0 ? [] : firstNote("@chest", "엘리트와 보스가 떨어뜨린 상자다. 열면 무기와 패시브가 자라고, 조건이 맞으면 진화한다")),
    ...chestLog.map((t, i) => {
      // 방금 연 상자의 보상은 튀어나오며 방울이 솟는다 (진화는 금색)
      const p = el("p", `lede reward${i === chestFresh ? " reward-new" : ""}${t.includes("진화!") ? " reward-evo" : ""}`, t);
      // 방금 진화한 무기는 글 위에 크게 세우고 뒤에서 빛살이 돈다. 나머지는 글 앞의 작은 그림
      const got = chestIcons[i] ?? [];
      const stage = i === chestFresh ? el("span", "evo-row") : null;
      for (const x of got) {
        const evo = x.startsWith("evo:");
        const ic = evo ? icon(x.slice(4), true) : rewardIcon(x);
        if (!stage || !ic) continue;
        // 진화가 아니어도 방금 얻은 것은 큰 그림으로 (글 한 줄 앞의 작은 그림 셋으로 지나갔다)
        const pic = el("span", evo ? "evo-pic" : "got-pic");
        pic.append(ic);
        stage.append(pic);
      }
      p.prepend(...(stage ? [] : got).map((x) => (x.startsWith("evo:") ? icon(x.slice(4), true) : rewardIcon(x))).filter((x) => x !== null));
      if (stage && stage.childElementCount > 0) p.prepend(stage);
      if (i === chestFresh) {
        const burst = el("span", "reward-burst");
        for (let k = 0; k < 18; k++) {
          const b = el("i", "");
          b.style.setProperty("--c", ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff"][k % 4]!);
          b.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 320)}px`);
          b.style.setProperty("--dy", `${Math.round(-40 - Math.random() * 110)}px`);
          b.style.setProperty("--d", `${(Math.random() * 0.15).toFixed(2)}s`);
          b.style.setProperty("--s", `${Math.round(8 + Math.random() * 12)}px`);
          burst.append(b);
        }
        p.append(burst);
      }
      return p;
    }),
    row([n > 0 ? button(`상자 열기 (남은 ${n})`, open, "btn", "chest") : button(last ? "결과로" : "정비 상점으로", () => {
      chestAck = true;
      chestFresh = -1;
      delete run!.chests;
      endStage();
    }, "btn", "chest-done")]),
  ], "panel rewards");
}

/** 상점의 도전 카드 줄: 다음 스테이지가 보스가 아니고 스테이지 4 이후일 때만 */
function dareRow(): HTMLElement[] {
  if (!run) return [];
  const next = run.stageIndex + 1;
  if ((!run.endless && next >= CAMPAIGN.length) || next < RULES.dare.fromStage || stageDef(next).clear === "boss") return [];
  const btn = (d: Dare): HTMLButtonElement => {
    const b = button("", () => {
      darePick = darePick === d ? null : d;
      renderShop();
    }, `card dare-card${darePick === d ? " picked" : ""}`);
    b.append(cardHead(icon(d), darePick === d ? "도전 카드 · 골랐음" : "도전 카드"), el("strong", "", DARES[d].name), el("span", "", DARES[d].risk), el("span", "price", DARES[d].reward));
    b.setAttribute("aria-pressed", String(darePick === d));
    return b;
  };
  return [el("p", "small", "다음 스테이지에 도전 카드를 걸 수 있다 (하나만, 안 골라도 된다. 다시 누르면 취소)"), row([btn("tough"), btn("spicy")], "cards dare-cards")];
}

function leaveShop(): void {
  if (!run || !g) return;
  run.carry = carryOf(g);
  run.stageIndex++;
  shop = null;
  beginStage();
}

/** 도감에 새로 들어간 것의 이름 (무기, 진화, 방울) */
function newlyFound(before: SaveData, after: SaveData): string[] {
  const a = knownDex(before);
  const b = knownDex(after);
  return [
    ...b.used.filter((id) => !a.used.includes(id) && WEAPONS[id]).map((id) => weaponName(id)),
    ...after.feats.evolved.filter((id) => !before.feats.evolved.includes(id) && WEAPONS[id]).map((id) => `${weaponName(id)} 진화`),
    ...b.seen.filter((id) => !a.seen.includes(id) && ENEMIES[id]).map((id) => ENEMIES[id]!.name),
  ];
}

/** 판이 도전이면 그 이름 */
const challengeName = (c: DailyChallenge): string => (c.week ? "주간 도전" : "오늘의 도전");
const challengeNow = (week: boolean): DailyChallenge => (week ? weeklyChallenge(weekKey(new Date())) : dailyChallenge(dailyKey(new Date())));

/** 도전 시작. 화면을 띄워 둔 사이 날짜(주)가 바뀌었으면 바로 시작하지 않고 새 조건을 먼저 보여 준다 (전에는 다른 친구로 곧장 시작했다) */
function startDaily(week: boolean, shown: string): void {
  const c = challengeNow(week);
  if (c.date !== shown) {
    g = null; // 끝난 판의 바닥 대신 메뉴 배경
    return renderDaily(week, true);
  }
  if (startRun(c.character, false, { daily: c })) sfx.dailyStart();
}

const clockText = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const dailyRow = (r: DailyRecord, title = r.date.slice(5).replace("-", "/")): HTMLElement => {
  const line = el("div", "daily-row");
  const pic = faceImg(r.character, "cface");
  if (pic) line.append(pic);
  const cell = (ic: UiIcon, text: string): HTMLElement => {
    const s = el("span", "", text);
    s.prepend(uiIcon(ic));
    return s;
  };
  if (r.assist) line.title = "조준 도움 사용";
  line.append(el("strong", "", r.assist ? `${title} · 도움` : title), cell(r.won ? "trophy" : "flag", `클리어 ${r.reached}`), cell("clock", clockText(r.time)), cell("bubble", num(r.pops)));
  return line;
};

/** 주간 도장 [동, 은, 금]의 그림 */
const STAMP_ICON: readonly UiIcon[] = ["bronze", "silver", "gold"];

/** 오늘의 도전에서 받는 것 한 줄: 받았으면 도장처럼 초록 딱지 */
function dailyReward(date: string): HTMLElement {
  const got = save.daily.bonusDate === date;
  const line = el("div", got ? "stamp daily-prize got" : "stamp daily-prize");
  const coins = el("span", "stamp-coin", got ? "받음" : `코인 +${DAILY_BONUS.base}, 넘긴 스테이지마다 +${DAILY_BONUS.perStage}`);
  line.append(uiIcon("coin"), el("strong", "", "1스테이지만 넘겨도 오늘의 코인"), coins);
  return line;
}

function renderDaily(week = false, turned = false): void {
  screen = "select";
  const c = challengeNow(week);
  const pic = faceImg(c.character, "daily-pic");
  const log = (week ? save.weekly : save.daily).history;
  const today = log.find((r) => r.date === c.date);
  const past = log.filter((r) => r.date !== c.date);
  const who = CHAR_NAME[c.character] ?? c.character;
  show([
    el("p", "eyebrow", `${challengeName(c)} · ${c.date}`),
    el("h2", "", week ? `이번 주는 ${who}` : `오늘은 ${who}`),
    ...(turned ? [el("p", "notice", week ? "새 주가 시작됐다. 이번 주의 도전은 이렇다" : "날짜가 바뀌었다. 오늘의 도전은 이렇다")] : []),
    row([
      ...(pic ? [pic] : []),
      row([
        el("p", "lede", `시작 덤 · ${BOONS[c.boon].name}: ${BOONS[c.boon].desc}`),
        ...c.pranks.map((id) => el("p", "lede", `장난 · ${PRANK_TEXT[id].name}: ${PRANK_TEXT[id].desc}`)),
      ], "daily-rules"),
    ], "daily-top"),
    // 도전은 날짜가 캐릭터를 정하니, 아직 열지 않은 친구도 써 볼 수 있다
    ...(save.unlocked.includes(c.character) ? [] : [el("p", "small locked-note", "아직 열지 않은 친구지만 도전에서는 써 볼 수 있다.")]),
    // 무엇을 하면 무엇을 받는지가 먼저, 규칙은 그 아래 작게
    ...(week ? [el("p", "daily-goal", "스테이지를 넘기면 도장과 코인을 받는다"), row(STAMPS.map((s, i) => {
      const got = stampsOf(today) > i;
      const card = el("div", got ? "stamp got" : "stamp");
      const coins = el("span", "stamp-coin", got ? "받음" : `+${s.coins}`);
      if (!got) coins.prepend(uiIcon("coin"));
      card.append(uiIcon(STAMP_ICON[i]!), el("strong", "", s.name), el("span", "", i === 2 ? "15스테이지 완주" : `${s.stage}스테이지 클리어`), coins);
      return card;
    }), "stamp-row")] : [dailyReward(c.date)]),
    el("p", "small", week
      ? "이번 주 내내 같은 판이라 몇 번이든 다시 할 수 있다. 영구 강화는 모두 같고, 도장은 주마다 새로 받는다."
      : "모두가 같은 판, 같은 강화로 한다. 몇 번이든 다시 할 수 있고, 내 판 기록에는 들어가지 않는다."),
    row([
      ...(today ? [dailyRow(today, week ? "이번 주 최고" : "오늘 최고")] : [el("p", "small", week ? "이번 주는 아직 기록이 없다" : "오늘은 아직 기록이 없다")]),
      ...past.map((r) => dailyRow(r)),
    ], `daily-log${today ? " has-today" : ""}`),
    row([button("도전 시작", () => startDaily(week, c.date), "btn", "daily-start"), button("처음으로", () => renderTitle(), "btn ghost", "back")]),
  ], `panel title daily${week ? " weekly" : ""}`);
}

/** 받은 코인이 0에서 올라가는 줄: 창이 뜨고 0.35초 뒤부터 0.6초, 셀 때마다 딸깍. 움직임·효과 줄이기와 자동 판은 바로 끝값 */
const COUNT_WAIT = 350;
const COUNT_SPAN = 600;
/** 쓰러진 판의 코인 칸: 수가 올라가는 동안 동전이 위에서 쏟아진다 (움직임 줄이기면 없다) */
function coinPour(total: number): HTMLElement[] {
  if (botOnly() || stillMenu() || total <= 0) return [];
  const box = el("div", "coin-pour");
  box.setAttribute("aria-hidden", "true");
  for (let k = 0; k < Math.min(18, 6 + Math.floor(total / 12)); k++) {
    const c = el("i");
    c.style.setProperty("--x", `${(k * 37 + 9) % 96}%`);
    c.style.setProperty("--d", `${(COUNT_WAIT / 1000 + ((k * 0.618) % 1) * 0.8).toFixed(2)}s`);
    c.style.setProperty("--r", `${(k % 2 ? 1 : -1) * (200 + k * 23)}deg`);
    box.append(c);
  }
  return [box];
}
function countCoins(total: number, text: (n: number) => string): HTMLElement {
  const quick = botOnly() || stillMenu() || total <= 0;
  const line = el("p", "coins coins-count", text(quick ? total : 0));
  if (quick) return line;
  const t0 = performance.now();
  let shown = 0;
  const tick = (now: number): void => {
    // 다른 화면으로 넘어갔으면 그만 센다 (소리가 따라가지 않게)
    if (!line.isConnected && now - t0 > 100) return;
    const k = Math.min(1, Math.max(0, (now - t0 - COUNT_WAIT) / COUNT_SPAN));
    const n = Math.round(total * (1 - (1 - k) ** 3));
    if (n !== shown) {
      line.textContent = text((shown = n));
      if (k < 1) sfx.tally(k);
    }
    if (k < 1) requestAnimationFrame(tick);
    else {
      sfx.tallyEnd();
      line.classList.add("coins-done");
    }
  };
  requestAnimationFrame(tick);
  return line;
}

/** 방금 끝난 판의 결과 (자동 플레이 점검이 읽는다. 화면 글자에서 뽑으면 결과 화면을 바꿀 때 어긋난다) */
let lastOutcome = { won: false, reached: 0, level: 0 };

/** 오늘의 도전이 끝난 뒤: 그날의 최고 기록과 코인 덤만 남긴다 */
function finishDaily(won: boolean): null {
  if (!run || !g || !run.daily) return null;
  if (!stageClosed) {
    run.popped += g.stats.poppedEnemies;
    addRunStats();
  }
  const out = runOutcome(run.stageIndex, CAMPAIGN.length, won, g.phase === "cleared");
  lastOutcome = { ...out, level: g.player.level };
  const rec: DailyRecord = { date: run.daily.date, reached: out.reached, won: out.won, time: Math.round(run.dex.playSeconds), pops: run.popped, character: run.character, ...(run.assisted ? { assist: true } : {}) };
  const before = save;
  const week = run.daily.week === true;
  const name = challengeName(run.daily);
  const res = botOnly() ? { save, bonus: 0, best: false, gained: [] as number[] } : week ? recordWeekly(save, rec) : { ...recordDaily(save, rec), gained: [] as number[] };
  save = res.save;
  const got = botOnly() ? { save, fresh: [] } : grant(save, {}, dailyKey(new Date()));
  save = got.save;
  if (!botOnly()) writeSave(store, save);
  tellSteam(got.fresh);
  screen = "result";
  const r0 = run;
  const g0 = g;
  const reveal = (): void => {
    show([
      resultHead(rec.character, `${name} · ${rec.date}`, rec.won ? "방울 나라를 지켰다!" : "GAME OVER", rec.won),
      row([
        stat("level", "레벨", g0.player.level),
        stat("flag", "클리어", `${rec.reached}/${CAMPAIGN.length}`),
        stat("clock", "걸린 시간", clockText(rec.time)),
        stat("bubble", "터뜨린 방울", num(rec.pops)),
      ], "stat-row"),
      ...(res.best && rec.reached > 0 ? [el("p", "unlock-new", week ? "이번 주 최고 기록!" : "오늘의 최고 기록!")] : []),
      ...(rec.assist ? [el("p", "small", "조준 도움을 켠 기록")] : []),
      ...(res.gained.length > 0
        ? [row(res.gained.map((i) => {
            const p = el("p", "unlock-new stamp-new", `${STAMPS[i]!.name}을 받았다!`);
            p.prepend(uiIcon(STAMP_ICON[i]!));
            return p;
          }), "row stamp-gain")]
        : []),
      ...(res.bonus > 0 ? [row([countCoins(res.bonus, (n) => `코인 +${n}`), row([...(week ? [] : [el("p", "small", `오늘 첫 완료 덤 ${DAILY_BONUS.base} + 스테이지당 ${DAILY_BONUS.perStage}`)]), el("p", "small", `가진 코인 ${num(save.coins)}`)], "coin-side")], "coin-box")] : []),
      // 이미 받은 날에 다시 하면 왜 코인이 없는지
      ...(!week && res.bonus === 0 && rec.reached > 0 && !botOnly() ? [el("p", "small", "오늘의 코인은 이미 받았다. 기록은 더 좋은 쪽이 남는다")] : []),
      ...storyNodes(r0.story ?? emptyStory(), []),
      ...(desktop && got.fresh.length > 0 ? [el("p", "unlock-new", `업적 달성: ${got.fresh.map(achievementName).join(", ")}`)] : []),
      ...(newlyUnlocked(before, save).length > 0 ? [row(newlyUnlocked(before, save).map((id, i) => unlockedCard(id, i)), "row unlock-row")] : []),
      row([button("다시 도전", () => startDaily(week, rec.date)), button("처음으로", () => renderTitle(), "btn ghost", "back")], "row daily-foot"),
    ], botOnly() ? "panel" : "panel result-in");
    // 도장 셋·업적·새 친구·한마디가 한꺼번에 오면 작은 창에서 넘칠 수 있다
    fitResultScreen();
    if (!botOnly()) {
      if (!rec.won) sfx.dailyDone();
      else if (!ending) sfx.win();
      if (res.gained.length > 0) sfx.stamp(Math.max(...res.gained));
      if (newlyUnlocked(before, save).length > 0) sfx.card();
    }
  };
  const party = rec.won ? endingOf("clear", rec.character, before.wins === 0) : null;
  if (party) playEnding(party, reveal);
  else reveal();
  run = null;
  return null;
}

/** 결과 화면의 머리: 초상과 큰 글자 */
/** 머리 그림 (web/ending.ts). 결과 창이 떠 있는 동안만 움직인다 */
function resultArt(who: string, kind: "clear" | "hard" | "fallen", crowd = true): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.className = kind === "fallen" ? "fallen" : "victory";
  c.setAttribute("aria-hidden", "true");
  const friends = CHAR_ORDER.filter((id) => id !== who && CHARACTERS[id] && isCharacterUnlocked(save, id)).map((id) => ({ id, skin: wearsSkin(id) }));
  const hero = { id: who, skin: wearsSkin(who) };
  const calm = stillMenu();
  const t0 = performance.now();
  let size = "";
  const draw = (now: number): void => {
    if (!c.isConnected && now - t0 > 400) return;
    const box = c.getBoundingClientRect();
    const k = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(box.width * k), Math.round(box.height * k)];
    const next = `${w}x${h}`;
    if (w > 0 && h > 0 && (!calm || next !== size)) {
      if (next !== size) [c.width, c.height] = [w, h];
      size = next;
      const ctx = c.getContext("2d");
      if (ctx && kind === "fallen") {
        // 글이 시작하는 자리(왼쪽 안쪽 여백)를 캔버스 픽셀로. 둘 다 배율(zoom) 전의 값이라 나눠서 옮긴다
        const head = c.parentElement!;
        drawFallen(ctx, hero, (now - t0) / 1000, calm, crowd, (parseFloat(getComputedStyle(head).paddingLeft) / head.clientWidth) * w);
      }
      else if (ctx && kind !== "fallen") drawVictory(ctx, kind, hero, friends, (now - t0) / 1000, calm);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return c;
}
function resultHead(id: string, eyebrow: string, title: string, won: boolean, extra?: HTMLElement, side = "", hard = false, scene = false): HTMLElement {
  const h = el("div", `result-head${won ? " won" : " lost"}`);
  if (won) {
    // 이긴 판: 친구들이 모인 머리 그림, 그 아래 가운데에 큰 제목, 오른쪽에 솜씨 별
    const lead = el("div", "");
    lead.append(el("p", "eyebrow", eyebrow), el("p", "who", `${CHAR_NAME[id] ?? id}${side}`));
    h.append(resultArt(id, hard ? "hard" : "clear"), lead, el("h1", "", title), ...(extra ? [extra] : []));
    return h;
  }
  // 쓰러진 판: 주저앉은 주인공과 둘레에서 놀리는 방울. 새 친구가 열린 창은 그 카드가 주인공이라 초상만 둔다
  const pic = scene ? resultArt(id, "fallen", !extra) : faceImg(id, "result-face");
  if (scene) h.classList.add("scene");
  const words = el("div", "");
  words.append(el("p", "eyebrow", eyebrow), el("h1", "", title), el("p", "who", `${CHAR_NAME[id] ?? id}${side}`));
  if (pic) h.append(pic);
  h.append(words);
  if (extra) h.append(extra);
  return h;
}

/** 효과 줄이기에서 그리지 않는 장식 (고리·선·글자는 무슨 일이 났는지 알려 주므로 남긴다) */
const SHOWY: ReadonlySet<Fx["kind"]> = new Set(["flash", "spark", "star", "bubble", "shard", "coin", "splat", "rays", "burst"]);
/** 메뉴의 움직임을 멈춰 둘 때 (움직임 줄이기, 효과 줄이기) */
const stillMenu = (): boolean => (REDUCED_MOTION?.matches ?? false) || lowEffects(quality, fxMode);
/** 숫자가 from에서 to까지 세어 올라간다. 줄이기 설정이면 바로 끝값 */
function countTo(e: HTMLElement, from: number, to: number, ms: number, wait = 0, text: (n: number) => string = String): void {
  e.textContent = text(stillMenu() ? to : from);
  if (stillMenu() || from === to) return;
  const t0 = performance.now();
  const tick = (now: number): void => {
    if (!e.isConnected && now - t0 > 100) return;
    const k = Math.max(0, Math.min(1, (now - t0 - wait) / ms));
    e.textContent = text(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** 화면에 보이는 수: 세 자리마다 쉼표 (오래 하면 코인·터뜨린 수가 다섯 자리를 넘는다) */
const num = (n: number): string => n.toLocaleString("ko-KR");
/** 결과 화면의 숫자 칸: 세어 올라가고, 신기록이면 금테에 딱지가 찍힌다 */
function countStat(ic: UiIcon, label: string, value: number, by?: number): HTMLElement {
  const c = stat(ic, label, num(value));
  if (!botOnly() && value > 0) countTo(c.querySelector("strong")!, 0, value, Math.min(900, 350 + value * 12), 250, num);
  return markRecord(c, by);
}
/** 신기록이면 금테와 딱지, 전 기록을 넘은 만큼(by)을 수 옆에 */
function markRecord(c: HTMLElement, by?: number): HTMLElement {
  if (by === undefined) return c;
  c.classList.add("record");
  // 넘은 만큼은 딱지 안에: 칸 아래에 두면 다섯 자리 수와 겹친다
  const tag = el("b", "rec-tag", "신기록");
  tag.append(el("small", "by", `+${num(by)}`));
  c.append(tag);
  return c;
}
/** 결과 화면 머리의 솜씨 별: 이번 판에 채운 별은 하나씩 도장처럼 찍힌다 */
function resultStars(id: string, before: number): HTMLElement {
  const now = starCount(save, id);
  const box = el("div", "result-stars");
  const line = starRow(now);
  [...line.children].forEach((s, k) => {
    if (k < before || k >= now) return;
    s.classList.add("fresh");
    (s as HTMLElement).style.setProperty("--k", String(k - before));
  });
  box.append(line);
  if (now > before) box.append(el("span", "", `솜씨 별 +${now - before}`));
  return box;
}

/** 결과 화면의 '이번 판 한마디'와 접어 둔 무기별 기여 막대 */
function storyNodes(story: RunStory, firsts: string[]): HTMLElement[] {
  const lines = storyLines(story, firsts);
  const list = contributions(story);
  const out: HTMLElement[] = [];
  if (lines.length > 0) {
    const box = el("div", "story");
    box.append(el("strong", "", "이번 판 한마디"), ...lines.map((t) => el("span", "", t)));
    out.push(box);
  }
  if (list.length > 0) {
    const d = el("details", "contrib");
    d.append(el("summary", "", "무기마다 맞힌 방울"));
    const max = list[0]!.hits;
    for (const c of list) {
      const bar = el("span", "tbar");
      bar.style.setProperty("--p", `${Math.round((100 * c.hits) / max)}%`);
      d.append(row([el("span", "", c.name), bar, el("span", "n", String(c.hits))], "contrib-row"));
    }
    out.push(d);
  }
  return out;
}

/** 지금 띄우고 있는 첫 안내 (같은 화면을 다시 그려도 남게): 키 → 판·스테이지 */
const firstOpen: Partial<Record<FirstKey, string>> = {};
/** 카드 창의 안내는 그 레벨에서만, 나머지는 그 스테이지 동안 */
const firstKey = (key: FirstKey): string => `${save.runs}:${run?.stageIndex}${key === "@levelup" || key === "@reroll" || key === "@prism" ? `:${g?.choices[0]?.level}` : ""}`;
/** 처음 만나는 순간이면 true. 그때 본 것으로 적는다 */
function firstTime(key: FirstKey): boolean {
  if (botOnly() || !run || run.dev) return false;
  const here = firstKey(key);
  if (firstOpen[key] === here) return true;
  if (!wantsFirst(save, key)) return false;
  firstOpen[key] = here;
  save = markGuide(save, key);
  writeSave(store, save);
  return true;
}
/** 첫 안내 한 줄: 전구 그림을 앞에 */
function noteLine(text: string, pad = ""): HTMLElement {
  const p = el("p", "notice first");
  p.append(uiIcon("guide"), ...(pad ? byInput(text, pad) : [el("span", "", text)]));
  return p;
}
const firstNote = (key: FirstKey, text: string, pad = ""): HTMLElement[] => (firstTime(key) ? [noteLine(text, pad)] : []);

/** 첫 판들의 도움말 상자 */
function tipBox(...text: HTMLElement[]): HTMLElement {
  const box = el("div", "story");
  box.append(el("strong", "", "다음엔 이렇게"), ...text);
  return box;
}

/* ───────────────────────── 완주의 순간 ───────────────────────── */
/** 결과 창 앞의 축하 장면. 끝나면(over) 결과 창 뒤의 배경으로 남고, 결과 화면을 떠나면 없앤다 */
let ending: Ending | null = null;
let endingNext: (() => void) | null = null;
/** 마지막 방울을 터뜨리던 연타에 바로 넘어가지 않게 잠깐은 받지 않는다 (s) */
const ENDING_GUARD = 0.6;

function endingOf(kind: EndingKind, who: string, first: boolean, stage = 0, crown = 0): Ending | null {
  if (botOnly()) return null;
  const say = (text: string): string => (currentLang() === "en" ? translate(text) : text);
  const all = Object.keys(CHARACTERS).length;
  const friends = CHAR_ORDER.filter((id) => id !== who && CHARACTERS[id] && isCharacterUnlocked(save, id)).map((id) => ({ id, skin: wearsSkin(id) }));
  const n = friends.length + 1;
  return {
    kind,
    t: 0,
    span: stillMenu() ? 2.6 : first ? 4 : 3,
    hero: { id: who, skin: wearsSkin(who) },
    friends,
    title: kind === "hard" ? "HARD CLEAR!" : kind === "endless" ? `STAGE ${stage}!` : "ALL CLEAR!",
    line: say(kind === "endless" ? "끝없는 밤 신기록!" : kind === "hard" ? (first ? "첫 하드 완주! 매운 밤도 이겨 냈다" : "매운 밤을 또 이겨 냈다") : first ? "첫 완주! 방울 나라에 아침이 왔다" : "방울 나라에 또 아침이 왔다"),
    count: say(n >= all ? "스무 친구가 모두 모였다!" : `함께한 친구 ${n} / ${all}`),
    bonus: crown > 0 ? say(`왕관 내기 성공! 코인 +${crown}`) : "",
    hint: say("아무 키나 누르면 넘어간다"),
    over: false,
  };
}
function playEnding(e: Ending, next: () => void): void {
  ending = e;
  endingNext = next;
  fx = [];
  banner = null;
  overlay.hidden = true;
  overlay.replaceChildren();
  document.body.classList.remove("menu");
  sfx.win();
}
/** 장면을 끝내고 결과 창을 연다 */
function closeEnding(): void {
  if (!ending || ending.over) return;
  ending.over = true;
  const next = endingNext;
  endingNext = null;
  next?.();
}
const endingOn = (): boolean => ending !== null && !ending.over;
for (const kind of ["keydown", "pointerdown"] as const)
  addEventListener(kind, (e) => {
    if (!endingOn()) return;
    // 결과 창의 단추까지 눌리지 않게 여기서 끝낸다
    e.preventDefault();
    e.stopImmediatePropagation();
    if ((e as KeyboardEvent).repeat || ending!.t < ENDING_GUARD) return;
    unlock();
    closeEnding();
  }, { capture: true });

function finishRun(won: boolean): RunNews | null {
  if (!run || !g) return null;
  // 죽거나 완주하거나 그만두면 이어 할 판도 없다
  liveOn = false;
  if (!run.dev && !botOnly()) dropResume();
  // 점검 함수를 쓴 판(?dev)은 도전 기록에도 남기지 않는다
  if (run.daily && !run.dev) return finishDaily(won);
  // 스테이지 기록은 한 번만 더한다 (클리어 뒤에는 endStage가 이미 더했을 수 있다)
  if (!stageClosed) {
    run.popped += g.stats.poppedEnemies;
    addRunStats();
  }
  noteDex();
  // 클리어 연출 중에 판을 접어도 방금 깬 스테이지는 센다
  const endless = run.endless === true;
  const out = runOutcome(run.stageIndex, endless ? Infinity : CAMPAIGN.length, won, g.phase === "cleared");
  lastOutcome = { ...out, level: g.player.level };
  const reached = out.reached;
  won = out.won;
  // 남은 인게임 골드도 코인으로 바뀐다 (완주·실패 모두)
  const goldLeft = g.player.gold;
  const beforeRun = save;
  const rc = runCoins(Math.min(reached, CAMPAIGN.length), run.popped, goldLeft);
  const ec = endless ? endlessCoins(reached, run.popped, goldLeft) : null;
  const coins0 = ec ? ec.total : rc.total;
  // 왕관 내기: 더 단단한 대왕을 이겼을 때만 (하드·장난 배율은 걸지 않는다)
  const crownCoins = won && !endless && run.prep === "crown" ? RULES.lastPrep.crown.coins : 0;
  const coins = Math.round((run.hard ? hardCoins(coins0) : coins0) * prankCoinMul(run.pranks ?? [])) + crownCoins;
  let fresh: string[] = [];
  let achievedNow: string[] = [];
  let gift = 0;
  let early = 0;
  let cheer = 0;
  let prankPay: { count: number; coins: number }[] = [];
  let extras = { weapons: [] as string[], hard: false, endless: false };
  // 이번 판에 도감에 새로 들어간 것
  let found: string[] = [];
  /** 이번 판에 깬 내 기록: 숫자 칸 → 전 기록을 넘은 만큼. 결과 화면이 그 칸에 딱지를 붙인다 */
  const broken = new Map<string, number>();
  if (!run.dev) {
    const before = save;
    if (before.runs > 0) {
      const was = before.characters[run.character];
      const beat = (key: string, now: number, prev: number): void => void (now > prev && broken.set(key, now - prev));
      beat("reached", reached, (endless ? was?.endlessBest : was?.bestStage) ?? 0);
      beat("chain", run.bestChain, before.bests.maxChain ?? 0);
      beat("popped", run.popped, before.bests.poppedEnemies ?? 0);
      beat("three", run.threeCushions, before.bests.threeCushions ?? 0);
    }
    prankPay = prankReward(save, { character: run.character, won, endless, pranks: run.pranks?.length ?? 0 });
    gift = botOnly() ? 0 : firstRunGift(save, run.character, coins);
    early = botOnly() ? 0 : earlyBonus(save, { reached, poppedEnemies: run.popped, endless });
    cheer = botOnly() ? 0 : cheerCoins(save, { reached, won, poppedEnemies: run.popped, endless }, coins + gift + early);
    save = recordRun(save, {
      character: run.character,
      reached,
      won,
      coins,
      ...tallyResult(run),
      build: g.weapons.map((w) => `${w.def.id}:${w.level.lv}:${w.level.branch ?? ""}`),
      hard: run.hard,
      endless,
      pranks: run.pranks?.length ?? 0,
      prankIds: run.pranks ?? [],
      firstGift: !botOnly(),
      ...(botOnly() ? {} : { dex: run.dex }),
      ...(botOnly() ? {} : (({ elites, level, missions, noHit, boss, evolved, evoBranches }) => ({ elites, level, missions, noHit, boss, evolved, evoBranches }))(liveFeats(true))),
    });
    const got = botOnly() ? { save, fresh: [] } : grant(save, {}, dailyKey(new Date()));
    save = got.save;
    achievedNow = got.fresh;
    writeSave(store, save);
    fresh = newlyUnlocked(before, save);
    newFriends = [...fresh, ...newFriends];
    if (!botOnly()) found = newlyFound(before, save);
    // 스팀 업적 (데스크톱판만). 완주·해금도 업적 목록(achievements.ts)에서 함께 판정한다
    tellSteam(achievedNow);
    extras = newlyUnlockedExtras(before, save);
  }
  screen = "result";
  const rookie = !run.dev && beforeRun.runs < 3 && reached < 2;
  // 이 판에서 처음 해낸 것 (세이브에 적기 전과 견준다)
  const firsts = run.dev ? [] : [...(won && beforeRun.wins === 0 ? ["15스테이지를 완주했다"] : []), ...(reached >= 5 && beforeRun.bestStage < 5 ? ["솜사탕 거인을 쓰러뜨렸다"] : []), ...(reached >= 10 && beforeRun.bestStage < 10 ? ["보름달 방울을 쓰러뜨렸다"] : [])];
  const r0 = run;
  const g0 = g;
  // 첫걸음이 남은 처음 판들: 받은 것과 다음에 누를 것이 먼저 보이게, 나머지는 작은 글로 모은다 (일곱 줄이 같은 크기라 무엇부터 읽을지 몰랐다)
  const simple = !r0.dev && (beforeRun.runs < 3 || stepsLeft(save).length > 0);
  // 받은 코인은 한 수로. 선물·첫걸음까지 모두 더한 값이라 '코인 +0' 옆에 '첫걸음 +30'이 따로 놓이지 않는다
  const gotAll = save.coins - beforeRun.coins;
  const stepCoins = FIRST_STEPS.filter((x) => save.firstSteps?.includes(x.id) && !beforeRun.firstSteps?.includes(x.id)).reduce((a, x) => a + x.coins, 0);
  const reveal = (): void => {
    // 코인은 0에서 세어 올라간다 (결과 창이 멈춘 그림 같았다). 자동 판은 바로 최종 값.
    const coinLine = el("p", "coins coins-count", "시험 판이라 기록과 코인에 넣지 않았다");
    const played = r0.character;
    // 최고 기록형 목표에 보일 이번 판의 값
    const runValues = { ...r0.extras, level: g0.player.level, maxChain: r0.bestChain, poppedEnemies: r0.popped, cushionPops: r0.cushionPops, threeCushions: r0.threeCushions, weaponHits: r0.weaponHits ?? 0, weaponFires: r0.weaponFires ?? 0, reached, ...(endless ? { endless: reached } : {}) };
    const hard = r0.hard === true;
    const pranks = r0.pranks ?? [];
    const foundLine = found.length > 0 ? [newsLine(uiIcon("guide"), `도감에 새로: ${found.slice(0, 3).join(", ")}${found.length > 3 ? ` 외 ${found.length - 3}개` : ""}`)] : [];
    // 받은 코인: 큰 알약 하나. 내역은 접어 둔다
    const targets = r0.dev || simple ? [] : nextTargets(beforeRun, save, played, runValues, weekKey(new Date()));
    const friend = r0.dev ? [] : nextFriendCard(beforeRun, targets.find((t) => t.kind === "unlock")?.eta);
    // 친구 카드가 있으면 목표 줄에서 친구를 빼고, 친구가 다 모였으면 목표들이 그 자리에 온다
    const goals = targetBox(friend.length > 0 ? targets.filter((t) => t.kind !== "unlock") : targets, played);
    const parts: [string, number][] = [[`이번 판 ${coins - crownCoins}`, coins - crownCoins], [`왕관 내기 +${crownCoins}`, crownCoins], [`첫 판 선물 ${gift}`, gift], [`첫걸음 ${stepCoins}`, stepCoins], [`처음 몇 판 덤 ${early}`, early], [`응원 ${cheer}`, cheer], ...prankPay.map((r): [string, number] => [`장난 ${r.count}개 완주 보상 +${r.coins}`, r.coins])];
    const more = gotAll - parts.reduce((a, [, n]) => a + n, 0);
    if (more > 0) parts.push([`그 밖의 보상 ${more}`, more]);
    const listed = parts.filter(([, n]) => n > 0);
    const detail = el("p", "small coin-parts");
    detail.append(...listed.map(([t]) => el("span", "", t)));
    const firstCoins = [row([
      row([
        gotAll === gift && gift > 0 ? countCoins(gift, (n) => `첫 판 선물 +${n} 코인`) : countCoins(gotAll, (n) => `받은 코인 +${num(n)}`),
        // 내기로 더 받은 것은 접지 않는다
        ...(crownCoins > 0 ? [el("p", "small", `왕관 내기 +${crownCoins}`)] : []),
        el("p", "small", nextUpgradeText(played)),
        ...(!won && fresh.length === 0 ? coinPour(gotAll) : []),
      ], "coin-box"),
      ...(friend.length > 0 ? friend : goals),
    ], "result-coins")];
    // 그 한 수가 어디서 왔나: 스테이지 보상(뒤 스테이지일수록 큼) · 완주 덤 · 남은 골드(깊이 간 만큼 비율이 오름)
    const source = coins === 0 || simple ? [] : ec ? [`코인 내역: 15스테이지까지 ${ec.fromStages}`, ...(ec.fromExtra > 0 ? [`그 뒤 ${ec.fromExtra} (상한 ${ENDLESS.extraCap})`] : [])] : [`코인 내역: 스테이지 보상 ${rc.fromStages}`, ...(rc.fromWin > 0 ? [`완주 덤 ${rc.fromWin}`] : []), ...(rc.fromPops > 0 ? [`터뜨린 방울 ${rc.fromPops}`] : []), ...(rc.fromGold > 0 ? [`남은 골드 ${Math.floor(goldLeft)} → ${rc.fromGold}`] : []), ...(r0.hard ? [`하드 ×${RULES.hard.coinMul}`] : [])];
    const story = rookie ? [] : storyNodes(r0.story ?? emptyStory(), firsts);
    // 받은 코인과 다음에 만날 친구만 크게. 나머지는 접어 둔다 (작은 글 여섯 줄이 같은 무게로 늘어섰고, 그 뒤의 판들은 왼쪽 상자가 비었다)
    const night = endless && !r0.dev ? endlessNight(played, beforeRun.characters[played]?.endlessBest ?? 0, reached) : null;
    const fold = el("details", "contrib");
    fold.append(
      el("summary", "", "이번 판 자세히"),
      ...(listed.length > 1 ? [detail] : []),
      ...(source.length > 0 ? [el("p", "small", source.join(" · "))] : []),
      ...(pranks.length > 0 ? [el("p", "small", `장난 ${pranks.length}개 · 코인 ×${prankCoinMul(pranks)}`)] : []),
      ...(night?.more ?? []),
      ...bundle([...nextStepLine(), ...(simple ? stepNews(beforeRun, save) : []), ...foundLine], "result-more"),
      ...story.filter((x) => x.tagName === "DETAILS").flatMap((x) => [...x.querySelectorAll<HTMLElement>(".contrib-row")]),
    );
    show([
      resultHead(played, `${r0.hard ? "HARD · " : ""}${endless ? "끝없는 밤 · " : ""}${won ? "ALL CLEAR · 15스테이지 완주" : `STAGE ${r0.stageIndex + 1}에서 쓰러짐`}`, won ? "방울 나라를 지켰다!" : endless ? `STAGE ${reached} 돌파` : "GAME OVER", won, !r0.dev && starCount(save, played) > 0 ? resultStars(played, starCount(beforeRun, played)) : undefined, g0.player.cardRerolls < RULES.cards.rerolls ? ` · 카드 다시 뽑기 ${RULES.cards.rerolls - g0.player.cardRerolls}번` : "", r0.hard === true, fresh.length === 0 && !farNight),
      row([
        countStat("level", "레벨", g0.player.level),
        markRecord(stat("flag", "클리어", `${reached}${endless ? "" : `/${CAMPAIGN.length}`}`), broken.get("reached")),
        countStat("bubble", "터뜨린 방울", r0.popped, broken.get("popped")),
        ...(r0.bestChain > 0 ? [countStat("chain", "가장 긴 연쇄", r0.bestChain, broken.get("chain")), ...(g0.ball && !(simple && r0.cushionPops === 0) ? [countStat("bank", "쿠션 팡", r0.cushionPops), countStat("bank", "3쿠션 이상", r0.threeCushions, broken.get("three"))] : [])] : []),
      ], "stat-row"),
      // 새 친구가 가장 큰 소식이라 숫자 바로 아래. 여럿이 한꺼번에 열리면 옆으로 놓는다
      ...(fresh.length > 0 ? [row(fresh.map((id, i) => unlockedCard(id, i)), "row unlock-row")] : []),
      // 넓은 화면에서는 두 칸: 왼쪽에 이번 판의 소식, 오른쪽에 코인과 다음 목표 (다 한 줄씩 쌓여 무엇이 중요한지 안 보였다)
      ...(r0.dev ? [coinLine] : firstCoins),
      ...bundle([
        // 알림은 같은 종류끼리 한 줄로, 해금(무기·모드) → 친구 미션 → 업적 순서. 겹쳐도 한 화면 안팎에 든다
        ...weaponNews(extras.weapons),
        ...modeNews([
          ...(extras.hard ? ["HARD MODE"] : []),
          ...(extras.endless ? ["끝없는 밤"] : []),
          ...(!r0.dev && !isWeeklyUnlocked(beforeRun) && isWeeklyUnlocked(save) ? ["주간 도전"] : []),
        ]),
        ...questNews(beforeRun, save, r0.character),
        ...(simple ? [] : stepNews(beforeRun, save)),
        ...(desktop ? achievementNews(achievedNow) : []),
        // 처음 몇 판에 일찍 쓰러지면 숫자 이야기 대신 다음에 해 볼 것 하나
        ...(rookie ? [tipBox(...(COARSE ? [el("span", "", rookieTip(r0.thrown ?? 0, r0.popped, "touch"))] : byInput(rookieTip(r0.thrown ?? 0, r0.popped, "key"), rookieTip(r0.thrown ?? 0, r0.popped, "pad"))))] : story.filter((x) => x.tagName !== "DETAILS" && (simple || firsts.length > 0))),
        ...(night?.big ?? []),
      ], "result-news"),
      fold,
      // 다음 목표와 단추는 한 덩이로 아래에 붙는다
      row([
        ...(friend.length > 0 ? goals : []),
        resultButtons(played, hard, r0.dev === true, fresh.length > 0, endless, pranks, !r0.dev && beforeRun.runs < 3),
      ], "result-foot"),
    ], botOnly() ? "panel" : `panel result-in result-cols${won ? " result-won" : ""}${r0.dev ? "" : " result-first"}`);
    fitResultScreen();
    if (document.activeElement?.classList.contains("news-more")) [...overlay.querySelectorAll<HTMLButtonElement>("button:not(.news-more):not(:disabled)")][0]?.focus({ preventScroll: true });
    if (!botOnly()) {
      // 축하 장면이 있었으면 거기서 이미 울렸다
      if (won && !ending) sfx.win();
      else if (fresh.length > 0 || extras.weapons.length > 0 || extras.hard) sfx.unlock();
      // 솜씨 별을 새로 채웠으면 반짝, 아니면 도감 새 항목에 조용한 두 방울 (둘 다 조금 늦게 난다)
      if (!r0.dev && (starCount(save, played) > starCount(beforeRun, played) || (endless && newMilestone(beforeRun.characters[played]?.endlessBest ?? 0, reached) !== null))) sfx.star();
      else if (found.length > 0) sfx.found();
      if (fresh.length > 0) sfx.card();
    }
    // 완주하면 패널 위로 색 방울이 솟는다 (결과 창이 멈춘 그림 같았다)
    if (won && !botOnly()) {
      const panel = overlay.querySelector(".panel");
      const burst = el("div", "result-burst");
      const cols = ["#ff7ac3", "#ffe14d", "#7ee8ff", "#3ddc84", "#ff8f5a"];
      for (let k = 0; k < 26; k++) {
        const b = el("i", "");
        b.style.setProperty("--x", `${Math.round(Math.random() * 100)}%`);
        b.style.setProperty("--s", `${Math.round(10 + Math.random() * 22)}px`);
        b.style.setProperty("--d", `${(Math.random() * 1.6).toFixed(2)}s`);
        b.style.setProperty("--t", `${(2.2 + Math.random() * 1.8).toFixed(2)}s`);
        b.style.setProperty("--c", cols[k % cols.length]!);
        burst.append(b);
      }
      panel?.prepend(burst);
    }
  };
  // 여기까지 오면 기록과 코인은 저장되어 있다: 완주면 축하 장면을 먼저 보이고 결과 창을 연다 (도중에 닫아도 잃는 것이 없다)
  const farNight = endless && g.player.dead && reached >= CAMPAIGN.length && reached > (beforeRun.characters[run.character]?.endlessBest ?? 0);
  const party = won ? endingOf(run.hard ? "hard" : "clear", run.character, (run.hard ? beforeRun.hardWins : beforeRun.wins) === 0, 0, crownCoins) : farNight ? endingOf("endless", run.character, false, reached) : null;
  if (party) playEnding(party, reveal);
  else reveal();
  run = null;
  return { gift, unlocked: fresh.map((id) => CHAR_NAME[id] ?? id), weapons: extras.weapons.map(weaponName), achieved: desktop ? achievedNow.map(achievementName) : [] };
}

/** 새로 열린 캐릭터: 초상이 튀어나오는 카드 (글 한 줄로만 지나가지 않게) */
function unlockedCard(id: string, nth = 0): HTMLElement {
  const c = el("div", "unlock-card");
  c.style.setProperty("--nth", `${nth * 0.18}s`);
  const pic = faceImg(id, "unlock-face");
  if (pic) {
    // 물음표 카드가 커졌다가 휙 뒤집히며 새 친구 얼굴이 나온다. 결과 창의 단추는 그동안에도 눌린다 (기다리게 하지 않는다)
    const bits = Array.from({ length: 12 }, (_, k) => {
      const b = el("i", "unlock-bit");
      const a = (k / 12) * Math.PI * 2 + 0.2;
      b.style.setProperty("--dx", `${Math.round(Math.cos(a) * (k % 2 ? 92 : 122))}px`);
      b.style.setProperty("--dy", `${Math.round(Math.sin(a) * (k % 2 ? 72 : 96))}px`);
      b.style.setProperty("--c", ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff"][k % 4]!);
      return b;
    });
    const back = el("span", "unlock-back", "?");
    back.setAttribute("aria-hidden", "true");
    c.append(row([...bits, pic, back], "unlock-pic"));
  }
  c.append(el("p", "unlock-new", `새로 열림: ${CHAR_NAME[id] ?? id}`));
  return c;
}

/** 줄 묶음. 빈 묶음은 만들지 않는다 */
function bundle(children: HTMLElement[], cls: string): HTMLElement[] {
  return children.length > 0 ? [row(children, cls)] : [];
}

function row(children: HTMLElement[], cls = "row"): HTMLElement {
  const r = el("div", cls);
  for (const c of children) r.append(c);
  return r;
}

/** 게임 제목 (제목 화면·탭 이름). 한국어 "팡클럽", 영어 "Pop Club Survivors". 바꿀 때는 여기와 web/index.html의 <title>·aria-label을 함께 바꾼다 */
const GAME_TITLE = "팡클럽";

/** 제목 글자: 글자마다 사탕색을 돌려 칠하고 조금씩 기울인다 (방울 아케이드 간판) */
function logoEl(text: string, sub = ""): HTMLElement {
  const h = el("h1", "logo");
  h.setAttribute("aria-label", sub ? `${text} ${sub}` : text);
  const cols = ["#ff7ac3", "#ffe14d", "#7ee8ff", "#3ddc84", "#ff8f5a"];
  let k = 0;
  for (const ch of text) {
    const s = el("span", "", ch);
    if (ch.trim()) {
      s.style.color = cols[k % cols.length]!;
      s.dataset.c = ch;
      s.style.setProperty("--side", ["#a3277a", "#b85f08", "#1f63b4", "#0f7a56", "#a63c12"][k % cols.length]!);
      s.style.setProperty("--tilt", `${k % 2 ? 4 : -4}deg`);
      s.style.setProperty("--d", `${k * 0.12}s`);
      k++;
    } else s.style.width = "0.3em";
    h.append(s);
  }
  // 영어 제목의 둘째 줄: 작게, 첫 줄 'p'의 꼬리 오른쪽에 끼운다 (스토어 로고와 같은 모양, tools/build-store.mjs)
  if (sub) {
    const low = el("span", "logo-sub");
    [...sub].forEach((ch, i) => {
      const s = el("b", "", ch);
      s.style.setProperty("--tilt", `${i % 2 ? 2 : -2}deg`);
      low.append(s);
    });
    h.append(low);
    h.classList.add("two");
  }
  return h;
}

/* ───────────────────────── 화면들 ───────────────────────── */

const dexUi: DexUi = {
  el,
  button,
  row,
  show,
  charName: (id) => CHAR_NAME[id] ?? CHARACTERS[id]?.name ?? id,
  starRow,
  charTitle: (text, crowned) => {
    const e = el("strong", "", text);
    if (crowned) e.append(crown());
    return e;
  },
  faceFilter: (id) => face(id)?.style.filter ?? "",
  stats: (id) => {
    const s = CHARACTERS[id]!.stats;
    const extra = statExtras(s);
    return [`체력 ${s.max_hp} · 방어 ${s.armor} · 속도 ${Math.round(s.move_speed * 100)}%`, ...(extra ? [extra] : [])].join(" · ");
  },
  condition: (id) => UNLOCKS.characters[id]?.text ?? "",
  lockText: (id) => {
    const rule = UNLOCKS.characters[id];
    if (!rule) return "";
    const sorted = [...rule.any].sort((x, y) => conditionProgress(save, y) - conditionProgress(save, x));
    // 괄호로 감싸지 않는다: 영어로 옮길 때 " · "로 나눠 조각마다 옮긴다
    return [rule.text, ...sorted.map(conditionText)].join(" · ");
  },
  order: CHAR_ORDER,
  // 요령은 첫 판 길잡이와 같은 글. 카드에는 이름이 있으니 앞의 "이름: "은 뗀다
  tip: (id) => (currentLang() === "en" ? translate(CHAR_GUIDE[id] ?? "") : (CHAR_GUIDE[id] ?? "")).replace(/^[^:]+: /, "").replace(/^[a-z]/, (c) => c.toUpperCase()),
  back: () => renderTitle(),
};
function openDex(): void {
  screen = "dex";
  if (dexHasNews(save)) {
    save = markDexViewed(save);
    writeSave(store, save);
  }
  openDexSeen(save);
  showFreshTab();
  renderDex(dexUi, save);
}

// 끝없는 밤의 캐릭터 선택 화면에서는 메뉴 배경을 밤 그림으로 바꾼다
let nightMenu = false;
/**
 * 개발용 단추(스테이지 시험·테스트 설정)를 보일지: 주소에 ?dev, 또는 설정 맨 아래의 '개발자 도구'를 켠 경우.
 * 데스크톱판은 --dev 인자나 POP_DEV 환경 변수로 켠다 (desktop/main.cjs가 ?dev로 넘긴다).
 */
const DEV_KEY = "pop-club-survivors-dev";
const devByUrl = typeof location !== "undefined" && new URLSearchParams(location.search).has("dev");
let devTools = ((): boolean => {
  try {
    return devByUrl || localStorage.getItem(DEV_KEY) === "on";
  } catch {
    return devByUrl;
  }
})();
function setDevTools(on: boolean): void {
  devTools = on;
  try {
    localStorage.setItem(DEV_KEY, on ? "on" : "off");
  } catch {
    // 기억하지 못해도 지금은 적용된다
  }
}

/**
 * 제목의 '새로' 딱지: 새로 열렸는데 아직 눌러 보지 않은 단추. 눌러 본 것은 세이브가 아니라 이 기기에만 적는다 (설정과 같게).
 * 이미 그 방식으로 놀아 본 기록이 있으면 붙이지 않는다.
 */
const TRIED_KEY = "pop-club-survivors-tried";
type ModeId = "endless" | "hard" | "daily" | "weekly" | "decor";
const tried = new Set<string>((() => {
  try {
    return (localStorage.getItem(TRIED_KEY) ?? "").split(",").filter(Boolean);
  } catch {
    return [];
  }
})());
const playedMode = (id: ModeId): boolean =>
  id === "endless" ? save.endlessBest > 0 : id === "hard" ? save.hardWins > 0 || save.hardBest > 0 || hardMode : id === "daily" ? save.daily.days > 0 : id === "weekly" ? save.weekly.stamps.some((n) => n > 0) : save.decor.owned.length > 0;
/** 새로 열린 단추에 딱지를 달고, 누르면 뗀다 */
function newMode(b: HTMLButtonElement, id: ModeId): HTMLButtonElement {
  if (tried.has(id) || playedMode(id)) return b;
  b.classList.add("is-new");
  b.append(el("b", "new-tag", "새로"));
  b.addEventListener("click", () => {
    tried.add(id);
    try {
      localStorage.setItem(TRIED_KEY, [...tried].join(","));
    } catch {
      // 기억하지 못하면 다음에 다시 보인다
    }
  }, { capture: true });
  return b;
}

/**
 * 제목 화면: 위에서부터 시작(가장 크게) → 다른 판 방식(끝없는 밤·하드) → 둘러보기(영구 강화·도감·설정).
 * 글은 지금 알아야 하는 한두 줄만. 조작은 설정 화면과 첫 판 안내, 기록은 도감의 기록 탭에 있다.
 */
/** 도전 단추: 오늘(이번 주) 것을 마쳤으면 체크를 단다. 안 했으면 점으로 알린다 */
function todayMark(b: HTMLButtonElement, done: boolean): HTMLButtonElement {
  if (b.classList.contains("is-new")) return b;
  const m = el("i", done ? "today done" : "today");
  m.setAttribute("aria-hidden", "true");
  b.append(m);
  b.title = done ? "마쳤다" : "아직 안 했다";
  return b;
}
/** 열렸는데 아직 한 번도 놀지 않은 친구가 있으면 시작 단추에 알린다 */
function freshFriends(b: HTMLButtonElement): HTMLButtonElement {
  const n = save.runs === 0 ? 0 : CHAR_ORDER.filter((id) => CHARACTERS[id] && isCharacterUnlocked(save, id) && !(save.characters[id]?.runs)).length;
  if (n > 0) b.append(el("b", "new-tag friends", n === 1 ? "새 친구" : `새 친구 ${n}명`));
  return b;
}
/** 제목 화면을 그린 날: 밤새 켜 두어 날이 바뀌면 어제의 '마쳤다' 표시를 다시 그린다 */
let titleDay = "";
function titleNewDay(): void {
  if (screen !== "title" || overlay.hidden || !overlay.querySelector("h1.logo") || titleDay === dailyKey(new Date())) return;
  const act = (document.activeElement as HTMLElement | null)?.dataset?.act;
  renderTitle();
  if (act) overlay.querySelector<HTMLElement>(`button[data-act="${act}"]`)?.focus({ preventScroll: true });
}
function renderTitle(): void {
  titleDay = dailyKey(new Date());
  nightMenu = false;
  screen = "title";
  g = null;
  const endlessOpen = isEndlessUnlocked(save);
  const hardOpen = isHardUnlocked(save);
  const locked = (label: string): HTMLButtonElement => {
    const b = button(`🔒 ${label}`, () => {}, "btn ghost");
    b.disabled = true;
    return b;
  };
  // 첫 판 전에는 시작과 설정만: 잠긴 단추 셋과 여는 조건, 빈 도감·강화는 한 판 뒤부터 보인다
  const fresh = save.runs === 0;
  // 이어 할 판. 데이터가 바뀌어 다시 만들 수 없으면 버리고 알린다
  const pending = pendingRun();
  const lost = !pending && dropResume();
  if (lost) writeSave(store, save);
  const weeklyWait = isDailyUnlocked(save) && !isWeeklyUnlocked(save);
  const note = hardOpen && hardMode
    ? `HARD MODE · 방울 체력 ×${RULES.hard.enemyHpMul}, 받는 피해 ×${RULES.hard.contactMul}, 방울 속도 ×${RULES.hard.speedMul}, 코인 ×${RULES.hard.coinMul}`
    : !endlessOpen
      ? "🔒 끝없는 밤·오늘의 도전 · 15스테이지를 한 번 완주하면 열린다"
      : !hardOpen
        ? `🔒 하드 모드 · ${UNLOCKS.hard?.text ?? ""}하면 열린다`
        : weeklyWait
          ? `🔒 주간 도전 · ${WEEKLY_WINS}번 완주하면 열린다`
          : isPranksUnlocked(save)
            ? "오늘의 장난은 친구를 고를 때 켠다"
            : "";
  show(
    [
      el("p", "eyebrow", "색깔 방울 서바이벌"),
      currentLang() === "en" ? logoEl(...(translate(GAME_TITLE).split(/ (?=\S+$)/) as [string, string])) : logoEl(GAME_TITLE),
      el("p", "lede", "같은 색 방울 셋이 모이면 팡! 날리고, 모으고, 연쇄로 방울 나라의 밤을 버텨라."),
      ...(fresh ? [el("p", "small goal-line", `아직 못 만난 친구 ${lockedFriends()}명이 기다린다`)] : goalLine()),
      row([...(pending ? [resumeButton(pending)] : []), freshFriends(button(pending ? "새 판" : "시작", () => renderSelect(), pending ? "btn ghost start-new" : "btn start", "start"))], pending ? "row resume-row" : "row"),
      ...(fresh ? [] : [row([
        endlessOpen ? newMode(button(save.endlessBest > 0 ? `끝없는 밤 · 최고 ${save.endlessBest}` : "끝없는 밤", () => renderSelect(true), "btn ghost night", "endless"), "endless") : locked("끝없는 밤"),
        hardOpen
          ? newMode(button(`하드 모드: ${hardMode ? "켜짐" : "꺼짐"}`, () => {
              setHardMode(!hardMode);
              renderTitle();
            }, "btn ghost hardmode"), "hard")
          : locked("하드 모드"),
        isDailyUnlocked(save) ? todayMark(newMode(button("오늘의 도전", () => renderDaily(), "btn ghost daily", "daily"), "daily"), save.daily.history.some((r) => r.date === dailyKey(new Date()))) : locked("오늘의 도전"),
        ...(isDailyUnlocked(save) ? [isWeeklyUnlocked(save) ? todayMark(newMode(button("주간 도전", () => renderDaily(true), "btn ghost weekly", "weekly"), "weekly"), stampsOf(save.weekly.history.find((x) => x.date === weekKey(new Date()))) >= 3) : locked("주간 도전")] : []),
      ], "row title-modes")]),
      ...(note && !fresh ? [el("p", "small", note)] : []),
      row([
        ...(fresh ? [] : [button("영구 강화", () => renderMeta(), "btn ghost toggle", "meta")]),
        // 꾸미기: 한 판이라도 한 뒤에 (첫 화면은 단순하게)
        // 처음 몇 판에는 잠긴 단추가 늘 뿐이라, 강화를 절반쯤 찍은 뒤부터 보인다
        ...(decorOpen(save) || upgradeCount(save) >= DECOR_UNLOCK / 2 ? [decorOpen(save) ? newMode(button("꾸미기", () => renderDecor(), "btn ghost toggle deco", "decor"), "decor") : button("꾸미기", () => renderDecor(), "btn ghost toggle deco", "decor")] : []),
        ...(fresh ? [] : [button(`도감 ${percent(save)}%${dexHasNews(save) ? " · 새 항목" : ""}`, openDex, dexHasNews(save) ? "btn ghost toggle has-news" : "btn ghost toggle", "dex")]),
        button("설정", () => renderSettings(() => renderTitle()), "btn ghost toggle", "settings"),
        ...(desktop ? [button("종료", () => desktop.quit(), "btn ghost toggle", "quit")] : []),
      ], "row title-tools"),
      ...(devTools ? [row([button("스테이지 시험", () => renderDevPick(), "btn ghost toggle"), button("테스트 설정", () => renderTestSave(), "btn ghost toggle")])] : []),
      ...refundNotice(),
      ...(lost ? [lostNotice()] : []),
      ...(saveBroken || saveRecovered ? [el("p", "notice", saveNewer ? "더 새 버전의 게임에서 저장한 기록이라 읽지 못했다. 게임을 최신으로 올리자. 원본은 따로 남겨 두었다." : saveRecovered ? "저장된 기록을 읽지 못해 한 번 전에 저장한 것으로 되돌렸다." : "저장된 기록을 읽지 못해 새로 시작했거나 이전 저장을 썼다. 읽지 못한 원본은 따로 남겨 두었다.")] : []),
    ],
    "panel title",
  );
}

/** 방울 나라 꾸미기: 코인으로 메뉴 배경의 장식을 사고, 산 것은 켜고 끈다 */
function renderDecor(): void {
  screen = "meta";
  const open = decorOpen(save);
  const cards = DECOR.map((d) => {
    const owned = save.decor.owned.includes(d.id);
    const off = save.decor.off.includes(d.id);
    const short = !owned && (!open || save.coins < d.price);
    const b = button("", () => {
      const before = save;
      save = owned ? toggleDecor(save, d.id) : buyDecor(save, d.id);
      if (owned) sfx.toggle(off ? 1 : 0);
      else if (save !== before) sfx.buy();
      // 마지막 장식을 사는 순간의 업적
      const got = grant(save, {}, dailyKey(new Date()));
      save = got.save;
      tellSteam(got.fresh);
      writeSave(store, save);
      renderDecor();
    }, owned ? (off ? "node decor hidden-decor" : "node decor done") : short ? "node decor short" : "node decor");
    // 못 사는 것도 꺼 두지 않는다: 패드·키보드로 둘러볼 수 있게 (눌러도 코인이 모자라면 그대로)
    if (short) b.setAttribute("aria-disabled", "true");
    b.dataset.decor = d.id;
    const foot = el("div", "nfoot");
    foot.append(el("span", "price", owned ? (off ? "숨김" : "놓는 중") : `${d.price} 코인`));
    if (owned) foot.append(el("span", "off", off ? "누르면 보인다" : "누르면 숨긴다"));
    if (short) foot.append(el("span", "off", open ? `${d.price - save.coins} 모자람` : "잠김"));
    b.append(el("strong", "", d.name), el("span", "", d.desc), foot);
    return b;
  });
  show([
    row([el("h2", "", "방울 나라 꾸미기"), coinPill(), el("strong", "can-line none", `장식 ${save.decor.owned.length}/${DECOR.length}`)], "meta-head sticky-coins"),
    el("p", "small", save.decor.owned.length >= DECOR.length ? "장식을 모두 모았다! 누르면 숨기고, 다시 누르면 보인다." : "코인으로 장식을 사면 메뉴 배경에 놓인다. 모두 모으면 업적. 게임의 힘은 달라지지 않는다."),
    ...(open ? [] : [el("p", "small", `영구 강화를 ${DECOR_UNLOCK}번 하면 살 수 있다 (지금 ${upgradeCount(save)}번)`)]),
    row(cards, "decor-grid"),
    row([button("처음으로", () => renderTitle(), "btn ghost", "back")], "row meta-foot"),
  ], "panel meta decor-panel");
}

function conditionText(c: UnlockCondition): string {
  const v = Math.min(c.n, statValue(save, c.kind, c.stat, c.char));
  return `${c.char ? `${CHAR_NAME[c.char] ?? c.char} ` : ""}${conditionLabel(c)} ${num(v)}/${num(c.n)}`;
}

const PRANK_KEY = "pop-club-survivors-pranks";
/** 고른 장난 (다음에도 그대로) */
function chosenPranks(): PrankId[] {
  try {
    return validPranks(JSON.parse(localStorage.getItem(PRANK_KEY) ?? "[]") as unknown[]);
  } catch {
    return [];
  }
}
let prankOpen = false;

/** 선택 화면의 접힌 한 줄: 펼치면 규칙마다 켜고 끈다 */
function prankPicker(): { box: HTMLElement; show: (id: string) => void } {
  const box = el("div", "pranks");
  // 겹침 보상 줄: 초점(마우스)이 마지막으로 간 캐릭터의 것
  let who = "";
  const reward = el("p", "small prank-reward");
  const fill = (): void => {
    const paid = save.characters[who]?.prankPaid ?? 0;
    const parts = PRANK_REWARDS.map((r) => (paid >= r.count ? `${r.count}개 보상 받음` : `${r.count}개 완주하면 +${r.coins}`));
    reward.textContent = who ? [CHAR_NAME[who] ?? who, ...parts].join(" · ") : "";
  };
  const draw = (focus = ""): void => {
    const on = chosenPranks();
    // 조각을 " · "로 잇고 여닫는 표시는 따로 붙인다 (영어는 조각마다 옮긴다)
    const head = button(["오늘의 장난", ...(on.length > 0 ? [`${on.length}개`, `코인 ×${prankCoinMul(on)}`] : ["없음"])].join(" · "), () => {
      prankOpen = !prankOpen;
      draw("head");
    }, "btn ghost toggle", "pranks");
    head.setAttribute("aria-expanded", String(prankOpen));
    head.append(el("span", "", prankOpen ? " −" : " +"));
    const list = PRANK_IDS.map((id) => {
      const picked = on.includes(id);
      const b = button("", () => {
        const next = picked ? on.filter((x) => x !== id) : validPranks([...on, id]);
        try {
          localStorage.setItem(PRANK_KEY, JSON.stringify(next));
        } catch {
          // 기억하지 못하면 이번 화면에서만 바뀌지 않는다
        }
        sfx.toggle(picked ? 0 : 1);
        draw(id);
      }, picked ? "prank on" : "prank");
      b.setAttribute("aria-pressed", String(picked));
      b.dataset.prank = id;
      b.append(el("strong", "", `${picked ? "✔ " : ""}${PRANK_TEXT[id].name}`), el("span", "", PRANK_TEXT[id].desc), el("span", "bonus", `코인 +${Math.round(RULES.pranks.list[id].bonus * 100)}%`));
      return b;
    });
    fill();
    box.replaceChildren(head, ...(prankOpen ? [row(list, "row prank-list"), reward] : []));
    if (focus) (focus === "head" ? head : list.find((b) => b.dataset.prank === focus))?.focus();
  };
  draw();
  const show = (id: string): void => {
    who = id;
    fill();
  };
  return { box, show };
}

/** 솜씨 별 다섯 (채운 것은 밝게). 글꼴에 빈 별이 없어 같은 별을 흐리게 그린다 */
/** 새 옷은 솜씨 별 셋부터 */
function wearsSkin(id: string): boolean {
  return (save.skins?.includes(id) ?? false) && starCount(save, id) >= SHINE_STARS;
}
/** 제목 화면에 나와 노는 친구들: 열린 캐릭터 가운데 열까지, 자리가 되는 만큼 (켤 때마다 다른 친구). 새 옷을 입혔으면 입고 나온다 */
/** 언덕에 서는 장식 (켜져 있으면 친구들이 자리를 내준다) */
const GROUND_DECOR: readonly string[] = ["trees", "friends"];
const menuTurn = Math.floor(Math.random() * 1000);
let menuTick = 0;
/** 이번에 켠 뒤로 새로 연 친구: 제목 화면에 먼저 나온다 */
let newFriends: string[] = [];
let menuRoom = 0;
/** 제목 화면의 글과 단추가 놓인 자리 (캔버스 px): 떠다니는 방울이 비킨다 */
let titleBox: [number, number, number, number] | null = null;
function menuCast(): { id: string; skin: boolean; shy?: boolean }[] {
  const ids = Object.keys(CHARACTERS).filter((id) => save.unlocked.includes(id));
  // 넷씩 건너뛰며 뽑아 옆자리끼리 늘 같은 짝이 되지 않게 한다
  const step = [5, 7, 11, 1].find((k) => ids.length % k !== 0) ?? 1;
  const turn = ids.map((_, i) => ids[(menuTurn + i * step) % ids.length]!);
  const first = newFriends.filter((id) => ids.includes(id));
  const here = [...new Set([...first, ...turn])].slice(0, 10).map((id) => ({ id, skin: wearsSkin(id) }));
  // 친구가 몇 안 될 때는 곧 만날 친구들이 그림자로 지켜본다 (열리는 차례대로, 모두 여섯까지)
  const shy = here.length >= 6 ? [] : CHAR_ORDER.filter((id) => CHARACTERS[id] && !isCharacterUnlocked(save, id)).slice(0, 6 - here.length).map((id) => ({ id, skin: false, shy: true }));
  return [...here, ...shy];
}
/** 팡 쇼의 공을 던지는 친구: 판 쪽 끝자리. 그림자 친구뿐인 쪽이면 첫 자리에서 */
function showThrower(): number {
  const u = Math.min(canvas.width, canvas.height) / 720;
  const { side, gap } = menuSpots(menuRoom, u);
  const near = Math.min(side, Math.max(1, Math.ceil(menuCast().filter((x) => !x.shy).length / 2)));
  return side > 0 ? 16 * u + gap * (near - 0.5) : menuRoom * 0.3;
}
/** 캐릭터 그림 (새 옷이면 색을 돌려서) */
function face(id: string): HTMLImageElement | null {
  const p = portrait(id);
  if (!p) return null;
  const img = document.createElement("img");
  img.src = p.src;
  img.alt = "";
  img.style.filter = [p.filter, wearsSkin(id) ? skinFilter(id) : ""].filter(Boolean).join(" ");
  return img;
}
/** 이름 옆 왕관: 솜씨 별 다섯 (글꼴에 없는 글자라 모양으로 그린다) */
function crown(): HTMLElement {
  const c = el("i", "crown");
  c.setAttribute("aria-label", "별 다섯");
  return c;
}
/** 선택 카드 모서리의 옷 갈아입기 단추 (카드 단추와 겹치지 않게 옆에 둔다) */
function skinButton(id: string): HTMLElement {
  const on = wearsSkin(id);
  const b = button(on ? "기본 옷 입기" : "새 옷 입기", () => {
    const rest = (save.skins ?? []).filter((x) => x !== id);
    save = { ...save, skins: on ? rest : [...rest, id] };
    writeSave(store, save);
    renderSelect(selectEndless);
    // 다시 그려도 패드·키보드 초점은 같은 단추에 남는다
    overlay.querySelector<HTMLElement>(`[data-skin="${id}"]`)?.focus();
  }, "skin-btn");
  b.dataset.skin = id;
  return b;
}
/** 지금 선택 화면이 끝없는 밤용인가 (옷을 갈아입고 다시 그릴 때) */
let selectEndless = false;

function starRow(n: number): HTMLElement {
  const e = el("span", "stars");
  e.setAttribute("aria-label", `솜씨 별 ${n}/${FULL_STARS}`);
  for (let k = 0; k < FULL_STARS; k++) e.append(el("i", k < n ? "on" : "", "★"));
  return e;
}

/** 친구 미션의 칸 셋: 캐릭터 무늬로 깬 만큼 색이 찬다 */
function questMarks(id: string, done: number, all: number): HTMLElement {
  const box = el("span", "step-marks");
  for (let k = 0; k < all; k++) box.append(stepMark(id, k < done ? (QUESTS.chars[id]?.color ?? "#ffffff") : "#5b579e"));
  return box;
}

/** 친구 미션 한 줄: 깬 수와 다음 과제의 진행 */
function questLine(id: string): HTMLElement {
  const list = questsOf(save, id);
  const done = list.filter((q) => q.done).length;
  const next = list.find((q) => !q.done);
  const e = el("p", "quest", `친구 미션 ${done}/${list.length}${next ? ` · ${next.text} ${num(next.value)}/${num(next.n)}` : " · 모두 완료"}`);
  e.prepend(questMarks(id, done, list.length));
  return e;
}

/** 결과 화면의 소식 한 줄: 앞에 무슨 소식인지 그림을 붙인다 (여럿이 겹쳐도 한 덩어리 글로 보이지 않게) */
function newsLine(pic: Element | null, text: string, cls = ""): HTMLElement {
  const e = el("p", `unlock-new line ${cls}`.trim());
  if (pic) e.append(pic);
  e.append(el("span", "", text));
  return e;
}

/** 새 무기는 여럿이어도 한 줄 */
function weaponNews(ids: string[]): HTMLElement[] {
  return ids.length === 0 ? [] : [newsLine(icon(ids[0]!), `새 무기: ${ids.map(weaponName).join(", ")}`)];
}

/** 새로 열린 모드 (제목 화면에서 고른다). 둘 이상이면 한 줄로 */
function modeNews(names: string[]): HTMLElement[] {
  if (names.length === 0) return [];
  if (names.length > 1) return [newsLine(uiIcon("moon"), `제목 화면에 새로 열림: ${names.join(", ")}`)];
  const one: Record<string, [Parameters<typeof uiIcon>[0], string]> = {
    "HARD MODE": ["skull", "HARD MODE 열림 · 제목 화면에서 켠다"],
    "끝없는 밤": ["moon", "끝없는 밤 열림 · 제목 화면에서 시작한다"],
    "주간 도전": ["weekly", "주간 도전 열림 · 제목 화면에서 시작한다"],
  };
  const [pic, text] = one[names[0]!]!;
  return [newsLine(uiIcon(pic), text)];
}

/** 이 판에서 깬 친구 미션 (결과 화면): 여럿이면 한 줄로 */
function questNews(before: SaveData, after: SaveData, id: string): HTMLElement[] {
  const had = questsOf(before, id);
  const texts = questsOf(after, id).flatMap((q, i) => (q.done && !had[i]!.done ? [q.text] : []));
  if (texts.length === 0) return [];
  // 받은 코인도 보인다 (코인 숫자에는 안 들어 있어, 가진 코인이 설명 없이 늘어난 것처럼 보였다)
  const done = had.filter((q) => q.done).length;
  const coins = QUESTS.rewards.slice(done, done + texts.length).reduce((a, b) => a + b, 0);
  const line = `${texts.length === 1 ? `친구 미션 완료: ${texts[0]}` : `친구 미션 ${texts.length}개 완료: ${texts.join(" / ")}`} · +${coins} 코인`;
  return [newsLine(stepMark(id, QUESTS.chars[id]?.color ?? "#ffffff"), line, "quest-new")];
}

/** 업적: 셋부터는 개수와 이름 둘만 보이고, 누르면 모두 펼친다 */
function achievementNews(ids: string[]): HTMLElement[] {
  if (ids.length === 0) return [];
  const names = ids.map(achievementName);
  const all = `업적 달성: ${names.join(", ")}`;
  if (ids.length < 3) return [newsLine(uiIcon("trophy"), all, "award-new")];
  const line = newsLine(uiIcon("trophy"), `업적 ${names.length}개 · ${names.slice(0, 2).join(", ")} 외 ${names.length - 2}개`, "award-new");
  const more = button("모두 보기", () => {
    line.querySelector("span")!.textContent = all;
    more.remove();
  }, "btn ghost news-more");
  line.append(more);
  return [line];
}

/** 별마다 할 일 한 줄: 채운 것은 ✔, 여러 번 해야 하는 것은 진행도 */
/** 처음 세 판(완주 전)에는 선택 화면에 별 목표·잠긴 무기 줄을 빼서 글을 줄인다 */
/** 아직 열지 않은 캐릭터 수 */
const lockedFriends = (): number => CHAR_ORDER.filter((id) => CHARACTERS[id] && !isCharacterUnlocked(save, id)).length;
const rookieSelect = (): boolean => save.runs < 3 && save.wins === 0;

/** 고르기의 한 줄: 다음 별 하나 (다섯 모두는 도감의 캐릭터 탭에) */
function nextStarLine(id: string): HTMLElement {
  const list = starsOf(save, id);
  const got = list.filter((s) => s.done).length;
  const next = list.find((s) => !s.done);
  const goal = next ? `다음 별: ${next.text}${next.goal !== undefined ? ` ${num(next.value ?? 0)}/${num(next.goal)}` : ""}` : "모두 채움";
  return el("p", "next-star", [`솜씨 별 ${got}/${list.length}`, goal, ...(got < SHINE_STARS ? [`별 ${SHINE_STARS}개면 새 옷`] : [])].join(" · "));
}

function renderSelect(endless = false): void {
  nightMenu = endless;
  screen = "select";
  selectEndless = endless;
  // 카드에는 이름·한 줄 성격·시작 무기만. 자세한 것은 초점(마우스)이 간 캐릭터 하나만 아래에 펼친다
  const near = nextUnlock(save);
  const detail = el("div", "char-detail");
  // 고를 캐릭터가 하나뿐이면 견줄 것이 없으니 수치와 무기 목록은 뺀다
  const firstPick = rookieSelect() && CHAR_ORDER.filter((id) => CHARACTERS[id] && isCharacterUnlocked(save, id)).length === 1;
  const pranks = !endless && isPranksUnlocked(save) ? prankPicker() : null;
  /** 잠긴 친구: 누구인지 한 줄, 시작 무기, 열리는 조건 전부와 저마다의 진행 */
  const showLocked = (id: string): void => {
    const rule = UNLOCKS.characters[id];
    const intro = el("p", "intro", CHAR_LINE[id] ?? "");
    intro.prepend(el("b", "", `🔒 ${CHAR_NAME[id] ?? id}`), " ");
    const own = el("span", "pw own", weaponName(CHARACTERS[id]!.startWeapon));
    own.title = "시작 무기";
    const ownPic = icon(CHARACTERS[id]!.startWeapon);
    if (ownPic) own.prepend(ownPic);
    const pool = el("p", "pool");
    pool.append(own);
    const kit = el("div", "kit");
    kit.append(pool);
    const mine = el("div", "mine locked-cond");
    if (rule) {
      const ways = el("p", "ways");
      for (const c of rule.any) {
        const way = el("span", "way", conditionText(c));
        way.style.setProperty("--p", `${Math.round(conditionProgress(save, c) * 100)}%`);
        ways.append(way);
      }
      const all = el("p", "cond-all");
      all.append(el("b", "", "열리는 조건"), el("span", "", rule.text));
      mine.append(all, ways);
    }
    detail.replaceChildren(intro, kit, mine);
  };
  const showDetail = (id: string): void => {
    if (!isCharacterUnlocked(save, id)) return showLocked(id);
    pranks?.show(id);
    const ch = CHARACTERS[id]!;
    // 읽는 차례: 누구인가(소개) → 무엇을 쓰나(무기 아이콘) → 다음에 할 것 둘(한 상자). 수치·기록·별 다섯은 도감에 (여기서는 글이 깨알이 됐다)
    const pool = el("p", "pool");
    for (const w of ch.weaponPool?.filter((x) => x !== ch.startWeapon) ?? []) {
      const chip = el("span", isWeaponUnlocked(save, w) ? "pw" : "pw shut", `${isWeaponUnlocked(save, w) ? "" : "🔒"}${weaponName(w)}`);
      const ic = icon(w);
      if (ic) chip.prepend(ic);
      pool.append(chip);
    }
    pool.title = "나오는 무기";
    // PC에서는 카드에 시작 무기가 없다: 여기 맨 앞에 (휴대폰·첫 세 판은 카드에 있어 CSS가 감춘다)
    const own = el("span", "pw own", weaponName(ch.startWeapon));
    own.title = "시작 무기";
    const ownPic = icon(ch.startWeapon);
    if (ownPic) own.prepend(ownPic);
    pool.prepend(own);
    const kit = el("div", "kit");
    if (ch.weaponPool && !firstPick) kit.append(pool);
    const mine = el("div", "mine");
    const best = save.characters[id]?.endlessBest;
    if (endless && best) mine.append(el("p", "rec", `끝없는 밤 최고 ${best}스테이지`));
    // 첫 판 전에는 별 목표를 접어 둔다 (처음 보는 화면에 글이 너무 많다)
    if (!rookieSelect()) mine.append(nextStarLine(id), questLine(id));
    const intro = el("p", "intro", CHAR_BLURB[id] ?? "");
    intro.prepend(el("b", "", CHAR_NAME[id] ?? id), " ");
    detail.replaceChildren(intro, ...(kit.childElementCount > 0 ? [kit] : []), ...(mine.childElementCount > 0 ? [mine] : []));
  };
  const all = CHAR_ORDER.filter((id) => CHARACTERS[id]);
  /** 잠긴 카드를 누름: 고장처럼 가만있지 않고, 카드가 고개를 젓고 아래의 조건 줄이 반짝인다 */
  const nope = (id: string, card: HTMLElement): void => {
    unlock();
    showDetail(id);
    sfx.nope();
    card.classList.remove("nope");
    void card.offsetWidth; // 잇달아 눌러도 다시 흔들리게
    card.classList.add("nope");
    detail.querySelector(".locked-cond")?.classList.add("lit");
  };
  const makeCard = (id: string): HTMLElement => {
      const ch = CHARACTERS[id]!;
      const open = isCharacterUnlocked(save, id);
      const stars = open ? starCount(save, id) : 0;
      const b = button("", () => (open ? startRun(id, false, { endless }) : nope(id, b)), open ? (stars >= FULL_STARS ? "char mastered" : "char") : "char locked");
      b.dataset.char = id;
      const pic = face(id);
      if (pic) {
        pic.className = "portrait";
        b.append(pic);
      }
      const own = el("span", "weapon", weaponName(ch.startWeapon));
      own.title = "시작 무기";
      const ownIcon = icon(ch.startWeapon);
      if (ownIcon) own.prepend(ownIcon);
      const name = el("strong", "", `${open ? "" : "🔒 "}${CHAR_NAME[id] ?? id}`);
      if (stars >= FULL_STARS) name.append(crown());
      const tag = open ? perksOf(save, id).name : null;
      if (tag) name.style.color = tag;
      b.append(name, own, el("span", "trait", CHAR_LINE[id] ?? ""));
      if (open) b.append(starRow(stars));
      // 장난을 켜고 완주해 본 가장 많은 수
      const pranked = open ? (save.characters[id]?.prankBest ?? 0) : 0;
      if (pranked >= 1) b.append(el("span", "prank-mark", `장난 ${pranked}`));
      // 고를 친구가 하나뿐인 첫 화면: 카드가 곧 시작 단추라는 것을 보인다
      if (firstPick) b.append(el("span", "go", "시작"));
      if (open) {
        b.addEventListener("focus", () => showDetail(id));
        b.addEventListener("mouseenter", () => showDetail(id));
      } else {
        const rule = UNLOCKS.characters[id];
        // 카드에는 가장 가까운 조건 하나와 막대만 있다: 마우스를 올리거나 초점이 가면 아래에 조건을 다 보인다 (눌러도 시작하지 않는다)
        if (rookieSelect()) b.disabled = true;
        else {
          b.setAttribute("aria-disabled", "true");
          b.addEventListener("focus", () => showDetail(id));
          b.addEventListener("mouseenter", () => showDetail(id));
        }
        b.setAttribute("aria-label", `${CHAR_NAME[id] ?? id}: 잠김. ${rule?.text ?? ""}`);
        if (rule) {
          b.append(el("span", "cond", rule.text));
          // 가장 많이 채운 조건 하나의 진행만 보인다: 다른 길은 조건 글에 적혀 있고, 다 적으면 카드가 720p를 넘는다
          const sorted = [...rule.any].sort((x, y) => conditionProgress(save, y) - conditionProgress(save, x));
          b.append(el("span", "cond-progress", conditionText(sorted[0]!)));
          const bar = el("i", "near-bar");
          bar.setAttribute("aria-hidden", "true");
          // 막대 길이만으로는 어두운 카드에서 얼마나 남았는지 견주기 어려웠다: 몫을 숫자로도 (다 차기 전에는 100%라고 쓰지 않는다)
          const done = `${Math.floor(conditionProgress(save, sorted[0]!) * 100)}%`;
          bar.style.setProperty("--p", done);
          bar.append(el("b", "", done));
          b.append(bar);
          // 잠긴 카드 여럿 가운데 지금 가장 가까운 하나에 글 꼬리표 (색에만 기대지 않는다)
          if (near?.id === id) {
            b.classList.add("near");
            b.append(el("span", "near-tag", "다음 친구"));
          }
        }
      }
      if (stars < SHINE_STARS) return b;
      const slot = el("div", "char-slot");
      const skin = skinButton(id);
      // 옷 단추에 가 있을 때도 아래 설명은 그 친구
      skin.addEventListener("focus", () => showDetail(id));
      slot.append(b, skin);
      return slot;
  };
  // 처음 세 판: 고를 수 있는 캐릭터를 크게 앞에, 잠긴 캐릭터는 그림자와 이름만 작게 (조건은 가장 가까운 하나만 아래 한 줄로)
  const hush = row(rookieSelect() ? all.filter((id) => !isCharacterUnlocked(save, id)).map(makeCard) : [], "chars hush");
  // 처음 판들의 잠긴 친구는 꺼진 단추라(방향키가 열아홉 칸을 돌지 않게) 눌러도 아무 일이 없어 고장 같았다: 줄이 대신 받아 여는 조건을 알려 준다
  // 초점은 고를 친구에 그대로 둔다 (빈 곳을 누른 것처럼 초점이 사라지면 Enter로 시작하지 못한다)
  hush.addEventListener("mousedown", (e) => e.preventDefault());
  hush.addEventListener("click", (e) => {
    const hit = [...hush.querySelectorAll<HTMLElement>(".char")].find((c) => {
      const r = c.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (hit?.dataset.char) nope(hit.dataset.char, hit);
  });
  const cards = rookieSelect()
    ? [
        row(all.filter((id) => isCharacterUnlocked(save, id)).map(makeCard), "chars"),
        ...(lockedFriends() > 0 ? [el("p", "small hush-head", `곧 만날 친구 ${lockedFriends()}명`)] : []),
        hush,
      ]
    : [row(all.map(makeCard), "chars")];
  const locked = CHAR_ORDER.filter((id) => CHARACTERS[id] && !isCharacterUnlocked(save, id)).length;
  // 잠긴 무기와 열리는 조건 (진행이 많은 조건부터)
  const lockedW = lockedWeapons(save).map((id) => {
    const rule = UNLOCKS.weapons![id]!;
    const sorted = [...rule.any].sort((x, y) => conditionProgress(save, y) - conditionProgress(save, x));
    return el("span", "small locked-weapon", `🔒 ${weaponName(id)} · ${rule.text} · ${sorted.map(conditionText).join(" · ")}`);
  });
  const entering = shownScreen !== "select" || overlay.hidden;
  show([
    el("p", "eyebrow", endless ? "친구 · 끝없는 밤" : hardMode && isHardUnlocked(save) ? "친구 · HARD MODE" : "친구"),
    el("h2", "", "누구로 터뜨릴까"),
    ...(rookieSelect() ? [] : goalLine()),
    ...(endless ? [el("p", "small", `스테이지가 짧게 지나가고 15스테이지 뒤에도 밤이 이어진다. ${ENDLESS.bossEvery}스테이지마다 보스가 더 세져 돌아온다. 쓰러질 때까지의 스테이지가 기록이다.`)] : []),
    ...(pranks ? [pranks.box] : []),
    ...cards,
    detail,
    ...(lockedW.length > 0 && !rookieSelect() ? [row(lockedW)] : []),
    ...(rookieSelect() ? nextUnlockLine() : []),
    ...(locked > 0 && !(rookieSelect() && nextUnlock(save)) ? [el("p", "small lock-note", !devTools ? "잠긴 친구는 판 기록으로 열린다." : "잠긴 친구는 판 기록으로 열린다. 스테이지 시험에서는 모든 친구를 써 볼 수 있다 (기록에 남지 않음).")] : []),
    row([button("뒤로", () => renderTitle(), "btn ghost", "back")]),
  ], rookieSelect() ? `panel select rookie${firstPick ? " solo" : ""}` : "panel select");
  // 처음 초점은 위의 장난 단추가 아니라 첫 열린 캐릭터에 (패드·키보드로 바로 고르게). 설명 줄도 그 캐릭터로
  if (entering) overlay.querySelector<HTMLElement>("button.char:not(.locked)")?.focus({ preventScroll: true });
  const first = all.find((id) => isCharacterUnlocked(save, id));
  if (first && !detail.hasChildNodes()) showDetail(first);
}

/** 상점에서 산 품목의 글 (살 때의 이름·설명) */
const soldInfo = new WeakMap<ShopItem, { title: string; body: string; tag: string }>();

function renderShop(): void {
  if (!g || !shop || !run) return;
  const st = shop;
  refreshShop(g, st); // 상자·선택으로 무기 레벨이 바뀌었으면 옛 품목을 바꾼다
  const items = row(
    st.items.map((it, i) => {
      // 산 품목은 살 때의 글을 그대로 보여 준다. 산 뒤의 레벨로 다시 만들면 Lv6 → Lv7을 산 품목이 없는 Lv8을 찾다 오류가 나서 화면이 갱신되지 않았다
      const info = soldInfo.get(it) ?? (it.card.kind === "heal" ? { title: "체력 회복", body: `최대 체력의 ${Math.round(SHOP.healFrac * 100)}%`, tag: "회복" } : cardInfo(g!, it.card));
      const b = button("", () => {
        // Lv3 → Lv4 무기 강화는 갈래 선택 창을 거쳐 산다 (자동으로 정하지 않는다)
        if (needsBranch(g!, it.card)) return renderShopBranch(st, i);
        if (it.card.kind !== "vigor") soldInfo.set(it, info);
        buy(g!, st, i);
        sfx.buy();
        checkAchievements();
        renderShop();
      }, "card");
      b.disabled = it.sold || g!.player.gold < it.price;
      if (!it.sold && b.disabled) b.classList.add("short"); // 산 것과 달리 글은 읽히고 값만 붉게
      b.dataset.key = String(i + 1); // 숫자 키로 산다
      b.dataset.kind = it.card.kind;
      b.append(cardHead(cardIcon(it.card), info.tag), cardTitle(info.title), cardBody(info.body, !it.sold && saidByNumbers(it.card)), ...(it.sold ? [] : statMoves(cardStats(g!, it.card).slice(0, 1))), el("span", "price", it.sold ? "구입 완료" : `${it.price} 골드`));
      if (!it.sold) duoMark(g!, it.card, b);
      return b;
    }),
    "cards",
  );
  const rr = button(st.freeRerolls > 0 ? `새로고침 (무료 ${st.freeRerolls})` : `새로고침 ${SHOP.rerollCost} 골드`, () => {
    reroll(g!, st, SHOP.slots + run!.meta.specials.shopSlots);
    renderShop();
  }, "btn ghost", "reroll");
  rr.disabled = st.freeRerolls <= 0 && g.player.gold < SHOP.rerollCost;
  const next = button(/[036]$/.test(String(run.stageIndex + 2)) ? `스테이지 ${run.stageIndex + 2}으로` : `스테이지 ${run.stageIndex + 2}로`, () => leaveShop(), "btn", "next-stage");
  const later = button("나중에 이어 하기", () => {
    run = null;
    shop = null;
    renderTitle();
  }, "btn ghost later", "later");
  later.prepend(uiIcon("save"));
  show([
    el("p", "eyebrow", `STAGE ${run.stageIndex + 1} CLEAR!`),
    el("h2", "", "정비 상점"),
    shopPurse(g),
    // 첫 판에는 코인 셈 대신 골드가 무엇인지부터
    firstTime("@shop") || save.runs === 0 ? noteLine("방울을 터뜨려 모은 골드로 산다. 창을 닫아도 첫 화면의 이어 하기로 하던 자리부터 한다") : el("p", "small", `남은 골드는 판이 끝나면 영구 강화 코인이 된다. 멀리 갈수록 더 많이 바뀐다 (지금 끝나면 코인 +${runCoins(Math.min(run.stageIndex + 1, CAMPAIGN.length), 0, g.player.gold).fromGold})`),
    items,
    ...dareRow(),
    row([rr, next, ...(run.dev || botOnly() ? [] : [later])]),
  ], "panel shop");
  saveResume();
  // 살 수 있는 것이 없으면 초점을 다음 단추로: 새로고침에 가 있어 모은 골드를 엉겁결에 썼다
  if (st.items.every((it) => it.sold || g!.player.gold < it.price)) next.focus({ preventScroll: true });
}

/**
 * 영구 강화가 캐릭터별로 바뀌며 돌려받은 코인 안내 (예전 세이브에서 한 번).
 * 보여 주면 세이브에서 지운다 (제목 화면이나 영구 강화 화면 중 먼저 뜬 곳에 한 번).
 */
function refundNotice(): HTMLElement[] {
  if (save.metaRefund <= 0) return [];
  const n = save.metaRefund;
  save = acknowledgeRefund(save);
  writeSave(store, save);
  return [el("p", "notice", `영구 강화가 친구별 트리로 바뀌어, 쓴 코인 ${n}을 모두 돌려받았다. 친구마다 다시 골라 보자.`)];
}

/** 지금 코인으로 바로 살 수 있는 노드 수 (결과 화면 버튼에 알려 준다) */
/** 결과 화면 한 줄: 가진 코인과, 지금 못 사는 강화 중 가장 싼 것까지 남은 코인 */
function nextUpgradeText(ch: string): string {
  const profile = profileOf(save, ch);
  const costs = nodesFor(ch)
    .filter((n) => isUnlocked(profile, n.id))
    .map((n) => costFor(save.meta, ch, n.id)?.cost ?? null)
    .filter((c): c is number => c !== null);
  const can = costs.filter((c) => c <= save.coins).length;
  const next = costs.filter((c) => c > save.coins).sort((a, b) => a - b)[0];
  // 살 수 있는 수는 바로 아래 노란 단추가 말한다
  if (can > 0) return `가진 코인 ${num(save.coins)}`;
  return next !== undefined ? `가진 코인 ${num(save.coins)} · 다음 강화까지 ${next - save.coins}코인` : `가진 코인 ${num(save.coins)}`;
}

/**
 * 결과 화면 단추. 첫 단추에 초점이 간다: 살 수 있는 강화가 있으면 영구 강화, 없으면 같은 친구로 바로 다시.
 * 새 캐릭터가 열렸으면 고르기를 다시보다 앞에 둔다. 시험 판은 다시 하기가 없다.
 */
function resultButtons(played: string, hard: boolean, dev: boolean, unlockedNew: boolean, endless = false, pranks: PrankId[] = [], first = false): HTMLElement {
  const can = affordable(played);
  const name = CHAR_NAME[played] ?? played;
  // 처음 세 판: 무엇인지 모르는 이름보다 하는 일로
  const meta = button(can > 0 && first ? `받은 코인으로 ${name} 강화하기` : `${name} 영구 강화${can > 0 ? ` · ${can}개 살 수 있음` : ""}`, () => renderMeta(played), "btn", "meta");
  const again = button("같은 친구로 바로 다시", () => startRun(played, false, { hard, endless, pranks }));
  const pick = button("친구 고르기", () => renderSelect(endless), "btn", "select");
  const rest = dev ? [pick] : unlockedNew ? [pick, again] : [again, pick];
  const order = can > 0 ? [meta, ...rest] : [rest[0]!, meta, ...rest.slice(1)];
  order.forEach((b, i) => (b.className = i === 0 ? "btn" : "btn ghost"));
  quickStart(again);
  return row(order);
}

/** 판을 접고(지금까지의 코인·기록은 남는다) 같은 캐릭터·같은 난이도로 처음부터 */
function restartRun(): void {
  if (!run) return;
  if (run.daily) {
    const { date, week } = run.daily;
    finishRun(false);
    return startDaily(week === true, date);
  }
  const { character } = run;
  const hard = run.hard === true;
  const endless = run.endless === true;
  const pranks = run.pranks ?? [];
  const news = finishRun(false);
  startRun(character, false, { hard, endless, pranks });
  // 결과 화면을 건너뛰니 선물·새로 열림·업적은 다음 판에서 알린다
  if (news) toasts.push(...restartNotices(news));
}

/** 아직 잠긴 캐릭터 중 가장 가까이 온 것 한 줄 */
/** 제목·선택 화면의 '다음 목표' 한 줄 (goal.ts) */
function goalLine(): HTMLElement[] {
  const goal = nextGoal(save);
  if (!goal) return [];
  // 별도 다 채우고 이번 주 도장까지 받았으면 남은 것은 자기 기록
  const week = weekKey(new Date());
  if (goal.kind === "weekly" && stampsOf(save.weekly.history.find((x) => x.date === week)) >= 3) return [el("p", "small goal-line", `모두 이루었다! 끝없는 밤 ${save.endlessBest + 1}스테이지에 도전해 보자`)];
  const name = goal.kind === "weekly" ? "" : (CHAR_NAME[goal.char] ?? goal.char);
  const text = goal.kind === "weekly" ? "다음 목표 · 이번 주 도장 셋 받기" : goal.kind === "unlock" ? `다음에 만날 친구 · ${name}: ${conditionText(goal.cond)}` : `다음 목표 · ${name} 솜씨 별: ${goal.text}${goal.goal !== undefined ? ` ${num(goal.value ?? 0)}/${num(goal.goal)}` : ""}`;
  return [el("p", "small goal-line", text)];
}

const TARGET_KIND: Record<Target["kind"], string> = { quest: "친구 미션", unlock: "새 친구", star: "솜씨 별", award: "업적", record: "끝없는 밤", weekly: "주간 도전" };

/** 결과 화면의 '다음에 노릴 것': 줄마다 종류 · 할 일 · 이번 판에 나아간 양 · 남은 양 (targets.ts) */
function targetBox(list: Target[], played: string): HTMLElement[] {
  if (list.length === 0) return [];
  const box = el("div", "next-targets");
  box.append(el("p", "head", "다음에 노릴 것"));
  for (const t of list) {
    // 다음에 열릴 친구 줄은 눈에 띄게
    const line = el("p", t.kind === "unlock" ? "target unlock" : "target");
    line.append(el("b", "", t.kind === "quest" ? `친구 미션 ${t.done}/3` : TARGET_KIND[t.kind]));
    const what = el("span", "what");
    if (t.kind === "unlock") what.append(el("span", "who", CHAR_NAME[t.char] ?? t.char), el("span", "", UNLOCKS.characters[t.char]!.text));
    // 다른 친구의 친구 미션면 누구의 것인지 적는다
    else what.append(...(t.kind === "quest" && t.char !== played ? [el("span", "who", CHAR_NAME[t.char] ?? t.char)] : []), el("span", "", t.text!));
    // 최고 기록형은 이번 판 값을, 누적형은 이번 판에 더한 양을 보인다
    const gain = t.best ? (t.run !== undefined ? el("em", t.delta > 0 ? "" : "same", `이번 판 ${num(t.run)}`) : el("em")) : el("em", "", t.delta > 0 ? `+${num(t.delta)}` : "");
    const pct = Math.min(99, Math.floor((100 * t.value) / t.goal));
    const bar = el("span", "bar");
    const fill = el("i");
    fill.style.width = `${pct}%`;
    bar.append(fill);
    const eta = t.eta !== undefined && t.eta <= 99 ? (t.eta === 1 ? "약 1판" : `약 ${t.eta}판`) : "";
    const left = el("span", "left");
    left.append(el("span", "", `${pct}%`), ...(eta ? [el("span", "", eta)] : []), el("small", "", `${num(t.value)}/${num(t.goal)}`));
    line.append(what, gain, bar, left);
    box.append(line);
  }
  return [box];
}

/** 이번 판에 채운 첫걸음 */
function stepNews(before: SaveData, after: SaveData): HTMLElement[] {
  const got = FIRST_STEPS.filter((s) => after.firstSteps?.includes(s.id) && !before.firstSteps?.includes(s.id));
  return got.map((s) => newsLine(uiIcon("coin"), `첫걸음 완료: ${s.text} · +${s.coins} 코인`));
}

/** 결과 화면에 크게 보이는 다음 첫걸음 하나 */
function nextStepLine(): HTMLElement[] {
  const next = stepsLeft(save)[0];
  if (!next) return [];
  const line = el("p", "next-step");
  line.append(el("b", "", "다음 첫걸음"), el("span", "", next.text), el("em", "", `+${next.coins} 코인`));
  return [line];
}

/** 다음에 만날 친구의 막대 숫자. "(또는 …)" 쪽 조건의 진행이면 무엇을 센 것인지 붙인다 (야호 "50번" 글 밑에 "1/2,500"만 떴다) */
const friendCount = (id: string, c: UnlockCondition, v = Math.min(c.n, statValue(save, c.kind, c.stat, c.char))): string => (c === UNLOCKS.characters[id]?.any[0] ? `${num(v)}/${num(c.n)}` : conditionText(c));

function nextUnlockLine(): HTMLElement[] {
  const near = nextUnlock(save);
  if (!near) return [];
  // 처음 보는 사람에게는 세는 것의 이름("최고 클리어 스테이지")보다 해야 할 일
  const c = near.cond;
  const line = el("p", "next-friend");
  const pic = faceImg(near.id, "cface");
  if (pic) line.append(pic);
  line.append(el("span", "", `다음에 만날 친구 · ${CHAR_NAME[near.id] ?? near.id}: ${UNLOCKS.characters[near.id]?.text ?? conditionText(c)}`), el("b", "", friendCount(near.id, c)));
  return [line];
}

/** 결과: 다음에 만날 친구를 크게. eta는 이대로면 몇 판 더. 막대는 이번 판에 나아간 만큼 차오른다 */
function nextFriendCard(before: SaveData, eta?: number): HTMLElement[] {
  const near = nextUnlock(save);
  if (!near) return [];
  const c = near.cond;
  const box = el("div", "friend-card");
  const pic = faceImg(near.id, "cface");
  if (pic) box.append(pic);
  const at = (s: SaveData): number => Math.min(c.n, statValue(s, c.kind, c.stat, c.char));
  const bar = el("span", "friend-bar");
  bar.style.setProperty("--was", `${Math.round((100 * at(before)) / c.n)}%`);
  bar.style.setProperty("--p", `${Math.round((100 * at(save)) / c.n)}%`);
  box.append(el("b", "", `다음에 만날 친구 · ${CHAR_NAME[near.id] ?? near.id}`), el("span", "how", UNLOCKS.characters[near.id]?.text ?? conditionText(c)), bar, row([el("em", "", friendCount(near.id, c, at(save))), ...(eta !== undefined && eta <= 99 ? [el("small", "", eta === 1 ? "약 1판" : `약 ${eta}판`)] : [])], "left"));
  return [box];
}

function affordable(ch: string): number {
  const profile = profileOf(save, ch);
  return nodesFor(ch).filter((n) => {
    const c = costFor(save.meta, ch, n.id);
    return c !== null && isUnlocked(profile, n.id) && c.cost <= save.coins;
  }).length;
}

/** 영구 강화 화면에서 보고 있는 캐릭터 */
let metaChar = "";

/** 상점의 지갑: 강화 화면의 코인 알약과 같은 모양으로 가진 골드와 체력을 */
function shopPurse(game: Game): HTMLElement {
  const pill = (name: string, text: string): HTMLElement => {
    const p = el("strong", "coin-pill", text);
    const ic = icon(name);
    if (ic) p.prepend(ic);
    return p;
  };
  return row([pill("gold", `골드 ${Math.floor(game.player.gold)}`), pill("vigor", `체력 ${hpNumbers(game.player.hp, game.player.maxHp)}`)], "row purse");
}
/** 가진 코인 */
function coinPill(): HTMLElement {
  const c = el("strong", "coin-pill", `코인 ${num(save.coins)}`);
  c.prepend(uiIcon("coin"));
  return c;
}

/**
 * 다음 단계의 효과 글. 꼬리 단계(효과가 4분의 1)에 들어서면 설명의 수를 그만큼 줄여, 살 때 실제로 느는 값을 보인다.
 * 언제부터 줄어드는지는 칸 그림이 말하므로 설명의 괄호는 뺀다.
 */
function stepNote(n: MetaNode, lv: number): string {
  if (!n.tail) return n.note;
  const plain = currentLang() === "en" ? translate(n.note).replace(/ \(levels [^)]*\)/, "") : n.note.replace(/ \([0-9]+단계부터는[^)]*\)/, "");
  if (lv < n.tail.after || lv >= n.maxLevel) return plain;
  return plain.replace(/[0-9]+(?:\.[0-9]+)?/, (v) => String(Math.round(Number(v) * n.tail!.ratio * 100) / 100));
}

/** 지금까지 산 만큼의 효과: 설명의 수를 단계만큼 곱한다 ("+8%"를 3단계 사면 "+24%"). 수가 하나가 아니면 비운다 */
function boughtTotal(note: string, lv: number): string {
  const nums = note.replace(/\([^)]*\)/g, "").match(/[+−±-]\d+(?:\.\d+)?[%°]?/g) ?? [];
  if (lv < 1 || nums.length !== 1) return "";
  const m = /^(.)([\d.]+)(.*)$/.exec(nums[0]!)!;
  return `${m[1]}${Math.round(Number(m[2]) * lv * 100) / 100}${m[3]}`;
}

/**
 * 강화를 산 순간: 산 칸이 톡 튀며 방금 찬 눈금이 빛나고, 코인이 줄어드는 것이 보이고, 이것으로 열린 칸이 깨어난다.
 * 다시 그린 화면에 덧붙이는 장식이라 단추는 바로 눌린다. 줄이기 설정이면 아무것도 움직이지 않는다.
 */
function boughtFx(was: SaveData, ch: string, id: string): void {
  if (stillMenu() || was.coins === save.coins) return;
  const at = (x: string): HTMLElement | null => overlay.querySelector<HTMLElement>(`[data-node="${x}"]`);
  const b = at(id);
  if (b) {
    b.classList.add("bought");
    [...b.querySelectorAll(".pips i.on")].at(-1)?.classList.add("fresh");
    const burst = el("span", "buy-burst");
    burst.setAttribute("aria-hidden", "true");
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const bit = el("i");
      bit.style.setProperty("--dx", `${Math.round(Math.cos(a) * 104)}px`);
      bit.style.setProperty("--dy", `${Math.round(Math.sin(a) * 62)}px`);
      bit.style.setProperty("--c", ["#ffe14d", "#ff7ac3", "#7ee8ff", "#3ddc84"][k % 4]!);
      burst.append(bit);
    }
    b.append(burst);
    if (b.classList.contains("done")) sfx.star();
  }
  const before = profileOf(was, ch);
  const after = profileOf(save, ch);
  for (const n of nodesFor(ch)) if (!isUnlocked(before, n.id) && isUnlocked(after, n.id)) at(n.id)?.classList.add("woke");
  const pill = overlay.querySelector<HTMLElement>(".coin-pill");
  if (pill) {
    const n = el("span", "");
    pill.lastChild!.replaceWith(n);
    countTo(n, was.coins, save.coins, 380, 0, (v) => `코인 ${num(v)}`);
    const less = el("em", "spent", `−${was.coins - save.coins}`);
    less.setAttribute("aria-hidden", "true");
    pill.append(less);
  }
}

/** 켠 팡 반짝이를 터진 자리에 흩날린다. 효과를 줄였으면 건너뛰고, 연쇄는 묶어서 적게 띄운다 */
function popSparkle(x: number, y: number, size: number): void {
  const s = run ? sparkleOf(save, run.character) : null;
  if (!s || lowEffects(quality, fxMode)) return;
  const n = sparkleCount(fx.filter((f) => f.kind === "shape"), x, y, size);
  if (n > 0) fx.push(...sparkleBurst(s.shape, colorAssist ? SPARKLE_PLAIN : s.color, x, y, size, n, REDUCED_MOTION?.matches ?? false));
}

/**
 * 사기 전에 보는 작은 시연: 고른 반짝이가 방울 터지듯 되풀이해 흩날린다.
 * 움직임을 줄였으면 멈춘 한 장면만. 화면에서 사라지면 스스로 멈춘다.
 */
function sparklePreview(first: (typeof SPARKLES)[number]): { node: HTMLCanvasElement; show: (s: (typeof SPARKLES)[number]) => void } {
  const node = document.createElement("canvas");
  node.className = "sparkle-preview";
  node.width = 600;
  node.height = 260;
  node.setAttribute("aria-hidden", "true");
  let shown = first;
  let pieces = sparkleBurst(first.shape, colorAssist ? SPARKLE_PLAIN : first.color, 0, 0, 6);
  let last = 0;
  const still = REDUCED_MOTION?.matches ?? false;
  const draw = (): void => {
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, node.width, node.height);
    for (const p of pieces) drawSparkle(ctx, p, node.width / 2, node.height / 2 - 14, 1.6);
  };
  const tick = (now: number): void => {
    if (!node.isConnected && last > 0) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    for (const p of pieces) p.t += dt;
    pieces = pieces.filter((p) => p.t < p.life);
    if (pieces.length === 0) pieces = sparkleBurst(shown.shape, colorAssist ? SPARKLE_PLAIN : shown.color, 0, 0, 6);
    draw();
    requestAnimationFrame(tick);
  };
  if (still) {
    for (const p of pieces) p.t = p.life * 0.3;
    requestAnimationFrame(draw);
  } else requestAnimationFrame(tick);
  return {
    node,
    show: (s) => {
      if (s.id === shown.id) return;
      shown = s;
      pieces = sparkleBurst(s.shape, colorAssist ? SPARKLE_PLAIN : s.color, 0, 0, 6);
      if (still) {
        for (const p of pieces) p.t = p.life * 0.3;
        draw();
      }
    },
  };
}

/** 영구 강화 화면 아래: 이 캐릭터의 팡 반짝이 (보이는 것뿐). 안 가진 것은 사고, 가진 것은 켜고 끈다 */
function sparkleRow(ch: string, chName: string): HTMLElement {
  const on = sparkleOf(save, ch);
  const preview = sparklePreview(on ?? SPARKLES[0]);
  const items = SPARKLES.map((s) => {
    const owned = save.sparkles?.[ch]?.owned.includes(s.id) === true;
    const b = button("", () => {
      if (!owned && save.coins < s.price) return preview.show(s);
      save = owned ? toggleSparkle(save, ch, s.id) : buySparkle(save, ch, s.id);
      if (owned) sfx.toggle(on?.id === s.id ? 0 : 1);
      else sfx.buy();
      writeSave(store, save);
      renderMeta(ch);
      overlay.querySelector<HTMLElement>(`[data-sparkle="${s.id}"]`)?.focus({ preventScroll: true });
    }, on?.id === s.id ? "btn ghost sparkle on" : "btn ghost sparkle");
    b.dataset.sparkle = s.id;
    // 모자라도 눌러 보고 미리 볼 수 있어야 하므로 단추를 끄지 않고 흐리게만 한다
    if (!owned && save.coins < s.price) {
      b.classList.add("short");
      b.setAttribute("aria-disabled", "true");
    }
    b.addEventListener("focus", () => preview.show(s));
    b.addEventListener("mouseenter", () => preview.show(s));
    b.setAttribute("aria-pressed", String(on?.id === s.id));
    b.append(sparkleMark(s.shape, colorAssist ? SPARKLE_PLAIN : s.color), el("span", "", s.name), el("small", "", on?.id === s.id ? "✔ 켜짐" : owned ? "켜기" : `${s.price} 코인`));
    return b;
  });
  const box = el("div", "sparkles");
  const low = lowEffects(quality, fxMode);
  box.append(el("p", "small", `${chName}의 팡 반짝이 · 방울이 터질 때 흩날린다 (보이는 것만 바뀐다)`), row(items), preview.node, ...(low ? [el("p", "small", "효과를 줄인 동안에는 판에서 보이지 않는다")] : []));
  return box;
}

/** 권하는 강화를 아직 못 살 때('다음 목표'): 얼마를 더 모으면 무엇인지 한 줄. 처음 세 판에는 이 줄로, 그 뒤에는 제목 줄의 saveUpHead로 */
function saveUpLine(ch: string, id: string, cost: number): HTMLElement {
  const n = nodesFor(ch).find((x: MetaNode) => x.id === id)!;
  const p = el("p", "notice first advice");
  const ic = icon(NODE_ICON[id] ?? id);
  if (ic) p.append(ic);
  const words = el("span", "advice-words");
  const top = el("span", "advice-top");
  top.append(el("b", "", "이것부터"), el("strong", "", `${cost - save.coins}코인만 더 모으면`), el("strong", "", n.name), el("span", "", stepNote(n, profileOf(save, ch)[id] ?? 0)));
  words.append(top);
  p.append(words);
  return p;
}

/** 같은 말을 제목 줄에 (친구가 많으면 탭에 밀려 위의 줄이 첫 화면 아래로 갔다. 제목 줄은 굴려도 늘 보인다) */
function saveUpHead(ch: string, id: string, cost: number): HTMLElement {
  const p = el("strong", "can-line save-up");
  const ic = icon(NODE_ICON[id] ?? id);
  if (ic) p.append(ic);
  p.append(el("span", "", `${cost - save.coins}코인만 더 모으면`), el("b", "", nodesFor(ch).find((x: MetaNode) => x.id === id)!.name));
  return p;
}

/** 처음 세 판: 살 것이 여럿일 때 하나를 콕 집어 이름·효과·값으로 (추천을 정하는 것은 suggestNode 하나) */
function adviceLine(ch: string, id: string, cost: number): HTMLElement {
  const n = nodesFor(ch).find((x: MetaNode) => x.id === id)!;
  const p = el("p", "notice first advice");
  const ic = icon(NODE_ICON[id] ?? id);
  if (ic) p.append(ic);
  const words = el("span", "advice-words");
  const top = el("span", "advice-top");
  top.append(el("b", "", "이것부터"), el("strong", "", n.name), el("span", "", stepNote(n, profileOf(save, ch)[id] ?? 0)), el("em", "", `${cost} 코인`));
  words.append(top, el("small", "", "노란 값이 지금 살 수 있는 강화다. 산 강화는 다음 판부터 붙는다."));
  p.append(words);
  return p;
}

/** 강화 화면에서 마지막으로 본 칸 (산 뒤에 다시 그려도 그 칸의 설명이 남는다) */
let metaNodeAt = "";
function renderMeta(characterId?: string): void {
  screen = "meta";
  const open = CHAR_ORDER.filter((id) => CHARACTERS[id] && isCharacterUnlocked(save, id));
  if (characterId && open.includes(characterId)) metaChar = characterId;
  if (!open.includes(metaChar)) metaChar = open[0] ?? "fizzy";
  const ch = metaChar;
  if (shownScreen !== "meta" || overlay.hidden) metaNodeAt = "";
  const profile = profileOf(save, ch);
  const chName = CHAR_NAME[ch] ?? ch;
  const entering = shownScreen !== "meta" || overlay.hidden;
  // 처음 세 판: 잠긴 탭과 셈 설명은 빼고, 지금 살 수 있는 칸만 또렷하게
  const rookie = save.runs <= 3 && save.wins === 0;
  // 캐릭터 탭: 열린 캐릭터만 고를 수 있고, 탭마다 트리 진행률
  // 잠긴 친구 열여덟 칸이 첫 완주 뒤부터 늘어서면 어수선하다: 열린 친구와 다음에 열릴 한 명만, 나머지는 수로
  const nextFriend = rookie ? undefined : nextUnlock(save)?.id;
  const shown = CHAR_ORDER.filter((id) => CHARACTERS[id] && (open.includes(id) || id === nextFriend));
  const hidden = rookie ? 0 : CHAR_ORDER.filter((id) => CHARACTERS[id]).length - shown.length;
  const tabs = row(
    shown.map((id) => {
      const isOpen = open.includes(id);
      const b = button("", () => renderMeta(id), id === ch ? "ctab on" : "ctab");
      b.setAttribute("aria-pressed", String(id === ch));
      b.disabled = !isOpen;
      const pic = faceImg(id, "cface");
      if (pic) b.append(pic);
      b.append(el("strong", "", CHAR_NAME[id] ?? id), el("span", "", isOpen ? `${Math.round(treeProgress(save, id) * 100)}%` : "잠김"));
      const bar = el("span", "tbar");
      bar.style.setProperty("--p", `${Math.round(treeProgress(save, id) * 100)}%`);
      b.append(bar);
      return b;
    }),
    "ctabs",
  );
  // 열두 칸까지는 한 줄, 넘으면 열 칸씩 두 줄
  const cells = shown.length + (hidden > 0 ? 1 : 0);
  tabs.style.setProperty("--n", String(cells <= 12 ? Math.max(10, cells) : 10));
  if (hidden > 0) tabs.append(el("span", "ctab-rest", `잠긴 친구 ${hidden}명`));
  const branches: [string, string][] = [["survival", "생존"], ["power", "화력"], ["own", `${chName} 전용`], ["cue", "솜씨"], ["economy", "경제"]];
  const nodes = nodesFor(ch);
  const canBuy = (id: string): boolean => {
    const c = costFor(save.meta, ch, id);
    return c !== null && isUnlocked(profile, id) && c.cost <= save.coins;
  };
  const total = nodes.filter((n: MetaNode) => canBuy(n.id)).length;
  const openCosts = nodes.filter((n: MetaNode) => isUnlocked(profile, n.id)).map((n: MetaNode) => costFor(save.meta, ch, n.id)?.cost).filter((c): c is number => c !== undefined);
  const cheapest = openCosts.length > 0 ? Math.min(...openCosts) : null;
  const next = suggestNode(save.meta, ch, save.coins);
  // 칸에는 이름·단계·값만, 하는 일은 초점(마우스)이 간 한 칸 것만 아래에 크게 (고르기와 같은 문법. 휴대폰은 칸 안에 그대로)
  const about = el("div", "node-open");
  const tell = new Map<string, () => void>();
  const cols = row(
    branches.map(([key, label]) => {
      const col = el("div", key === "own" ? "branch own" : "branch");
      col.dataset.branch = key;
      const h3 = el("h3", "", label);
      const branchIcon = icon({ own: "own", survival: "vigor", power: "power", cue: "aim", economy: "gold" }[key] ?? "");
      if (branchIcon) h3.prepend(branchIcon);
      col.append(h3);
      // 이 가지에서 지금 살 수 있는 수: 칸이 늘어도 어느 줄을 볼지 바로 안다
      const buyable = nodes.filter((x: MetaNode) => x.branch === key && canBuy(x.id)).length;
      if (buyable > 0) {
        const pill = el("span", "can", String(buyable));
        pill.title = `지금 살 수 있는 강화 ${buyable}개`;
        h3.append(pill);
      }
      for (const n of nodes.filter((x: MetaNode) => x.branch === key)) {
        const lv = profile[n.id] ?? 0;
        const c = costFor(save.meta, ch, n.id);
        const unlocked = isUnlocked(profile, n.id);
        const b = button("", () => {
          // 못 사는 칸도 초점은 간다(무엇인지 읽으려고). 누르면 고개만 젓는다
          if (!canBuy(n.id)) {
            sfx.nope();
            b.classList.remove("nope");
            void b.offsetWidth;
            b.classList.add("nope");
            return;
          }
          const was = save;
          save = spendOnMeta(save, ch, n.id);
          sfx.buy();
          writeSave(store, save);
          renderMeta(ch);
          boughtFx(was, ch, n.id);
        }, "node");
        if (!canBuy(n.id)) b.setAttribute("aria-disabled", "true");
        b.dataset.node = n.id;
        const head = el("div", "nhead");
        const ic = icon(NODE_ICON[n.id] ?? n.id);
        if (ic) head.append(ic);
        head.append(el("strong", "", n.name), el("span", "lv", `${lv}/${n.maxLevel}`));
        const pips = el("span", "pips");
        pips.style.setProperty("--n", String(n.maxLevel));
        for (let i = 0; i < n.maxLevel; i++) pips.append(el("i", `${i < lv ? "on" : ""}${n.tail && i >= n.tail.after ? " tail" : ""}`.trim()));
        if (n.tail) b.title = n.note;
        const note = el("span", "note", stepNote(n, lv));
        const total = boughtTotal(n.note, effectiveLevel(n, lv));
        b.append(head, pips, note);
        if (total && n.maxLevel > 1) note.append(el("b", "sum", `지금 ${total}`));
        // 잠긴 노드는 무엇을 사야 열리는지 보여 준다
        const need = Object.entries(n.requires ?? {})
          .filter(([r, rl]) => (profile[r] ?? 0) < rl)
          .map(([r, rl]) => `${META.nodes.find((x: MetaNode) => x.id === r)?.name ?? r} ${rl}`)
          .join(", ");
        const short = c !== null && unlocked && save.coins < c.cost;
        const foot = el("div", "nfoot");
        const price = el("span", "price");
        // '완료'·'○○ 필요'는 PC에서 그림만 남기고 아래 설명 줄이 말한다
        price.append(el("span", c === null || !unlocked ? "why" : "", c === null ? "완료" : !unlocked ? `${need} 필요` : `${c.cost} 코인`));
        foot.append(price);
        // 깎인 까닭(익힌 기술)은 위의 한 줄이 말한다. 모자랄 때는 얼마나 모자란지가 먼저다
        if (c !== null && unlocked && (short || c.shared)) foot.append(el("span", "off", short ? `${c.cost - save.coins} 모자람` : `−${Math.round((META.shareDiscount ?? 0) * 100)}%`));
        b.append(foot);
        const show1 = (): void => {
          metaNodeAt = n.id;
          const pic = icon(NODE_ICON[n.id] ?? n.id);
          const words = el("div", "what");
          const does = el("p", "does", lv >= n.maxLevel ? n.note : stepNote(n, lv));
          if (total && n.maxLevel > 1) does.append(el("b", "sum", `지금 ${total}`));
          words.append(el("strong", "", n.name), el("span", "lv", `${lv}/${n.maxLevel}`), does);
          const state = el("p", c === null ? "state done" : !unlocked ? "state shut" : short ? "state short" : "state buy", c === null ? "완료" : !unlocked ? `${need} 필요` : `${c.cost} 코인`);
          if (c !== null && unlocked && short) state.append(el("small", "", `${c.cost - save.coins} 모자람`));
          about.replaceChildren(...(pic ? [pic] : []), words, state);
        };
        tell.set(n.id, show1);
        b.addEventListener("focus", show1);
        b.addEventListener("mouseenter", show1);
        if (c !== null && !unlocked) b.classList.add("shut");
        // 코인만 모자란 노드는 잠긴 노드와 다르게 보인다 (다음 판 목표)
        if (short) b.classList.add("short");
        if (canBuy(n.id)) b.classList.add("buy");
        if (c === null) b.classList.add("done");
        // 여럿 가운데 눈이 먼저 갈 하나: 살 수 있으면 '추천', 모자라면 '다음 목표'와 모은 만큼의 막대
        if (next?.id === n.id) {
          b.classList.add("pick");
          b.append(el("span", "near-tag", next.buy ? "추천" : "다음 목표"));
          if (!next.buy) {
            const bar = el("i", "near-bar");
            bar.setAttribute("aria-hidden", "true");
            bar.style.setProperty("--p", `${Math.round((save.coins / next.cost) * 100)}%`);
            b.append(bar);
          }
        }
        col.append(b);
      }
      return col;
    }),
    "tree",
  );
  (tell.get(metaNodeAt) ?? tell.get(next?.id ?? "") ?? [...tell.values()][0])?.();
  const tabsHead = el("p", "tabs-head");
  tabsHead.append(
    el("strong", "", "누구를 키울까?"),
    el("span", "", "산 강화는 고른 친구에게만 붙는다"),
    el("span", "", "%는 그 친구가 익힌 만큼"),
    ...(rookie || (cheapest === null && total === 0) ? [] : [el("span", "", `다른 친구가 이미 익힌 공통 강화는 ${Math.round((META.shareDiscount ?? 0) * 100)}% 싸다`)]),
  );
  show([
    row([el("h2", "", "영구 강화"), coinPill(), el("span", "small", "코인은 모든 친구가 함께 쓴다"), next && !next.buy && !rookie ? saveUpHead(ch, next.id, next.cost) : el("strong", total > 0 ? "can-line" : "can-line none", total > 0 ? `지금 살 수 있는 강화 ${total}개` : cheapest !== null ? `다음 강화까지 ${cheapest - save.coins}코인` : "모두 익혔다")], "meta-head sticky-coins"),
    ...refundNotice(),
    // 친구 탭: 누구를 키우는지와 퍼센트의 뜻을 바로 위에 (설명 없이 얼굴과 0%만 있어 무엇인지 몰랐다)
    ...(rookie && open.length === 1 ? [] : [tabsHead, tabs]),
    ...(next && !next.buy && rookie ? [saveUpLine(ch, next.id, next.cost)] : rookie && next?.buy && total > 1 ? [adviceLine(ch, next.id, next.cost)] : save.runs > 0 && save.runs <= 3 ? [noteLine(next?.buy ? "무엇을 살지 모를 때는 '추천'부터. 노란 값이 지금 살 수 있는 강화고, 다음 판부터 붙는다." : "노란 값이 지금 살 수 있는 강화다. 산 강화는 다음 판부터 붙는다.")] : []),
    // 다 익힌 뒤에는 남은 코인을 쓸 곳을 알린다 (쓸 곳이 모두 화면 아래나 다른 화면이라 안 보였다)
    ...(rookie ? [] : cheapest === null && total === 0 ? [noteLine(open.every((c) => treeProgress(save, c) >= 1) ? "강화를 모두 익혔다. 남은 코인은 아래의 팡 반짝이와 방울 나라 꾸미기에 쓸 수 있다." : "이 친구의 강화는 모두 익혔다. 남은 코인은 아래의 팡 반짝이, 방울 나라 꾸미기, 다른 친구의 강화에 쓸 수 있다.")] : []),
    cols,
    ...(!rookie && decorOpen(save) ? [sparkleRow(ch, chName)] : []),
    row([about, row([quickStart(button(`${chName}로 시작`, () => startRun(ch))), button("친구 고르기", () => renderSelect(), "btn ghost", "select"), button("처음으로", () => renderTitle(), "btn ghost", "back")])], "meta-foot"),
  ], rookie ? "panel meta rookie" : "panel meta");
  // 처음 초점: 찾아 헤매지 않게 추천 칸에 (화면 밖이면 보이는 첫 단추에 그대로 둔다)
  const best = entering ? overlay.querySelector<HTMLElement>(".node.buy.pick") : null;
  if (best && (rookie || best.getBoundingClientRect().bottom <= innerHeight)) best.focus({ preventScroll: true });
  // 첫 판들에 '모으라'(다음 목표)일 때 첫 초점이 권하지 않는 칸에 가면 A 한 번에 코인이 샌다: 다음 판 단추에 둔다
  else if (entering && rookie && next && !next.buy) overlay.querySelector<HTMLElement>(".meta-foot .quick")?.focus({ preventScroll: true });
}

/**
 * 레벨업 창은 연쇄가 끝난 뒤에 띄운다 (11/26: 터지는 중에 갑자기 창이 떠서 놀랐다). 경험치가 차는 순간 "LEVEL UP!"과 바 반짝임은 바로 보이고,
 * 연쇄 인정 시간 중인 발사 적이 없고 마지막 팝 뒤 0.7초가 지나면 창을 띄운다. 길어져도 2초를 넘기지 않는다. 화면 전용 (시뮬은 그대로).
 * 보스 상자·클리어 뒤 선택지는 기다리지 않는다.
 */
const LEVEL_WAIT_MAX = 2;
const LEVEL_WAIT_QUIET = 0.7;
/** 카드 창보다 빛 고리를 먼저 보이는 시간 */
const LEVEL_PEEK = 0.15;
let levelWait: number | null = null;
let lastPopAt = -9;
function waitingForChain(game: Game): boolean {
  const ch = game.choices[0];
  if (!ch || ch.kind !== "levelup" || game.phase !== "play") return false;
  if (levelWait === null) {
    levelWait = game.time;
    foldStart();
    fx.push({ kind: "text", x: game.player.x, y: game.player.y - 60, t: 0, life: 1.6, color: "#7ee8ff", text: "LEVEL UP!", size: 1.5 });
    // 레벨업 별: 머리 위로 별 여덟 개가 퍼진다
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      fx.push({ kind: "star", x: game.player.x, y: game.player.y, t: 0, life: 0.8, color: k % 2 ? "#ffe14d" : "#7ee8ff", radius: 9, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130 - 30 });
    }
    sfx.levelUp();
    // 주인공 둘레로 빛 고리가 한 번 퍼지고 무기 칩이 차례로 튄다 (0.4초. 효과 줄이기에서는 생략)
    if (!stillMenu()) {
      // 연쇄가 없으면 카드 창이 바로 떠서 고리가 가려졌다: 판을 멈춘 채 고리만 잠깐 먼저 보인다.
      // 연쇄를 기다리는 동안에도 이 시간은 함께 흐르고, 잇달아 오른 레벨은 다시 기다리지 않는다 (levelWait은 다 고른 뒤에 지워진다)
      choiceHold = Math.max(choiceHold, LEVEL_PEEK);
      const at = { x: game.player.x, y: game.player.y, t: 0 };
      fx.push({ kind: "flash", ...at, life: 0.3, color: "#7ee8ff", radius: 92 });
      fx.push({ kind: "ring", ...at, life: 0.4, color: "#fff8e7", radius: 128 });
      fx.push({ kind: "ring", ...at, t: -0.07, life: 0.4, color: "#7ee8ff", radius: 156 });
      const ws = hudRefs?.whistle.parentElement;
      if (ws) {
        ws.classList.remove("hop");
        void ws.offsetWidth;
        ws.classList.add("hop");
      }
    }
    if (hudRefs) {
      hudRefs.lv.root.classList.remove("flash");
      void hudRefs.lv.root.offsetWidth;
      hudRefs.lv.root.classList.add("flash");
    }
  }
  if (game.time - levelWait >= LEVEL_WAIT_MAX) return false;
  const chaining = game.enemies.some((e) => !e.dead && e.state === "launched" && e.chainT > 0);
  return chaining || game.time - lastPopAt < LEVEL_WAIT_QUIET;
}

/** 생존형 스테이지 끝 카운트다운 (남은 5초부터 큰 숫자 5·4·3·2·1, 보스·엘리트형은 해당 없음) */
const COUNTDOWN_FROM = 5;
let lastCount = 0;
/** 배너 부제의 줄 수 (그릴 때 정해진다) */
let bannerLines = 1;
/** 엘리트 알림을 펼쳐 두는 시간. 화면을 가로지르던 띠가 방울과 주인공 위쪽을 2.5초 덮어, 시계 아래의 알약으로 바꿨다 (보스는 띠 그대로) */
const ELITE_NOTE = 1.6;
/** 작은 알림의 설명이 한 줄 늘 때 커지는 높이 */
const NOTE_LINE = 23;
/**
 * 화면 위쪽에 함께 뜨는 글의 자리를 위에서 아래로 나눈다: HUD(스테이지·시계·보스 체력) → 연쇄 총합 → 배너.
 * 세로 화면처럼 HUD와 배너 사이가 좁으면 연쇄 총합은 배너 아래로 간다. 판 위의 글(CHAIN 등)은 이 띠들을 비켜 뜬다.
 */
function topZones(scale: number): { bannerY: number; summaryY: number; all: [number, number][] } {
  const hudEnd = hudTop * (canvas.width / innerWidth) + 6 * scale;
  const tall = canvas.height > canvas.width;
  // 끝 카운트다운 숫자(위쪽)가 떠 있으면 배너는 그 아래로 (작은 알림은 가운데의 주인공도 비켜 더 아래로)
  const noteHalf = 36 + (bannerLines - 1) * (NOTE_LINE / 2);
  const bannerY = banner?.small ? (lastCount > 0 ? canvas.height * 0.7 : hudEnd + (14 + noteHalf) * scale) : Math.max(hudEnd + 54 * scale, canvas.height * (tall ? 0.16 : lastCount > 0 ? 0.42 : 0.3));
  const band: [number, number] | null = banner && screen === "play" ? [bannerY - (banner.small ? noteHalf : 50) * scale, bannerY + (banner.small ? noteHalf : 16 + bannerLines * 30) * scale] : null;
  const half = (chainSummary?.big ? 26 : 21) * scale;
  let summaryY = Math.max(hudEnd + half, canvas.height * 0.14);
  if (band && summaryY + half > band[0]) summaryY = band[1] + half + 4 * scale;
  const all: [number, number][] = [[-1e9, hudEnd]];
  if (chainSummary) all.push([summaryY - half, summaryY + half]);
  if (band) all.push(band);
  return { bannerY, summaryY, all: all.sort((a, b) => a[0] - b[0]) };
}

/** 글을 낱말에서 끊어 폭 안에 드는 줄로 나눈다 */
function wrapWords(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    const joined = last === undefined ? word : `${last} ${word}`;
    if (last !== undefined && ctx.measureText(joined).width <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** 작은 알림: 얼굴과 제목·설명을 알약 하나에 담아 시계 아래에 띄운다 (가운데 띠는 판을 가로로 다 가렸다). 설명이 길면 두 줄, 그래도 길면 글자를 줄인다 */
/** 설명 글의 폭: 되도록 좁게, 두 줄에 안 들면 넓게 */
const NOTE_W = [330, 400] as const;
/** 접혀서 얼굴만 남아 있는 시간 (초). 알림의 t는 읽는 시간에 이것을 더한 값이다 */
const NOTE_FOLD = 1;
function drawNote(b: NonNullable<typeof banner>, y: number, u: number, calm: boolean): void {
  const en = currentLang() === "en";
  const title = en ? translate(b.text) : b.text;
  const sub = en ? translate(b.sub) : b.sub;
  const face = b.pic ? 66 * u : 0;
  let room = 0;
  let px = 20 * u;
  let lines: string[] = [];
  ctx.save();
  // 두 줄 안에 들 때까지 글자를 조금씩 줄인다
  for (let q = 0; q < 9; q++, px *= q > 1 ? 0.94 : 1) {
    room = Math.min(NOTE_W[q === 0 ? 0 : 1] * u, canvas.width - face - 56 * u);
    ctx.font = `${Math.round(px)}px Jua, sans-serif`;
    lines = wrapWords(sub, room);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= room)) break;
  }
  // 둘째 줄에 낱말 하나만 남지 않게 폭을 고르게 나눈다
  if (lines.length === 2)
    for (let w = room * 0.55; w < room; w += room * 0.05) {
      const even = wrapWords(sub, w);
      if (even.length === 2) {
        lines = even;
        break;
      }
    }
  bannerLines = lines.length;
  const small = ctx.font;
  const big = `${Math.round(26 * u)}px "Bagel Fat One", Jua, sans-serif`;
  let tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.font = big;
  tw = Math.max(tw, ctx.measureText(title).width);
  // 접히는 동안 폭과 높이가 얼굴 칸으로 줄고, 글은 먼저 사라진다
  const shut = b.pic ? Math.min(1, Math.max(0, (NOTE_FOLD - b.t) / (calm ? 0.001 : 0.28))) : 0;
  const slim = shut * shut * (3 - 2 * shut);
  const full = (62 + (lines.length - 1) * NOTE_LINE) * u;
  const h = full + (62 * u - full) * slim;
  const wide = tw + face + 42 * u;
  const w = wide + (62 * u - wide) * slim;
  const age = calm ? 9 : (b.age ?? 9);
  const s = Math.min(1, age / 0.3) - 1;
  const drop = 1 + 2.7 * s ** 3 + 1.7 * s ** 2;
  ctx.globalAlpha = Math.min(1, b.t * 4) * Math.min(1, age / 0.12);
  ctx.translate(canvas.width / 2 - w / 2, y - full / 2 - (1 - drop) * 40 * u);
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 31 * u);
  ctx.strokeStyle = "#170f3a";
  ctx.lineWidth = 8 * u;
  ctx.stroke();
  ctx.fillStyle = "rgba(30,22,84,0.86)";
  ctx.fill();
  ctx.strokeStyle = b.small ?? "#7ee8ff";
  ctx.lineWidth = 3.5 * u;
  ctx.stroke();
  if (b.pic) ctx.drawImage(b.pic, (4 - 11 * slim) * u, h / 2 - 39 * u, 75 * u, 75 * u);
  if (shut > 0.4) {
    ctx.restore();
    return;
  }
  if (shut > 0) ctx.clip();
  ctx.globalAlpha *= 1 - shut / 0.4;
  ctx.translate(face + 17 * u, 0);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.font = big;
  ctx.strokeStyle = "#170f3a";
  ctx.lineWidth = 5 * u;
  ctx.strokeText(title, 0, 29 * u);
  ctx.fillStyle = "#ffe14d";
  ctx.fillText(title, 0, 29 * u);
  ctx.font = small;
  ctx.fillStyle = "#fff8e7";
  lines.forEach((l, i) => ctx.fillText(l, 0, (51 + i * NOTE_LINE) * u));
  ctx.restore();
}

/** 새 작은 알림을 띄워도 되는가: 아무 띠도 없거나, 앞의 알림이 다 읽혀 얼굴만 남았다 */
const noteFree = (): boolean => !banner || (banner.small !== undefined && banner.t <= NOTE_FOLD);

/** 돌풍 알림의 그림: 부는 쪽을 가리키는 도톰한 화살표와 바람결 둘 */
function windPic(ang: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 180;
  const x = c.getContext("2d");
  if (!x) return c;
  x.translate(90, 90);
  x.rotate(ang);
  x.lineCap = x.lineJoin = "round";
  for (const [col, w] of [["#170f3a", 24], ["#bfeaff", 11]] as const) {
    x.strokeStyle = col;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(-62, -36);
    x.lineTo(-14, -36);
    x.moveTo(-62, 36);
    x.lineTo(-14, 36);
    x.stroke();
  }
  x.beginPath();
  for (const [dx, dy] of [[-66, -14], [6, -14], [6, -46], [66, 0], [6, 46], [6, 14], [-66, 14]] as const) x.lineTo(dx, dy);
  x.closePath();
  x.strokeStyle = "#170f3a";
  x.lineWidth = 16;
  x.stroke();
  x.fillStyle = "#7ee8ff";
  x.fill();
  return c;
}

function drawCountdown(game: Game, scale: number): void {
  const st = game.stage;
  const left = st ? st.duration - game.time : Infinity;
  if (!st || (st.clear ?? "survive") !== "survive" || game.phase !== "play" || screen !== "play" || left <= 0 || left > COUNTDOWN_FROM) {
    lastCount = 0;
    return;
  }
  const n = Math.ceil(left);
  // 그 숫자가 나온 지 얼마나 됐나 (0 → 1): 처음에 크게 떠서 작아진다
  const p = 1 - (left - (n - 1));
  if (n !== lastCount) {
    lastCount = n;
    sfx.tick(n === 1);
  }
  const k = 1 + 0.55 * (1 - p) * (1 - p);
  // 가운데가 아니라 위쪽에: 플레이어와 첫 공격 예고를 가리지 않게
  const cy = canvas.height * (canvas.height > canvas.width ? 0.2 : 0.24);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = 0.55 + 0.4 * (1 - p);
  ctx.font = `${Math.round(120 * scale * k)}px "Bagel Fat One", Jua, sans-serif`;
  ctx.lineWidth = 8 * scale;
  ctx.lineWidth = 14 * scale;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(23,15,58,0.9)";
  ctx.strokeText(String(n), canvas.width / 2, cy);
  ctx.fillStyle = n <= 2 ? "#ff7ac3" : "#ffe14d";
  ctx.fillText(String(n), canvas.width / 2, cy);
  ctx.restore();
}

function renderChoice(): void {
  if (!g) return;
  validateFrontChoice(g);
  const ch = g.choices[0];
  if (!ch) return;
  choiceShown = true;
  foldStart();
  sfx.levelUp();
  const pick = (i: number): void => {
    const c = ch.cards[i]!;
    if (needsBranch(g!, c)) return renderBranch(i);
    resolveChoice(g!, i);
    choiceFx();
    choiceShown = false;
    finishChoice();
    // 고른 것을 바로 적는다: 강제로 꺼도 다시 뽑아 고를 수 없다
    saveLive();
  };
  const cards = row(
    ch.cards.map((c, i) => {
      const info = cardInfo(g!, c);
      // 반짝 카드는 금색 테, 한계 돌파는 하늘색 테로 구별한다 (보통 카드와 똑같이 보였다)
      const b = button("", () => pick(i), c.kind === "prism" ? "card card-prism" : c.kind === "boon" || c.kind === "burst" ? "card card-boon" : c.kind === "surge" ? "card card-surge" : "card");
      b.dataset.key = String(i + 1);
      b.dataset.kind = c.kind;
      const moves = statMoves(cardStats(g!, c));
      b.append(cardHead(cardIcon(c), info.tag, i + 1), cardTitle(info.title), cardBody(info.body, saidByNumbers(c)), ...moves);
      duoMark(g!, c, b);
      return b;
    }),
    "cards",
  );
  // 한꺼번에 오른 레벨업이 몇 번 더 남았는지 (보스 경험치 등)
  let more = 0;
  while (ch.kind === "levelup" && g.stats.xp >= xpTotalFor(g.player.level + 1 + more)) more++;
  // 첫 카드 창에는 고르는 법만, 다시 뽑기는 그다음 창에서 (한 번에 하나씩)
  const learning = wantsFirst(save, "@levelup") || firstOpen["@levelup"] === firstKey("@levelup");
  show([el("p", "eyebrow", ch.kind === "chest" ? "보물 상자" : `LEVEL UP · Lv${ch.level}${more > 0 ? ` · 레벨업 ${more}번 더` : ""}`), el("h2", "", ch.kind === "chest" ? "상자에서 하나" : "하나를 고른다"), ...(ch.kind === "levelup" ? (COARSE
    ? firstNote("@levelup", "방울을 터뜨려 경험치가 차면 하나를 골라 세진다. 카드를 톡 치면 고른다")
    : firstNote("@levelup", "방울을 터뜨려 경험치가 차면 하나를 골라 세진다. 숫자 키 1·2·3으로도 고른다", "방울을 터뜨려 경험치가 차면 하나를 골라 세진다. 방향 패드로 옮기고 A로 고른다")) : []), ...(!learning && ch.cards.some((c) => c.kind === "prism") ? firstNote("@prism", "드물게 오는 무지개 카드다. 고르면 이번 판 끝까지 남는다") : []), ...(ch.kind === "levelup" && !learning && canReroll(g) && !ch.cards.some((c) => c.kind === "prism") ? firstNote("@reroll", "마음에 드는 카드가 없으면 다시 뽑는다. 한 판에 두 번까지") : []), cards, ...rerollRow()]);
}

/** 레벨업 창의 '다시 뽑기' 단추. 키 모양은 지금 쓰는 쪽만 (패드면 Y, 키보드면 R, 손가락이면 없음). 다 쓰면 흐리게 남아 카드 자리가 흔들리지 않는다 */
function rerollRow(): HTMLElement[] {
  if (!g || g.choices[0]?.kind !== "levelup") return [];
  const b = button("", () => {
    if (!rerollChoice(g!)) return;
    renderChoice();
    saveLive();
  }, "btn ghost later redraw");
  // 키 이름은 다른 단추처럼 글 뒤에
  b.append(el("span", "", "다시 뽑기"), el("small", "", `${g.player.cardRerolls}번 남음`));
  if (!COARSE) b.append(...byInput("R", "Y", "kbd"));
  b.disabled = !canReroll(g);
  b.dataset.key = "r";
  return [row([b])];
}

/** 상점에서 Lv4가 되는 무기를 살 때의 갈래 선택 */
function renderShopBranch(st: ShopState, i: number): void {
  const c = st.items[i]!.card;
  branchScreen(c, (b) => {
    st.items[i]!.card = { ...c, branch: b } as Card;
    soldInfo.set(st.items[i]!, cardInfo(g!, st.items[i]!.card));
    buy(g!, st, i);
    checkAchievements();
    renderShop();
  }, () => renderShop());
}

/** 선택을 하나 고른 뒤: 상자에서 남은 창이 더 있으면 이어서, 없으면 상자 화면으로 돌아가거나 오버레이를 닫는다 */
function finishChoice(): void {
  if (afterChoice) {
    if (g && g.choices.length > 0) return renderChoice();
    const back = afterChoice;
    afterChoice = null;
    return back();
  }
  hideOverlay();
}

function renderBranch(i: number): void {
  if (!g) return;
  const c = g.choices[0]!.cards[i]!;
  branchScreen(c, (b) => {
    resolveChoice(g!, i, b);
    choiceFx();
    choiceShown = false;
    finishChoice();
  });
}

function branchScreen(c: Card, onPick: (b: "A" | "B") => void, onBack?: () => void): void {
  if (!g) return;
  if (c.kind !== "weaponUp") return;
  const w = g.weapons.find((x) => x.def.id === c.id)!;
  const opts = (["A", "B"] as const).map((b, k) => {
    const lv4 = weaponLevel(w.def, 4, b);
    const lv7 = weaponLevel(w.def, MAX_LEVEL, b);
    const btn = button("", () => onPick(b), "card", "branch");
    btn.dataset.key = String(k + 1);
    btn.dataset.weapon = w.def.id;
    btn.dataset.kind = "branch";
    btn.append(cardHead(icon(w.def.id), "새 스타일", k + 1), el("strong", "", lv4.note.split(":")[0] ?? b), // 이름은 위에 있으니 설명 앞의 "이름:"은 뺀다 (영어는 옮긴 뒤에 뺀다)
    el("span", "", (currentLang() === "en" ? translate(lv4.note) : lv4.note).replace(/^[^:]+: /, "").replace(/^[a-z]/, (ch) => ch.toUpperCase())), el("span", "small", `끝까지 키우면: ${lv7.note}`));
    return btn;
  });
  show([el("p", "eyebrow", `${weaponName(w.def.id)} Lv4`), el("h2", "", "어떻게 키울까?"), row(opts, "cards"), el("p", "small", "진화해도 고른 스타일의 Lv7 효과는 남는다."), ...(onBack ? [row([button("취소", onBack, "btn ghost", "back")])] : [])]);
}

const SURGE_NAMES = { knock_power: "파워", area: "무기 범위", chain_radius: "연쇄 범위", move_speed: "이동 속도" } as const;

/** 방금 고른 레벨업 카드의 연출 (이벤트는 다음 틱 시작에 지워지므로 여기서 바로 읽는다) */
function choiceFx(): void {
  if (!g) return;
  // 카드를 고르면 레벨이 오른 것과 진화를 여기서 확인한다 (그 사건은 다음 틱에 지워진다)
  checkAchievements();
  const e = g.events[g.events.length - 1];
  if (e?.type === "level-up") levelUpFx(g, e.level);
}

function renderPause(): void {
  if (!paused && !botOnly()) sfx.pause(0);
  paused = true;
  saveLive();
  // 지금 빌드: 폰에서는 HUD의 무기 목록을 짧게 줄였으므로 갈래와 패시브는 여기서 본다
  const build: HTMLElement[] = [];
  if (g) {
    const game = g;
    const combos = activeCombos(game.weapons.map((w) => w.def.id));
    const surges = (Object.entries(game.player.surge) as [keyof typeof SURGE_NAMES, number][]).filter(([, n]) => (n ?? 0) > 0);
    const extra: HTMLElement[] = [
      ...combos.map((c) => chip(pairIcon(c.weapons), c.name, c.desc, "duo")),
      ...(forkNow() ? [chip(icon(`fork_${forkNow()!}`), FORK_NAME[forkNow()!], `${forkNow() === "crowd" ? "방울이 더 자주 몰려오고 골드를 더 번다" : "최대 체력이 줄었다"} · ${run!.fork!.until - run!.stageIndex}스테이지 남음`, `fork ${forkNow()!}`)] : []),
      ...(game.player.prisms ?? []).map((id) => chip(cardIcon({ kind: "prism", id }), cardInfo(game, { kind: "prism", id }).title, "무지개", "boon")),
      ...(game.player.boons ?? []).map((id) => chip(icon("boon"), cardInfo(game, { kind: "boon", id }).title, "이번 스테이지", "boon")),
      ...surges.map(([k, n]) => chip(icon("surge"), SURGE_NAMES[k], `×${n}`, "surge")),
      ...(run?.pranks ?? []).map((id) => chip(icon("prank"), PRANK_TEXT[id].name, "장난", "prank-on")),
      ...(stageNews ? [chip(uiIcon("lang"), stageNews.name, stageNews.text, "news")] : []),
    ];
    const st = game.stage;
    const secs = st ? Math.max(0, Math.ceil(st.duration - game.time)) : 0;
    const elites = st?.elites?.length ?? 0;
    // 지금 무엇을 하면 되는지가 맨 위. 시작 띠는 몇 초 뒤에 사라져, 멈춰 놓고 볼 곳이 없었다
    const aims: HTMLElement[] = st ? [
      chip(uiIcon("flag"), stageGoal(st), st.clear === "boss" ? "" : st.clear === "elites" ? `${Math.min(game.stats.elitesKilled, elites)}/${elites}` : `남은 시간 ${clockText(secs)}`),
      ...(mission ? [chip(uiIcon("chain"), `도전: ${missionGoal()}`, mission.done ? "✔" : `${mission.got}/${mission.need} · 골드 +${MISSION.gold}`, mission.done ? "evo" : "")] : []),
      ...(stageDare ? [chip(uiIcon("skull"), `도전 카드: ${DARES[stageDare].name}`, DARES[stageDare].risk)] : []),
    ] : [];
    const left = [
      ...(aims.length > 0 ? [group(uiIcon("flag"), "이번 목표", aims, "aims")] : []),
      group(icon("power"), "무기", game.weapons.map((w) => chip(icon(w.def.id, w.level.lv === "evo"), weaponName(w.def.id), [w.level.branch ? branchName(w.def.id, w.level.branch) : "", w.level.lv === "evo" ? evoName(w.def.id) : lvText(w.level.lv)].filter(Boolean).join(" · "), w.level.lv === "evo" ? "evo" : "")), "weapons-now"),
      ...(Object.keys(game.player.passives).length > 0 ? [group(icon("vigor"), "패시브", Object.entries(game.player.passives).map(([id, lv]) => chip(icon(id), PASSIVES[id]?.name ?? id, `Lv${lv}`)))] : []),
      ...(extra.length > 0 ? [group(icon("boon"), "덤", extra, "extras")] : []),
      ...(run && !run.dev && !run.daily ? [group(icon("gold"), "친구 미션", liveQuests().map((q) => chip(icon(CHARACTERS[run!.character]!.startWeapon), q.text, q.done ? "✔" : questProgress(q), q.done ? "evo" : "")), "quests-now")] : []),
    ];
    build.push(
      ...left,
      keyTable(true),
    );
  }
  const title = el("div", "pause-head");
  const pic = run ? faceImg(run.character, "pause-face") : null;
  const words = el("div", "");
  words.append(
    el("p", "eyebrow", run ? `일시정지 · ${run.daily ? `${challengeName(run.daily)} · ` : ""}${run.hard ? "HARD · " : ""}${run.endless ? "끝없는 밤 · " : ""}${run.pranks?.length ? `장난 ${run.pranks.length}개 · ` : ""}STAGE ${run.stageIndex + 1}` : "일시정지"),
    el("h2", "", "PAUSE"),
    ...(run ? [el("p", "small", `${CHAR_NAME[run.character] ?? run.character} · ${CHAR_LINE[run.character] ?? ""}`)] : []),
  );
  if (pic) title.append(pic);
  title.append(words);
  // 이번 판 기록: 지금 스테이지 몫까지 (스테이지를 넘긴 것은 run에 더해져 있다)
  if (run && g) {
    const now = stageClosed ? 0 : 1;
    title.append(row([
      stat("bubble", "터뜨린 방울", run.popped + now * g.stats.poppedEnemies),
      stat("chain", "가장 긴 연쇄", Math.max(run.bestChain, g.stats.maxChain)),
      stat("bank", "쿠션 팡", run.cushionPops + now * g.stats.cushionPops),
    ], "stat-row"));
  }
  show([
    title,
    ...build,
    row([button("계속", () => resume(), "btn", "resume"), button("설정", () => renderSettings(() => renderPause()), "btn ghost", "settings"), ...(run && !run.dev ? [button("접고 다시 하기", () => renderQuit(true), "btn ghost", "restart")] : []), button("포기하고 결과로", () => (run && !run.dev ? renderQuit(false) : finishRun(false)), "btn ghost", "give-up")]),
  ], "panel pause");
}

/** 판을 끝내는 두 단추는 한 번 더 묻는다: '설정' 바로 옆이라 잘못 누르면 오래 온 판이 그대로 끝났다. Esc와 '돌아가기'는 일시정지로 */
function renderQuit(again: boolean): void {
  if (!run) return;
  const yes = button(again ? "접고 다시 하기" : "포기하고 결과로", () => (again ? restartRun() : void finishRun(false)), "btn ghost danger", "quit-yes");
  show([
    el("h2", "", again ? "처음부터 다시 할까?" : "이 판을 끝낼까?"),
    el("p", "", `STAGE ${run.stageIndex + 1}까지 온 판이 여기서 끝난다. 이어 할 수 없다.`),
    el("p", "small", "지금까지의 코인과 기록은 남는다."),
    row([button("돌아가기", () => renderPause(), "btn", "back"), yes]),
  ], "panel quit");
  // show()는 글이 같은 단추에 초점을 돌려주는데, 일시정지의 단추와 빨간 단추의 글이 같아 Enter(패드 A) 두 번에 판이 끝났다
  overlay.querySelector<HTMLButtonElement>('button[data-act="back"]')?.focus({ preventScroll: true });
}

/* ───────── 설정: 볼륨·UI 크기·전체 화면 ───────── */
const UI_KEY = "pop-club-survivors-ui-scale";
/** 0이면 화면 높이에 맞춰 자동 */
let uiPref = (() => {
  try {
    return Number(localStorage.getItem(UI_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
})();
const UI_STEPS = [0, 1, 1.25, 1.5, 1.75, 2];
const SHAKE_KEY = "pop-club-survivors-shake";
let shakeOn = (() => {
  try {
    return localStorage.getItem(SHAKE_KEY) !== "off";
  } catch {
    return true;
  }
})();
const AIM_KEY = "pop-club-survivors-aim";
const AIM_LABEL: Record<AimMode, string> = { off: "꺼짐", soft: "약하게", auto: "자동" };
const AIM_HELP: Record<AimMode, string> = { off: "겨눈 곳으로 그대로 던진다", soft: "가까운 같은 색 쪽으로 조금 끌린다", auto: "겨누는 것은 맡기고 던지기만 한다" };
const FX_HELP: Record<FxMode, string> = { auto: "게임이 느려질 때만 줄인다", on: "반짝임과 조각을 늘 줄인다", off: "느려져도 줄이지 않는다" };
let aimMode: AimMode = (() => {
  try {
    const v = localStorage.getItem(AIM_KEY) as AimMode;
    return AIM_MODES.includes(v) ? v : "off";
  } catch {
    return "off";
  }
})();
const CVD_KEY = "pop-club-survivors-color-assist";
let colorAssist = (() => {
  try {
    return localStorage.getItem(CVD_KEY) === "on";
  } catch {
    return false;
  }
})();
setColorAssist(colorAssist);
installUiIcons();
/**
 * UI 배율. 자동이면 어느 화면에서나 메뉴가 1280×720에서 보던 만큼 화면을 채운다 (1080p 1.5배, 1440p 2배, 4K 3배).
 * 전에는 높이 ÷ 900이라 1080p에서 창이 화면 너비의 절반도 안 됐다. 옆이 좁은 화면(4:3)에서는 너비를 따른다.
 * 배율로 나눈 높이가 낮으면 .short를 달아 빽빽한 배치로 바꾼다 (창 크기로 재는 @media는 배율을 모른다).
 */
/** 결과 화면은 한 화면에 (result-fit.ts) */
function fitResultScreen(): void {
  const fit = (): void => fitResult(overlay, (n) => `새 소식 ${n}개 보기`);
  fit();
  // 영어는 글이 바로 뒤에 옮겨진다(web/i18n.ts): 옮긴 글의 길이로 다시 잰다 (한국어 길이로 재어 영어 창이 넘쳤다)
  if (currentLang() === "en") queueMicrotask(() => screen === "result" && fit());
}

function applyUiScale(): void {
  const ui = uiPref > 0 ? chosenUiScale(uiPref, innerWidth, innerHeight, COARSE) : autoUiScale(innerWidth, innerHeight, COARSE);
  document.documentElement.style.setProperty("--ui", ui.toFixed(3));
  document.documentElement.classList.toggle("short", innerHeight / ui <= 800);
  // 글자를 키워 안쪽 폭이 좁아진 PC 창: 창 폭(@media)은 그대로라 따로 표시한다
  document.documentElement.classList.toggle("narrow", !COARSE && innerWidth > 900 && innerWidth / ui < 1100);
}
// 데스크톱판은 창 전체 화면 하나만 쓴다 (F11·Alt+Enter·설정 버튼이 같은 상태를 본다)
function fullscreenOn(): boolean {
  return desktop ? desktop.isFullscreen() : !!document.fullscreenElement;
}
function toggleFullscreen(): void {
  if (desktop) desktop.toggleFullscreen();
  else if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen().catch(() => {});
}
function renderKeys(back: () => void): void {
  const again = (): void => renderKeys(back);
  show([
    el("p", "eyebrow", "설정"),
    row([el("h2", "", "키 설정")], "set-head"),
    el("p", "small", rebinding ? "바꿀 키를 누른다 (Esc: 그만두기). 다른 동작이 쓰는 키면 서로 맞바뀐다." : "바꿀 동작을 고른 뒤 새 키를 누른다. 방향키 이동, 마우스 조준·던지기, Esc 일시정지, 숫자 키 카드 고르기는 그대로다."),
    row(ACTIONS.map((a) => {
      const waiting = rebinding?.action === a.id;
      const b = button(waiting ? "키를 누르자…" : keyLabel(binds[a.id]), () => {
        rebinding = { action: a.id, done: again };
        again();
      }, `btn ghost toggle${waiting ? " waiting" : ""}`);
      b.setAttribute("aria-label", `${a.name}: ${keyLabel(binds[a.id])}. 눌러서 바꾸기`);
      return row([el("span", "set-label", a.name), row([b], "set-ctl")], "row set-row");
    }), "set-grid"),
    row([
      button("기본값으로", () => {
        for (const a of ACTIONS) binds[a.id] = a.def;
        saveBinds();
        again();
      }, "btn ghost"),
      button("뒤로", () => {
        rebinding = null;
        back();
      }, "btn ghost", "back"),
    ]),
  ], "panel settings");
}

/** 설정 화면을 다시 그리는 함수 (창 전체 화면이 F11로 바뀌면 글자를 맞춘다) */
let settingsAgain: (() => void) | null = null;
/** 언어 줄의 이름은 어느 언어에서나 알아보게 둘 다 적고 옮기지 않는다 */
function languageLabel(): HTMLElement {
  const s = el("span", "set-label", "언어 · Language");
  s.dataset.noTranslate = "";
  return s;
}

/** 가져오기 전의 세이브 (되돌리기용) */
const BEFORE_KEY = `${SAVE_KEY}-before-import`;
function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 세이브를 바꾼다. 다시 켜지 않고 그 자리에서 (다시 켜면 방금 쓴 저장이 빠지는 때가 있었다) */
function replaceSave(next: SaveData): void {
  try {
    localStorage.setItem(BEFORE_KEY, serializeSave(save));
  } catch {
    // 남길 수 없어도 바꾸기는 한다
  }
  save = next;
  markDexSeen(save);
  writeSave(store, save);
  setLang(save.lang ?? defaultLang(navigator.language));
  renderTitle();
}

/** 세이브 내보내기·가져오기 (설정). 패드는 단추로, 글 붙여넣기는 마우스·키보드로 */
function renderSaveData(back: () => void, note = "", text = serializeSave(save), pending: SaveData | null = null): void {
  screen = "meta";
  const again = (n: string, t = area.value, p: SaveData | null = null): void => renderSaveData(back, n, t, p);
  const area = document.createElement("textarea");
  area.className = "field";
  area.rows = 4;
  area.value = text;
  area.setAttribute("aria-label", "세이브 글");
  area.addEventListener("keydown", (e) => e.stopPropagation());
  const read = (): void => {
    const r = parseSave(area.value);
    if (!area.value.trim()) again("글이 비어 있다. 옮겨 올 세이브 글을 붙여넣자. 지금 세이브는 그대로다.");
    else if (!r.ok) again(r.newer ? "더 새 버전의 게임에서 만든 세이브다. 게임을 최신으로 올린 뒤 가져오자. 지금 세이브는 그대로다." : "읽을 수 없는 세이브다. 처음부터 끝까지 다 복사했는지 보자. 지금 세이브는 그대로다.");
    else again("", area.value, r.save);
  };
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;
  file.addEventListener("change", () => {
    void file.files?.[0]?.text().then((t) => {
      area.value = t;
      read();
    });
  });
  const before = stored(BEFORE_KEY);
  const broken = stored(BROKEN_KEY);
  const summary = (title: string, s: SaveData, cls = ""): HTMLElement => {
    const c = el("div", `save-card ${cls}`.trim());
    c.append(el("strong", "", title), row([stat("flag", "판", num(s.runs)), stat("trophy", "완주", num(s.wins)), stat("coin", "코인", num(s.coins))], "stat-row"));
    return c;
  };
  show([
    el("p", "eyebrow", "설정"),
    el("h2", "", "세이브"),
    el("p", "small", "다른 기기로 옮기거나 따로 남겨 둘 때. 아래 글이 지금 세이브다."),
    ...(note ? [el("p", "notice", note)] : []),
    area,
    row([
      button("복사", () => {
        area.select();
        void navigator.clipboard?.writeText(area.value).catch(() => {});
        again("복사했다 (안 되면 글 상자를 길게 눌러 복사)");
      }, "btn ghost"),
      button("파일로 저장", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([serializeSave(save)], { type: "application/json" }));
        a.download = "pop-club-survivors-save.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        // 막힌 곳(웹 미리보기 등)에서는 아무 일도 안 일어날 수 있어 복사 길을 함께 알린다
        again("파일 저장을 시작했다. 안 되면 '복사'로 글을 남기자");
      }, "btn ghost", "save-file"),
      button("파일 불러오기", () => file.click(), "btn ghost", "load-file"),
      button("붙여넣은 글 읽기", read, "btn ghost", "read-save"),
    ]),
    file,
    ...(pending
      ? [
          row([summary("지금", save), summary("가져올 것", pending, "next")], "save-pair"),
          row([button("이 세이브로 바꾸기", () => replaceSave(pending), "btn", "replace-save"), button("그만두기", () => renderSaveData(back), "btn ghost", "keep-save")]),
        ]
      : []),
    ...(before || broken
      ? [row([
          ...(before ? [button("가져오기 전 세이브 보기", () => again("가져오기 전 세이브다. 되돌리려면 '붙여넣은 글 읽기'", before), "btn ghost")] : []),
          ...(broken ? [button("읽지 못한 원본 보기", () => again("읽지 못했던 원본이다. 따로 저장해 두자", broken), "btn ghost")] : []),
        ])]
      : []),
    row([button("뒤로", back, "btn ghost", "back"), button("저장 지우기", () => renderWipe(() => renderSaveData(back)), "btn ghost wipe-open", "wipe-open")]),
  ], "panel savedata");
}

/** 저장 지우기 확인. 기본 초점은 '취소', '지우기'는 두 번 눌러야 한다 */
function renderWipe(back: () => void, note = ""): void {
  screen = "meta";
  let armedAt = 0;
  const yes = button("지우기", () => {
    if (!armedAt) {
      armedAt = performance.now();
      yes.textContent = "한 번 더 누르면 지운다";
      return;
    }
    // 두 번 누르기(더블 클릭·패드 떨림)가 한 번에 지나가지 않게
    if (performance.now() - armedAt < 500) return;
    if (!wipeProgress()) renderWipe(back, "지우지 못했다. 지금 세이브는 그대로다.");
  }, "btn ghost danger", "wipe-yes");
  // Enter를 누르고 있으면 click이 잇달아 온다: 누른 채로는 지워지지 않게
  yes.addEventListener("keydown", (e) => e.repeat && e.preventDefault());
  show([
    el("p", "eyebrow", "설정"),
    el("h2", "", "저장을 지울까?"),
    ...(note ? [el("p", "notice", note)] : []),
    el("p", "", "친구 · 코인 · 강화 · 기록 · 도감이 모두 처음으로 돌아간다. 되돌릴 수 없다."),
    el("p", "small", "남겨 두려면 먼저 '취소'하고 '복사'나 '파일로 저장'으로 내보내자."),
    el("p", "small", desktop?.steam ? "소리 · 화면 · 키 · 언어 설정과 스팀 업적은 그대로 남는다." : "소리 · 화면 · 키 · 언어 설정은 그대로 남는다."),
    row([button("취소", back, "btn", "back"), yes]),
  ], "panel quit");
  overlay.querySelector<HTMLButtonElement>('button[data-act="back"]')?.focus({ preventScroll: true });
}

/** 진행을 모두 지우고 제목으로. 데스크톱판에서 파일에 못 쓰면 false이고 아무것도 바꾸지 않는다 (다음에 켤 때 옛 파일이 되살아난다) */
function wipeProgress(): boolean {
  const fresh: SaveData = { ...newSave(), ...(save.lang ? { lang: save.lang } : {}) };
  const text = serializeSave(fresh);
  if (desktop?.wipeSave && !desktop.wipeSave(text)) return false;
  try {
    localStorage.setItem(SAVE_KEY, text);
    // 한 벌 전·가져오기 전·못 읽은 원본에 옛 진행이 남으면 되살아난다. 설정(소리·화면·키)은 둔다
    for (const key of [`${SAVE_KEY}-prev`, BEFORE_KEY, BROKEN_KEY, UNSYNCED_KEY, HINT_KEY, TRIED_KEY, PRANK_KEY, DEX_SEEN_KEY]) localStorage.removeItem(key);
  } catch {
    // 브라우저 저장소를 못 쓰면 지금 창의 것만 새로 시작한다
    if (!desktop) return false;
  }
  save = fresh;
  run = null;
  saveBroken = saveRecovered = false;
  setHardMode(false);
  startDexSeen(save);
  renderTitle();
  return true;
}

/** 조작 안내 (설정·일시정지). 키를 바꿨으면 바꾼 키로 */
function keyHint(): string {
  return COARSE
    ? "이동 누르고 끌기 · 던지기 톡 · 공 바꾸기 '바꾸기' 버튼 · 입바람 '후!' 버튼"
    : `이동 ${keyLabel(binds.up)}${keyLabel(binds.left)}${keyLabel(binds.down)}${keyLabel(binds.right)}/방향키 · 조준 마우스 · 던지기 클릭/${keyLabel(binds.throw)} · 공 바꾸기 오른쪽 클릭/${keyLabel(binds.swap)} · 입바람 ${keyLabel(binds.whistle)} · 일시정지 Esc · 카드 1/2/3`;
}
/** 조작표 (설정·일시정지): 동작마다 키보드와 게임패드를 위아래로. 손가락으로 할 때는 글 한 줄이 더 짧다 */
function keyTable(only = false): HTMLElement {
  if (COARSE) {
    const box = el("div", "");
    box.append(el("p", "small keys", keyHint()));
    return box;
  }
  const k = (a: Action): string => keyLabel(binds[a]);
  const cols: [string, string, string][] = [
    ["이동", `${k("up")}${k("left")}${k("down")}${k("right")} · 방향키`, "왼쪽 스틱"],
    ["조준", "마우스", "오른쪽 스틱"],
    ["던지기", `클릭 · ${k("throw")}`, "RT · A"],
    ["공 바꾸기", `오른쪽 클릭 · ${k("swap")}`, "LB · X"],
    ["입바람", k("whistle"), "RB · B"],
    ["일시정지", "Esc", "Start"],
    ["카드 고르기", "1 · 2 · 3", "방향 패드 · A"],
  ];
  const box = el("div", "keytable");
  const col = (head: HTMLElement, a: HTMLElement, b: HTMLElement): void => {
    const c = el("div", "keycol");
    // 일시정지에서는 지금 쓰는 쪽만, 설정에서는 견주어 보게 둘 다
    if (only) a.classList.add("by-key"), b.classList.add("by-pad");
    c.append(head, a, b);
    box.append(c);
  };
  col(el("span", ""), uiIcon("key"), uiIcon("pad"));
  for (const [name, key, pad] of cols) col(el("span", "", name), el("kbd", "", key), el("kbd", "pad", pad));
  return box;
}

/** 버전과 제3자 저작물 고지 (글꼴 라이선스는 게임 안에서도 볼 수 있어야 한다) */
function renderAbout(back: () => void): void {
  settingsAgain = () => renderAbout(back);
  // 고지 글은 삼천 px가 넘는다: 접어 두고 찾는 사람만 편다
  const license = el("details", "license");
  license.append(el("summary", "", "라이선스와 제3자 저작물 고지"), noticeText());
  show([
    el("p", "eyebrow", "설정"),
    el("h2", "", "정보"),
    currentLang() === "en" ? logoEl(...(translate(GAME_TITLE).split(/ (?=\S+$)/) as [string, string])) : logoEl(GAME_TITLE),
    el("p", "about-line", `버전 ${__APP_VERSION__}`),
    el("p", "about-line", "만든 곳 Pop Club"),
    license,
    row([button("뒤로", back, "btn ghost", "back")], "row meta-foot"),
  ], "panel about");
}

/** 고지 글은 원문 그대로: 영어 화면의 번역기가 긴 글을 훑으면 화면이 멈췄다 */
function noticeText(): HTMLElement {
  // 영어 화면에서는 고지 머리의 한국어 두 줄을 뺀다
  const pre = el("pre", "notices", currentLang() === "en" ? notices.replace(/ \(팡클럽\)/, "").replace(/^제3자 저작물 고지\r?\n/m, "") : notices);
  pre.dataset.noTranslate = "";
  pre.dataset.noTranslate = "";
  return pre;
}

const SET_TABS: [string, UiIcon][] = [["소리", "sound"], ["화면", "full"], ["조작", "key"], ["보기 편하게", "color"]];
let settingsTab = "소리";
/** 설정의 묶음 하나만 보인다 */
function openSet(title: string): void {
  settingsTab = title;
  for (const g of overlay.querySelectorAll<HTMLElement>(".set-group")) g.hidden = g.dataset.set !== title;
  const keysBox = overlay.querySelector<HTMLElement>(".panel.settings .keytable");
  if (keysBox) keysBox.hidden = title !== "조작";
  for (const b of overlay.querySelectorAll<HTMLElement>(".set-tab")) {
    b.classList.toggle("on", b.dataset.setTab === title);
    b.setAttribute("aria-pressed", String(b.dataset.setTab === title));
  }
}
/** 패드 LB·RB: 옆 묶음으로 */
function stepSet(dir: number): void {
  const list = [...overlay.querySelectorAll<HTMLElement>(".set-tab")];
  if (list.length === 0) return;
  const i = list.findIndex((b) => b.classList.contains("on"));
  const to = list[(i + dir + list.length) % list.length]!;
  to.click();
  focusMenu(to);
}

function renderSettings(back: () => void): void {
  const again = (): void => renderSettings(back);
  settingsAgain = again;
  /** 설정 한 줄: 그림 · 이름 · 단추 */
  const line = (ic: UiIcon, label: string | HTMLElement, ...controls: HTMLElement[]): HTMLElement =>
    row([uiIcon(ic), typeof label === "string" ? el("span", "set-label", label) : label, row(controls, "set-ctl")], "row set-row");
  /** 이름 아래의 작은 도움말 */
  const labelWith = (label: string, help: string): HTMLElement => {
    const e = el("span", "set-label", label);
    e.append(el("small", "set-help", help));
    return e;
  };
  const volRow = (label: string, kind: "sfx" | "music", help: string): HTMLElement => {
    const v = Math.round(getVolume(kind) * 10);
    const minus = button("−", () => {
      setVolume(kind, (v - 1) / 10);
      if (kind === "sfx") sfx.stick();
      again();
    }, "btn ghost toggle");
    const plus = button("+", () => {
      setVolume(kind, (v + 1) / 10);
      if (kind === "sfx") sfx.stick();
      again();
    }, "btn ghost toggle");
    minus.setAttribute("aria-label", `${label} 줄이기`);
    plus.setAttribute("aria-label", `${label} 키우기`);
    minus.disabled = v <= 0;
    plus.disabled = v >= 10;
    const gauge = el("span", "set-value");
    gauge.setAttribute("role", "img");
    gauge.setAttribute("aria-label", `${v}/10`);
    for (let i = 0; i < 10; i++) gauge.append(el("i", i < v ? "on" : ""));
    return line(kind, labelWith(label, help), minus, gauge, plus);
  };
  /** 뜻이 같은 셋씩 제목 아래 묶는다 */
  const group = (title: string, ...lines: HTMLElement[]): HTMLElement => {
    const box = el("section", "set-group");
    box.dataset.set = title;
    box.append(el("h3", "", title), ...lines);
    return box;
  };
  // 세이브(판 중에는 바꾸지 않는다)와 데스크톱판의 폴더 열기는 한 줄에
  const files = [
    ...(paused ? [] : [button("내보내기 · 가져오기", () => renderSaveData(again), "btn ghost toggle", "saves")]),
    ...(desktop?.openFolder ? [button("세이브 위치 열기", () => desktop.openFolder!("save"), "btn ghost toggle"), button("기록 위치 열기", () => desktop.openFolder!("logs"), "btn ghost toggle")] : []),
  ];
  // 묶음 넷을 탭으로: 열세 줄을 두 단에 다 놓으면 글이 깨알이었다. 숨긴 묶음도 문서에는 남는다
  const tabs = row(SET_TABS.map(([title, ic]) => {
    const b = button(title, () => openSet(title), "btn ghost set-tab");
    b.prepend(uiIcon(ic));
    b.dataset.setTab = title;
    return b;
  }), "set-tabs");
  // 전체 화면이 바깥(F11·데스크톱 창)에서 바뀌면 이 이름표가 있는지 보고 다시 그린다
  const fullLabel = labelWith("전체 화면", "창 테두리 없이 꽉 채운다");
  fullLabel.classList.add("fullscreen-label");
  show([
    row([el("h2", "", "설정")], "set-head"),
    tabs,
    row([
    group("소리",
    line("sound", labelWith("전체 소리", "효과음과 음악을 한꺼번에"),
      keyTail(button(isMuted() ? "꺼짐" : "켜짐", () => {
        setMuted(!isMuted());
        again();
      }, "btn ghost toggle"), keyLabel(binds.mute)),
    ),
    volRow("효과음", "sfx", "팡, 톡, 알림 소리"),
    volRow("음악", "music", "뒤에 깔리는 노래"),
    ),
    group("화면",
    line("full", fullLabel,
      keyTail(button(fullscreenOn() ? "켜짐" : "꺼짐", () => {
        toggleFullscreen();
        // 데스크톱판은 창이 바뀐 뒤 onFullscreen이 다시 그린다
        if (!desktop) setTimeout(again, 150);
      }, "btn ghost toggle"), "Alt+Enter"),
    ),
    line("size", labelWith("글자·메뉴 크기", "자동은 화면 크기에 맞춘다"),
      button(uiPref > 0 ? `${Math.round(uiPref * 100)}%` : "자동", () => {
        uiPref = UI_STEPS[(UI_STEPS.indexOf(uiPref) + 1) % UI_STEPS.length] ?? 0;
        try {
          localStorage.setItem(UI_KEY, String(uiPref));
        } catch {
          // 기억하지 못해도 지금은 적용된다
        }
        applyUiScale();
        again();
      }, "btn ghost toggle"),
    ),
    ),
    group("조작",
    line("key", labelWith("키보드", "키를 손에 맞게 바꾼다"), button("키 설정", () => renderKeys(again), "btn ghost toggle", "keys")),
    line("aim", labelWith("조준 도움", AIM_HELP[aimMode]),
      button(AIM_LABEL[aimMode], () => {
        aimMode = AIM_MODES[(AIM_MODES.indexOf(aimMode) + 1) % AIM_MODES.length]!;
        try {
          localStorage.setItem(AIM_KEY, aimMode);
        } catch {
          // 기억하지 못해도 지금은 적용된다
        }
        again();
      }, "btn ghost toggle aim-mode"),
    ),
    line("guide", labelWith("조작 안내", "처음 하는 사람용 한 줄 안내"),
      button(hintsLeft() >= 3 && save.guides?.length === 0 ? "다음 판에 나온다" : "다시 보기", () => {
        // 캐릭터별 첫 판 길잡이도 함께 다시 나온다
        save = { ...save, guides: [] };
        writeSave(store, save);
        try {
          localStorage.removeItem(HINT_KEY);
        } catch {
          // 저장소를 못 쓰면 안내는 늘 나온다
        }
        again();
      }, "btn ghost toggle"),
    ),
    ),
    group("보기 편하게",
    line("color", labelWith("색약 보조 색", "네 가지 방울 색을 가르기 쉽게 바꾼다"),
      button(colorAssist ? "켜짐" : "꺼짐", () => {
        colorAssist = !colorAssist;
        try {
          localStorage.setItem(CVD_KEY, colorAssist ? "on" : "off");
        } catch {
          // 기억하지 못해도 지금은 적용된다
        }
        setColorAssist(colorAssist);
        again();
      }, "btn ghost toggle"),
    ),
    line("fx", labelWith("효과 줄이기", FX_HELP[fxMode]),
      button(`${FX_LABEL[fxMode]}${fxMode === "auto" && quality.autoLow ? " (지금 줄임)" : ""}`, () => {
        setFxMode(FX_MODES[(FX_MODES.indexOf(fxMode) + 1) % FX_MODES.length]!);
        again();
      }, "btn ghost toggle"),
    ),
    line("shake", labelWith("화면 흔들림", "크게 터지거나 맞을 때"),
      button(shakeOn ? "켜짐" : "꺼짐", () => {
        shakeOn = !shakeOn;
        try {
          localStorage.setItem(SHAKE_KEY, shakeOn ? "on" : "off");
        } catch {
          // 기억하지 못해도 지금은 적용된다
        }
        again();
      }, "btn ghost toggle"),
    ),
    ),
    keyTable(),
    ], "set-grid"),
    // 언어와 세이브는 어느 묶음에서나 보인다: 글을 못 읽는 말로 켜졌을 때 묶음 이름을 읽고 찾아갈 수는 없다
    row([
    line("lang", languageLabel(),
      button(LANG_LABEL[currentLang()], () => {
        const next = LANGS[(LANGS.indexOf(currentLang()) + 1) % LANGS.length]!;
        save = { ...save, lang: next };
        writeSave(store, save);
        setLang(next);
        again();
      }, "btn ghost toggle", "lang"),
    ),
    ...(files.length > 0 ? [line("save", paused ? labelWith("세이브", "세이브와 기록이 있는 곳") : labelWith("세이브", "글로 꺼내 다른 기기로 옮긴다"), ...files)] : []),
    ], "set-always"),
    row([button("정보 · 라이선스", () => renderAbout(again), "btn ghost mini about", "about"), button("뒤로", back, "btn ghost", "back")]),
    // 개발용 (세이브를 바꾸는 화면이 있다): 주소에 ?dev를 붙였거나 이미 켠 사람에게만 보인다 (보통 화면에는 없다)
    ...(desktop || !(devByUrl || devTools) ? [] : [row([button(`개발자 도구 (시험용): ${devTools ? "켜짐" : "꺼짐"}`, () => {
      setDevTools(!devTools);
      again();
    }, "btn ghost mini dev-toggle")])]),
  ], "panel settings");
  openSet(settingsTab);
}

function resume(): void {
  paused = false;
  sfx.pause(1);
  hideOverlay();
  if (g && g.choices.length > 0) {
    renderChoice();
    // 멈춘 사이 밀려 있던 카드가 바로 뜬다: '계속'을 누르던 A의 연타가 카드를 고르지 않게 잠깐 막는다
    padPanelAt = performance.now();
  }
}

/* ───────────────────────── 입력 ───────────────────────── */

const keys = new Set<string>();
/* ───────── 키 설정: 동작마다 키 하나 (방향키는 늘 이동으로도 쓴다) ───────── */
type Action = "up" | "down" | "left" | "right" | "throw" | "swap" | "whistle" | "mute";
const ACTIONS: { id: Action; name: string; def: string }[] = [
  { id: "up", name: "위로", def: "KeyW" },
  { id: "down", name: "아래로", def: "KeyS" },
  { id: "left", name: "왼쪽", def: "KeyA" },
  { id: "right", name: "오른쪽", def: "KeyD" },
  { id: "throw", name: "던지기", def: "KeyF" },
  { id: "swap", name: "공 바꾸기", def: "KeyQ" },
  { id: "whistle", name: "입바람", def: "Space" },
  { id: "mute", name: "소리 끄기", def: "KeyM" },
];
const BIND_KEY = "pop-club-survivors-keys";
/** 바꿀 수 없는 키: 일시정지·카드 고르기·확인에 쓴다 */
const RESERVED = /^(Escape|Enter|Tab|F\d+|Digit\d|Numpad\d|NumpadEnter|Arrow.*|Meta.*|Alt.*|Control.*)$/;
const binds: Record<Action, string> = (() => {
  const out = Object.fromEntries(ACTIONS.map((a) => [a.id, a.def])) as Record<Action, string>;
  try {
    const saved = JSON.parse(localStorage.getItem(BIND_KEY) ?? "{}") as Partial<Record<Action, string>>;
    for (const a of ACTIONS) if (typeof saved[a.id] === "string" && !RESERVED.test(saved[a.id]!)) out[a.id] = saved[a.id]!;
  } catch {
    // 못 읽으면 기본 키
  }
  return out;
})();
const saveBinds = (): void => {
  try {
    localStorage.setItem(BIND_KEY, JSON.stringify(binds));
  } catch {
    // 기억하지 못해도 지금은 적용된다
  }
};
/** 키 이름 (KeyW → W, Space → Space, ShiftLeft → 왼쪽 Shift) */
const keyLabel = (code: string): string => code.replace(/^Key/, "").replace(/^Shift(Left|Right)$/, (_m, s: string) => `${s === "Left" ? "왼쪽" : "오른쪽"} Shift`).replace(/^Digit/, "");
/** 키 설정 화면에서 다음에 누르는 키를 받는 중인 동작 */
let rebinding: { action: Action; done: () => void } | null = null;
/**
 * 메뉴 단추의 소리를 한곳에서: 누른 단추가 제 소리(사기, 갈림길, 안 됨 …)를 냈으면 그대로 두고, 아무 소리도 없었으면 종류에 맞는 짧은 소리를 낸다.
 * 화면이 다시 그려져 단추가 사라져도 되게 누르는 순간에 종류를 적어 둔다. 키보드·패드로 눌러도 click이라 같다.
 */
let pressed: { kind: "tap" | "back" | "pick" | "start" | "nope"; at: number } | null = null;
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("#overlay button, #overlay summary");
  if (!b || botOnly()) return void (pressed = null);
  const act = b.dataset.act ?? "";
  const kind = b.getAttribute("aria-disabled") === "true" ? "nope"
    : act === "back" || act === "later" || act === "settings-back" ? "back"
    : act === "next-stage" || act === "daily-start" || act === "continue" || b.matches(".char") ? "start"
    : b.matches(".card") ? "pick" : "tap";
  pressed = { kind, at: soundCount() };
}, { capture: true });
document.addEventListener("click", () => {
  if (pressed && soundCount() === pressed.at) sfx[pressed.kind]();
  pressed = null;
});
addEventListener("pointerdown", (e) => {
  unlock();
  if (e.pointerType === "mouse") useInput("key");
}, { capture: true });
// 마우스는 제법 움직였을 때만: 책상이 흔들려 톡 밀린 것으로 패드 글이 바뀌지 않게
let mouseRun = 0;
let mouseRunAt = 0;
addEventListener("pointermove", (e) => {
  if (inputMode === "key" || e.pointerType !== "mouse") return;
  const now = performance.now();
  if (now - padUsedAt < 600) return;
  if (now - mouseRunAt > 300) mouseRun = 0;
  mouseRunAt = now;
  mouseRun += Math.abs(e.movementX) + Math.abs(e.movementY);
  if (mouseRun > 60) useInput("key");
}, { passive: true });
addEventListener("keydown", (e) => {
  unlock();
  if (!e.repeat) useInput("key");
  if (rebinding) {
    e.preventDefault();
    const r = rebinding;
    rebinding = null;
    if (e.code !== "Escape" && !RESERVED.test(e.code)) {
      // 다른 동작이 쓰던 키면 서로 맞바꾼다
      const other = ACTIONS.find((a) => a.id !== r.action && binds[a.id] === e.code);
      if (other) binds[other.id] = binds[r.action];
      binds[r.action] = e.code;
      saveBinds();
    }
    r.done();
    return;
  }
  keys.add(e.code);
  // 누름과 뗌이 한 프레임 안에 끝나도 한 번은 먹게 눌린 순간을 적어 둔다 (판 중에만: 메뉴에서 누른 것이 판에 튀지 않게)
  if (!e.repeat && screen === "play" && overlay.hidden) {
    if (e.code === binds.swap) swapTap = true;
    if (e.code === binds.throw) mouseTap = true;
    if (e.code === binds.whistle) whistleTap = true;
  }
  if (e.code === binds.mute) {
    setMuted(!isMuted());
    if (screen === "title") renderTitle();
  }
  keyMenu(e);
  // 누르고 있던 Space·Enter의 반복 입력이 새로 뜬 창의 단추를 누르지 않게 한다
  if (e.repeat && (e.code === "Space" || e.code === "Enter") && !overlay.hidden) e.preventDefault();
  // 스팀 오버레이(Shift+Tab): 창이 초점을 잃지 않고 '열렸다'는 알림도 없다. 이 키가 게임까지 오면 판을 멈춘다 (docs/스팀-연동.md)
  if (desktop?.steam && e.code === "Tab" && e.shiftKey && screen === "play" && !paused && !choiceShown && !auto) {
    e.preventDefault();
    keys.clear();
    mouseDown = false;
    renderPause();
  }
  if (e.code === "Escape" && screen === "play") {
    // 일시정지 위의 설정·키 설정에서는 Esc가 한 단계 뒤로 간다 (바로 판이 이어지지 않게)
    const back = paused ? overlay.querySelector<HTMLButtonElement>('button[data-act="back"]') : null;
    if (back) back.click();
    else if (paused) resume();
    else if (!choiceShown) renderPause();
  }
  // 숫자 키(키패드 포함)로 카드·상점 품목을 고른다
  // 누르고 있는 키의 반복은 받지 않는다 (새로 뜬 창의 선택지가 차례로 눌렸다)
  if (/^(Digit|Numpad)[1-9]$/.test(e.code) && !e.repeat && !overlay.hidden) {
    const b = overlay.querySelector<HTMLButtonElement>(`button[data-key="${e.code.slice(-1)}"]`);
    b?.click();
  }
  // Ctrl+R(새로고침) 같은 조합은 단축키가 아니다
  if (e.code === "KeyR" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !overlay.hidden) {
    const b = overlay.querySelector<HTMLButtonElement>(`button[data-key="r"]${rBound() ? ":not(.quick)" : ""}`);
    if (b && !tooSoon(b)) b.click();
  }
  // 메뉴에서 Esc: 뒤로 가기 버튼이 있으면 누른다
  if (e.code === "Escape" && screen !== "play" && !overlay.hidden) {
    const back = overlay.querySelector<HTMLButtonElement>('button[data-act="back"]');
    back?.click();
  }
  // 전체 화면: F11은 브라우저가 하고, Alt+Enter도 받는다
  if (e.code === "Enter" && e.altKey && !e.repeat) {
    e.preventDefault();
    toggleFullscreen();
  }
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", binds.whistle].includes(e.code) && screen === "play") e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
function onFocusBack(): void {
  appFocused = true;
  returnedAt = performance.now();
  setAsleep(false);
}
function onBlur(): void {
  appFocused = false;
  // 떼는 입력을 못 받으므로 눌린 것으로 남지 않게 모두 푼다
  keys.clear();
  mouseDown = false;
  touch = null;
  // 다른 창으로 넘어가면 멈춘다 (최소화하지 않고 넘어가면 visibilitychange가 오지 않는다)
  if (screen === "play" && !paused && !choiceShown && !auto) renderPause();
  // 데스크톱 창은 최소화해도 '숨김'이 되지 않아서 포커스로 소리를 재운다
  if (desktop) setAsleep(true);
}
addEventListener("blur", onBlur);
addEventListener("focus", onFocusBack);
desktop?.onFocus((on) => (on ? onFocusBack() : onBlur()));
/** 데스크톱 창이 최소화됐다: 그리기를 쉰다 */
let minimized = false;
desktop?.onMinimize((on) => (minimized = on));
desktop?.onFullscreen(() => {
  if (overlay.querySelector(".fullscreen-label") && !overlay.hidden) settingsAgain?.();
});

// 마우스: 조준과 던지기 (누르고 있으면 쿨다운마다 계속 던진다)
let mouse: { x: number; y: number } | null = null;
let mouseDown = false;
let mouseTap = false;
let tapHeld = 0;
let tapThrow: { x: number; y: number } | null = null;
/** 지금 공과 다음 공 바꾸기: 오른쪽 클릭 또는 Q */
let swapTap = false;
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") {
    mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 0) mouseDown = mouseTap = true;
    if (e.button === 2) swapTap = true;
  }
});
addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" && e.button === 0) mouseDown = false;
});

// 터치: 누르고 끌면 그 방향으로 이동, 짧게 톡 치면 그곳으로 던지기, 입바람 버튼
let touch: { id: number; x0: number; y0: number; x: number; y: number; t0: number } | null = null;
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") return;
  touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now() };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (touch && e.pointerId === touch.id) {
    touch.x = e.clientX;
    touch.y = e.clientY;
  }
});
const endTouch = (e: PointerEvent): void => {
  if (touch && e.pointerId === touch.id) {
    if (Math.hypot(touch.x - touch.x0, touch.y - touch.y0) < 12 && performance.now() - touch.t0 < 250) tapThrow = { x: touch.x, y: touch.y };
    touch = null;
  }
};
canvas.addEventListener("pointerup", endTouch);
canvas.addEventListener("pointercancel", endTouch);
let whistleTap = false;
$("swap").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  swapTap = true;
});
$("pausebtn").addEventListener("click", () => {
  if (screen === "play" && !paused && !choiceShown) renderPause();
});
// 다른 앱으로 넘어가면 멈춘다 (돌아왔을 때 바로 맞지 않게)
document.addEventListener("visibilitychange", () => {
  setAsleep(document.hidden);
  if (!document.hidden) returnedAt = performance.now();
  else saveLive();
  if (document.hidden && screen === "play" && !paused && !choiceShown && !auto) renderPause();
});
$("whistle").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  whistleTap = true;
});

/** 화면 좌표(CSS px) → 월드 좌표 */
function screenToWorld(v: View, sx: number, sy: number): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  const dpr = canvas.width / Math.max(1, r.width);
  return { x: v.camX + ((sx - r.left) * dpr - v.ox) / v.scale, y: v.camY + ((sy - r.top) * dpr - v.oy) / v.scale };
}

let view: View | null = null;
/** 배경 음악이 읽는 판의 형편 (music.ts의 Scene). 매 프레임 부르므로 방울은 한 번만 훑는다 */
function musicScene(game: Game): Parameters<typeof setMusicScene>[0] {
  const st = game.stage;
  const boss = st?.clear === "boss";
  // 대장이 둘이면 더 다친 쪽을 따른다 (둘째가 올 때 층이 처음으로 돌아가지 않게)
  let [elite, bossHp, dim] = [false, 1, false];
  for (const e of game.enemies) {
    if (e.dead || e.rank === "normal") continue;
    if (e.rank === "elite") elite = true;
    else if (e.rank === "boss") {
      bossHp = Math.min(bossHp, e.hp / e.maxHp);
      dim ||= (e.boss?.eclipse ?? 0) > 0;
    }
  }
  return {
    boss: bossSong(st),
    place: nightPlace(st, (run?.stageIndex ?? 0) + 1),
    bossHp,
    elite,
    dark: dim || (game.commotion?.id === "dark" && game.commotion.state === "on"),
    chain: !!chainRun && chainRun.depth >= 5 && game.time - chainRun.t < 1.5,
    lowHp: game.player.hp < game.player.maxHp * 0.3,
    ending: !!st && !boss && (st.clear ?? "survive") === "survive" && st.duration - game.time < 8,
  };
}
/** 소리의 좌우: 화면 가운데 0, 가장자리 ±0.6 */
const sideOf = (x: number): number => (view ? Math.max(-1, Math.min(1, (x - view.camX) / Math.max(1, view.ox / view.scale))) * 0.6 : 0);

function aimPoint(): { x: number; y: number } | null {
  if (!g || !view) return null;
  if (mouse) return screenToWorld(view, mouse.x, mouse.y);
  if (padAim) return { x: g.player.x + padAim.x * 260, y: g.player.y + padAim.y * 260 };
  return { x: g.player.x + g.player.faceX * 200, y: g.player.y + g.player.faceY * 200 };
}

/* ───────── 게임패드 ───────── */
type Pad = { lx: number; ly: number; rx: number; ry: number; b: boolean[] };
/** 메뉴와 판 조작은 '직전에 눌려 있었는지'를 따로 기억한다 (함께 쓰면 메뉴를 닫은 단추가 판에서 다시 눌렸다) */
let padPrevMenu: boolean[] = [];
let padPrev: boolean[] = [];
/** 메뉴에서 A를 누른 채로 판에 돌아오면, 떼기 전에는 던지지 않는다 */
let padThrowHeld = false;
let padAim: { x: number; y: number } | null = null;
let padMenuAt = 0;
let padMenuDir: PadDir | null = null;
/** 지금 떠 있는 메뉴 판과 뜬 때: 던지려고 A를 연타하던 손이 새로 뜬 카드를 바로 고르지 않게 */
let padPanel: Element | null = null;
let padPanelAt = 0;
const PAD_GUARD_MS = 350;
function readPad(): Pad | null {
  const gp = (navigator.getGamepads?.() ?? []).find((p) => p && p.connected && p.mapping === "standard") ?? null;
  if (!gp) return null;
  const dz = (v: number): number => (Math.abs(v) < 0.22 ? 0 : v);
  return { lx: dz(gp.axes[0] ?? 0), ly: dz(gp.axes[1] ?? 0), rx: dz(gp.axes[2] ?? 0), ry: dz(gp.axes[3] ?? 0), b: gp.buttons.map((x) => x.pressed || x.value > 0.4) };
}
/** 메뉴에서 고를 수 있는 것: 단추와 펼침 줄. 숨은 것(좁은 결과 화면이 접은 무기 막대 등)은 뺀다: 자리가 (0,0)이라 골라지면 초점이 제자리에 걸린다 */
const menuButtons = (): HTMLElement[] => [...overlay.querySelectorAll<HTMLElement>("button:not(:disabled), summary")].filter((b) => b.getClientRects().length > 0);
/** 길 찾기용 자리: 화면 아래에 붙어 있는 단추 줄은 원래 자리(판의 맨 아래)로 셈한다. 보이는 자리로 셈하면 그 밑의 칸들을 건너뛴다 */
function menuRect(b: HTMLElement): DOMRect {
  const r = b.getBoundingClientRect();
  const foot = b.closest<HTMLElement>(".meta-foot");
  const panel = foot?.parentElement;
  if (!foot || !panel) return r;
  const down = panel.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom;
  return new DOMRect(r.x, r.y + Math.max(0, down), r.width, r.height);
}
function focusMenu(next: HTMLElement | undefined): void {
  // 마우스를 쓰다가 패드나 방향키를 잡아도 포커스 테두리가 보이게 한다. 갈 곳이 없어 제자리면 한 번 뗐다 다시 잡아야
  // 테두리가 생긴다 (코드가 잡아 둔 첫 초점에는 테두리가 없어, 눌러도 어디가 골라졌는지 안 보였다)
  if (next && next === document.activeElement) next.blur();
  if (next && next !== document.activeElement) sfx.move();
  next?.focus({ focusVisible: true } as FocusOptions);
}
/** 방향키·이동 키로 메뉴를 옮겨 다닌다 (전에는 Tab만 들었다). 메뉴가 뜬 뒤에 누른 키만 듣는다: 달리며 누르고 있던 키가 카드를 옮기지 않게 */
let menuKey = "";
let menuKeyAt = 0;
function keyMenu(e: KeyboardEvent): void {
  if (overlay.hidden || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).matches?.("input, textarea, select")) return;
  const dirs: [PadDir, string, string][] = [["up", "ArrowUp", binds.up], ["down", "ArrowDown", binds.down], ["left", "ArrowLeft", binds.left], ["right", "ArrowRight", binds.right]];
  const dir = dirs.find(([, arrow, own]) => e.code === arrow || (e.code === own && e.code !== "KeyR"))?.[0];
  if (!dir) return;
  if (!e.repeat) menuKey = e.code;
  const now = performance.now();
  if (menuKey !== e.code || (e.repeat && now - menuKeyAt < 110)) return void e.preventDefault();
  menuKeyAt = now;
  const btns = menuButtons();
  const i = btns.indexOf(document.activeElement as HTMLElement);
  const boxes = btns.map(menuRect);
  const next = i < 0 ? 0 : padNext(boxes, i, dir);
  const to = boxes[next];
  // 긴 화면(도감·라이선스)에서 다음 단추가 멀면 건너뛰지 않고 화면을 민다
  if (to && (dir === "up" || dir === "down")) {
    const page = document.scrollingElement!;
    const room = dir === "down" ? page.scrollHeight - innerHeight - page.scrollTop > 2 : page.scrollTop > 2;
    const far = dir === "down" ? to.bottom > innerHeight * 1.4 || (i >= 0 && to.top <= boxes[i]!.top) : to.top < innerHeight * -0.4 || (i >= 0 && to.top >= boxes[i]!.top);
    if (room && far) {
      e.preventDefault();
      window.scrollBy(0, innerHeight * (dir === "down" ? 0.18 : -0.18));
      return;
    }
  }
  e.preventDefault();
  focusMenu(btns[next]);
}
/** 메뉴에서 게임패드: 방향 패드·왼쪽 스틱으로 버튼 포커스 이동, A로 누르기, B로 뒤로. 플레이 중 Start는 일시정지 */
function padMenu(now: number): void {
  // 어느 메뉴가 떠 있는지는 패드가 없을 때도 따라간다: 메뉴에서 처음 패드를 잡은 사람의 첫 A가 '판에서 막 넘어온 메뉴'로 걸려 무시됐다
  const panel = overlay.hidden ? null : overlay.firstElementChild;
  if (panel !== padPanel) {
    // 판(메뉴 없음)에서 넘어온 첫 메뉴만 막는다. 메뉴끼리 넘나들 때는 바로 눌린다
    if (panel && !padPanel) padPanelAt = now;
    padPanel = panel;
  }
  const pad = readPad();
  if (!pad) return;
  // 손을 놓은 패드의 쏠린 스틱은 세지 않는다
  if (pad.b.some(Boolean) || Math.max(Math.hypot(pad.lx, pad.ly), Math.hypot(pad.rx, pad.ry)) > 0.5) useInput("pad");
  const prev = padPrevMenu;
  padPrevMenu = pad.b;
  const pressed = (i: number): boolean => !!pad.b[i] && !prev[i];
  if (endingOn()) {
    padPrev = pad.b;
    padThrowHeld = !!pad.b[0];
    if (ending!.t >= ENDING_GUARD && pad.b.some((_, i) => pressed(i))) closeEnding();
    return;
  }
  const menuOpen = !overlay.hidden;
  if (pressed(9) && screen === "play") {
    if (paused) resume();
    else if (!choiceShown) renderPause();
  }
  if (menuOpen || !overlay.hidden) {
    padPrev = pad.b;
    padThrowHeld = !!pad.b[0];
  }
  if (!overlay.hidden) {
    const btns = menuButtons();
    // 방향 패드가 먼저, 스틱은 더 많이 기운 쪽
    const stick = Math.max(Math.abs(pad.lx), Math.abs(pad.ly)) > 0.5 ? (Math.abs(pad.lx) > Math.abs(pad.ly) ? (pad.lx > 0 ? "right" : "left") : pad.ly > 0 ? "down" : "up") : null;
    const dir: PadDir | null = pad.b[12] ? "up" : pad.b[13] ? "down" : pad.b[14] ? "left" : pad.b[15] ? "right" : stick;
    if (dir !== padMenuDir) {
      padMenuDir = dir;
      padMenuAt = 0;
    }
    // 처음 한 번은 바로, 계속 기울이고 있으면 잠깐 뒤부터 잇달아 (짧게 튕겨도 두 칸 가지 않게)
    if (dir && now >= padMenuAt && btns.length > 0) {
      padMenuAt = now + (padMenuAt === 0 ? 380 : 150);
      const i = btns.indexOf(document.activeElement as HTMLElement);
      const next = i < 0 ? 0 : padNext(btns.map(menuRect), i, dir);
      focusMenu(btns[next]);
    }
    // 오른쪽 스틱: 긴 화면(도감·영구 강화) 스크롤
    if (Math.abs(pad.ry) > 0.3) window.scrollBy(0, pad.ry * 16);
    if (pressed(3) && now - padPanelAt > PAD_GUARD_MS) {
      const b = btns.find((x) => x.dataset.key === "r");
      if (b && !tooSoon(b)) b.click();
    }
    if (screen === "dex" && (pressed(4) || pressed(5))) stepDexTab(dexUi, save, pressed(4) ? -1 : 1);
    if (screen !== "dex" && (pressed(4) || pressed(5))) stepSet(pressed(4) ? -1 : 1);
    if (pressed(0) && now - padPanelAt > PAD_GUARD_MS) (btns.includes(document.activeElement as HTMLElement) ? (document.activeElement as HTMLElement) : btns[0])?.click();
    if (pressed(1)) btns.find((x) => x.dataset.act === "back" || x.dataset.act === "resume")?.click();
  }
}

/** 점검용 '서툰 사람'(-clumsy): 0.45초 늦게 움직이고 겨누며, 조준이 ±25° 흔들리고 다섯 번에 한 번은 엉뚱한 곳에 던진다 */
let clumsyAt = 0;
let clumsyNext: Input | null = null;
let clumsyNow: Input = NO_INPUT;
function clumsyInput(game: Game, fresh: Input): Input {
  if (game.time < clumsyAt - 1) clumsyAt = 0;
  if (game.time >= clumsyAt) {
    clumsyAt = game.time + 0.45;
    clumsyNow = clumsyNext ?? NO_INPUT;
    clumsyNext = fresh;
    if (fresh.aimX !== undefined && fresh.aimY !== undefined) {
      const dx = fresh.aimX - game.player.x;
      const dy = fresh.aimY - game.player.y;
      const turn = Math.random() < 0.2 ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * 0.87;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      clumsyNext = { ...fresh, aimX: game.player.x + dx * c - dy * s, aimY: game.player.y + dx * s + dy * c };
    }
  }
  return clumsyNow;
}

function readInput(): Input {
  if (auto && g) return auto.clumsy ? clumsyInput(g, botInput(g)) : botInput(g);
  let x = 0;
  let y = 0;
  const pad = readPad();
  if (pad && g) {
    x += pad.lx;
    y += pad.ly;
    // 오른쪽 스틱을 기울인 방향으로 조준 (놓으면 마지막 방향을 유지)
    if (Math.hypot(pad.rx, pad.ry) > 0.3) {
      const m = Math.hypot(pad.rx, pad.ry);
      padAim = { x: pad.rx / m, y: pad.ry / m };
      mouse = null; // 패드를 쓰는 동안은 마우스 조준을 끈다 (마우스를 움직이면 다시 켜진다)
    }
    if (!pad.b[0]) padThrowHeld = false;
    // 패드도 톡 누른 것은 마우스처럼 쥔다
    if ((pad.b[0] && !padPrev[0] && !padThrowHeld) || (pad.b[7] && !padPrev[7])) mouseTap = true;
    if (pad.b[7] || (pad.b[0] && !padThrowHeld)) keys.add("PadThrow");
    else keys.delete("PadThrow");
    if ((pad.b[4] && !padPrev[4]) || (pad.b[2] && !padPrev[2])) swapTap = true;
    if ((pad.b[5] && !padPrev[5]) || (pad.b[1] && !padPrev[1])) whistleTap = true;
    padPrev = pad.b;
  }
  if (keys.has(binds.left) || keys.has("ArrowLeft")) x -= 1;
  if (keys.has(binds.right) || keys.has("ArrowRight")) x += 1;
  if (keys.has(binds.up) || keys.has("ArrowUp")) y -= 1;
  if (keys.has(binds.down) || keys.has("ArrowDown")) y += 1;
  if (touch) {
    const dx = touch.x - touch.x0;
    const dy = touch.y - touch.y0;
    if (Math.hypot(dx, dy) > 12) {
      x = dx;
      y = dy;
    }
  }
  const whistle = keys.has(binds.whistle) || whistleTap;
  whistleTap = false;
  let aim = aimPoint();
  // 누름과 뗌이 한 프레임 안에 끝나는 클릭(터치패드 톡 치기)도 한 번은 던진다
  let throwBall = mouseDown || mouseTap || keys.has(binds.throw) || keys.has("PadThrow"); // 키보드 던지기 (조준은 마우스)
  if (tapThrow && view) {
    aim = screenToWorld(view, tapThrow.x, tapThrow.y);
    throwBall = true;
  }
  // 쿨다운 끝 무렵에 톡 누른 것은 잠깐 쥐었다가 던진다 (사람 손 속도로 치면 누른 것의 반이 버려졌다)
  tapHeld = mouseTap || tapThrow ? keepTap(tapHeld, g?.ball?.cd ?? 0, DT) : 0;
  if (tapHeld === 0) {
    mouseTap = false;
    tapThrow = null;
  }
  const swapBall = swapTap;
  swapTap = false;
  if (g && aimMode !== "off") {
    aim = assistAim(g, aim, aimMode);
    if (run?.daily) run.assisted = true;
  }
  return { moveX: x, moveY: y, whistle, aimX: aim?.x, aimY: aim?.y, throwBall, swapBall };
}

/* ───────────────────────── 효과 ───────────────────────── */

/** 저금통·갑옷의 직전 충전량 (오르면 소리) */
const lastCharge = new WeakMap<object, number>();
function chargeSounds(game: Game): void {
  for (const w of game.weapons) {
    const { bankpop, armor, need } = w.level.params;
    if (!bankpop && !armor) continue;
    const now = w.charge ?? 0;
    const was = lastCharge.get(w) ?? now;
    lastCharge.set(w, now);
    if (now <= was) continue;
    if (armor) sfx.armorUp();
    else if (need !== undefined && now >= need) sfx.bankFull();
    else sfx.coin(now / (need ?? 1));
  }
}

/** 자동 플레이 점검용 기록: 보스·엘리트 등장과 처치, 스테이지 끝 (tools/realtime.mjs가 읽는다) */
function autoLog(game: Game): void {
  const st = run ? run.stageIndex + 1 : 0;
  for (const e of game.events) {
    if (e.type === "stage-clear" && run) dbg.log.push(`연쇄 s${st} 지금까지 가장 긴 연쇄 ${run.bestChain}`);
    if (e.type === "boss-spawn") dbg.log.push(`보스 등장 s${st} ${game.time.toFixed(1)}`);
    else if (e.type === "special-killed") dbg.log.push(`${e.rank === "boss" ? "보스" : "엘리트"} 처치 s${st} ${game.time.toFixed(1)} ${e.kind}`);
    else if (e.type === "stage-clear") dbg.log.push(`클리어 s${st} ${game.time.toFixed(1)} 체력 ${Math.round(game.player.hp)}/${Math.round(game.player.maxHp)} 쿠션 ${game.stats.cushionPops}`);
    else if (e.type === "player-dead") {
      // 마지막 한 대: 예고 공격이면 그 동작, 아니면 닿음 (대장·엘리트가 붙어 있었으면 함께)
      const hit = game.events.find((x) => x.type === "hazard-hit");
      const p = game.player;
      const near = game.enemies.find((x) => !x.dead && x.rank !== "normal" && Math.hypot(x.x - p.x, x.y - p.y) <= p.radius + x.radius + 4);
      // 글이 아니라 표시라 영어로 둔다 (tools/first-hour.mjs가 읽어 표에 옮긴다)
      const why = hit?.type === "hazard-hit" ? `attack:${hit.act}` : `contact:${near?.rank ?? "normal"}`;
      dbg.log.push(`사망 s${st} ${game.time.toFixed(1)} 공격피해 ${Math.round(game.stats.damageFromAttacks)}/${Math.round(game.stats.damageTaken)} · ${why}`);
    }
    else if (e.type === "groggy") dbg.log.push(`그로기 s${st} ${game.time.toFixed(1)} ${e.why}`);
  }
}

/** 첫 팡을 축하한 판 (세이브에 판이 하나도 없을 때 한 번) */
let firstPopOf: object | null = null;
/** "2/3" 표기를 마지막으로 띄운 때 (적 id → 게임 시간) */
const missAt = new Map<number, number>();
/** "2/3"은 방울 머리 위에 (전에는 방울 얼굴을 덮었다) */
const MISS_UP = 24;
/** 연쇄 글자의 색: 단계가 오를수록 크림 → 노랑 → 주황 (여섯부터는 무지개) */
const CHAIN_COLOR = ["#fff3c4", "#fff3c4", "#ffee9a", "#ffd84a", "#ff7e3a"];
/** 판을 시작할 때 주인공이 위에서 내려앉는 연출이 흐른 시간. 끝났으면 null (그림만: 판에서는 처음부터 제자리다) */
let heroDrop: number | null = null;
const DROP_TIME = 0.42;
function stepHeroDrop(game: Game, dt: number): void {
  if (heroDrop === null) return;
  heroDrop += dt;
  if (stillMenu() || heroDrop >= DROP_TIME) {
    setHeroDrop(0);
    heroDrop = null;
    if (stillMenu()) return;
    const p = game.player;
    fx.push({ kind: "ring", x: p.x, y: p.y + 10, t: 0, life: 0.5, color: "#fff8e7", radius: 120 });
    fx.push({ kind: "splat", x: p.x, y: p.y + 10, t: 0, life: 0.6, color: "#c9b6ff", radius: 74 });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      fx.push({ kind: k % 2 ? "star" : "bubble", x: p.x, y: p.y + 10, t: 0, life: 0.6 + (k % 3) * 0.1, color: k % 4 === 1 ? "#ffe14d" : "#fff8e7", radius: 9, vx: Math.cos(a) * 210, vy: Math.sin(a) * 130 - 40 });
    }
  } else setHeroDrop((1 - (heroDrop / DROP_TIME) ** 2) * 330);
}
/** 화면 가장자리에 잠깐 번지는 빛 */
let edgeLight: { colors: readonly string[]; power: number; t: number } | null = null;
function lightEdge(colors: readonly string[], power: number): void {
  // 이어지는 연쇄에서 깜빡이지 않게, 남은 빛보다 셀 때만 바꾼다
  const left = edgeLight ? edgeLight.power * (1 - edgeLight.t / EDGE_LIFE) : 0;
  if (power >= left) edgeLight = { colors, power, t: 0 };
}
const EDGE_LIFE = 0.55;
/**
 * 방금 뜬 글이 가까이 떠 있는 같은 글과 겹치면 하나로 합쳐 "약점! ×3"처럼 센다.
 * 연쇄 글과 숫자(공이 튕긴 수, 2/3)는 저마다 뜻이 있어 그대로 둔다.
 */
/** 곁가지 글: 튕긴 수, 2/3, 무기 이름. 화면 밖의 일이면 띄우지 않고, 몰리면 먼저 뜬 것부터 거둔다 */
const MINOR = /^\d+$|^\d+\/\d+$/;
const MINOR_MAX = 6;
function tidyTexts(): void {
  if (!g || !fx.some((f) => f.kind === "text" && f.t === 0)) return;
  const v = computeView(g, canvas.width, canvas.height);
  const edge = 14 * v.scale;
  const minor = (f: Fx): boolean => f.kind === "text" && f.t >= 0 && (f.life <= 0.5 || MINOR.test(f.text ?? ""));
  // 화면 밖에서 뜬 글은 가장자리로 끌려와 무엇에 대한 글인지 알 수 없이 쌓였다
  fx = fx.filter((f) => {
    if (f.t !== 0 || !minor(f)) return true;
    const x = v.ox + (f.x - v.camX) * v.scale;
    const y = v.oy + (f.y - v.camY) * v.scale;
    return x > -edge && y > -edge && x < canvas.width + edge && y < canvas.height + edge;
  });
  const small = fx.filter((f) => minor(f) && f.t < f.life - 0.15);
  for (const f of small.slice(0, Math.max(0, small.length - MINOR_MAX))) f.life = f.t + 0.12;
}
function mergeTexts(): void {
  for (let i = fx.length - 1; i > 0; i--) {
    const f = fx[i]!;
    // 이번 프레임에 뜬 것만 (늦게 나올 효과는 t가 음수라 지나친다)
    if (f.t > 0) break;
    if (f.kind !== "text" || !f.text || f.base || /^CHAIN|^LEVEL|^[\d/]+$|×\d+$/.test(f.text)) continue;
    const near = fx.find((o, j) => j < i && o.kind === "text" && o.t >= 0 && o.t < o.life * 0.75 && (o.base ?? o.text) === f.text && Math.hypot(o.x - f.x, o.y - f.y) < 130);
    if (!near) continue;
    near.base ??= near.text!;
    near.times = (near.times ?? 1) + 1;
    near.text = `${currentLang() === "en" ? translate(near.base) : near.base} ×${near.times}`;
    // 튀어나오는 움직임은 되풀이하지 않고 사라지는 때만 미룬다
    near.life = Math.max(near.life, near.t + f.life * 0.8);
    fx.splice(i, 1);
  }
}

/** 이 단계부터 큰 연쇄 연출 (빛살·무지개 글자) */
const BIG_CHAIN = 6;

/** 레벨업 카드를 고른 직후: 플레이어 둘레에 고리 두 겹과 별, LEVEL 글자 */
function levelUpFx(game: Game, level: number): void {
  const p = game.player;
  // 고르기 전에 뜬 "LEVEL UP!"은 숫자 글에 자리를 내준다 (둘이 위아래로 쌓였다)
  for (const f of fx) if (f.kind === "text" && f.text === "LEVEL UP!") f.life = Math.min(f.life, f.t + 0.12);
  fx.push({ kind: "ring", x: p.x, y: p.y, t: 0, life: 0.6, color: "#ffe14d", radius: 150 });
  fx.push({ kind: "ring", x: p.x, y: p.y, t: -0.12, life: 0.6, color: "#fff8e7", radius: 210 });
  fx.push({ kind: "flash", x: p.x, y: p.y, t: 0, life: 0.25, color: "#ffe14d", radius: 70 });
  fx.push({ kind: "rays", x: p.x, y: p.y, t: 0, life: 0.8, color: "#ffe14d", radius: 170 });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    fx.push({ kind: "star", x: p.x, y: p.y, t: 0, life: 0.7, color: k % 2 ? "#ffe14d" : "#fff8e7", radius: 9, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190 });
  }
  fx.push({ kind: "text", x: p.x, y: p.y - 34, t: 0, life: 1.1, color: "#ffe14d", text: `LEVEL ${level}!`, size: 1.7 });
}

/** 둥둥 방울의 박자(그림의 북채와 같은 박자)마다 북소리. 멀리 있거나 얼어 있으면 내지 않는다 */
function drumSounds(game: Game): void {
  const p = game.player;
  for (const e of game.drums) {
    if (e.dead || e.broken || (e.frozenT ?? 0) > 0 || Math.hypot(e.x - p.x, e.y - p.y) > 800) continue;
    const beatAt = (t: number) => Math.floor(t * DRUM_BEAT_HZ + e.id * 0.37);
    if (beatAt(game.time) !== beatAt(game.time - DT)) sfx.drum();
  }
}

/** 스테이지 시작 띠가 떠 있는데 레벨업이 오면 띠를 얼른 접는다 (띠 위로 글과 카드 창이 겹쳤다) */
function foldStart(): void {
  if (banner?.start) banner.t = Math.min(banner.t, 0.18);
}
/** 점검용(촬영): 친구 알림에 합류 조건을 늘 보인다 (__pop.guest의 rule) */
let guestRule = false;
function handleEvents(game: Game): void {
  if (auto) autoLog(game);
  struckBy = "";
  for (const e of game.events) if (e.type === "hazard-hit") struckBy = e.act;
  for (const e of game.events) {
    // 점검 도구용: 마지막으로 일어난 사건의 판 시각
    if (auto) (dbg.seen ??= {})[e.type] = game.time;
    switch (e.type) {
      case "pop": {
        lastPopAt = game.time;
        fireflyBurst(e.x, e.y, game.time);
        if (!praisedChain && run && !run.dev && save.runs === 0 && run.stageIndex === 0 && e.chainDepth >= 1) {
          praisedChain = true;
          // 덮인 안내는 다 못 읽었으면 뒤에 다시 나온다
          if (tipNow && hint && hint.t > 2) hintQueue.unshift(tipNow);
          tipNow = null;
          hint = { text: "첫 연쇄! 터지는 충격파로 옆 무리까지 이어 터뜨릴수록 경험치가 커진다", t: 5 };
        }
        const color = PALETTE[e.color === "rainbow" ? "yellow" : e.color];
        const prevPop = lastPop;
        popSparkle(e.x, e.y, e.size);
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.45, color, radius: 60 + e.size * 12 });
        // 팡! 별무늬: 꼬리와 방울이 어지러운 때에도 어디서 터졌는지가 먼저 읽힌다. 한꺼번에 많으면 최근 여섯만
        {
          const old = fx.filter((f) => f.kind === "burst");
          for (const f of old.slice(0, Math.max(0, old.length - 5))) f.life = Math.min(f.life, f.t + 0.04);
          fx.push({ kind: "burst", x: e.x, y: e.y, t: 0, life: 0.3, color, radius: Math.min(104, 34 + e.size * 6 + e.chainDepth * 5), ang: (e.x * 0.37 + e.y * 0.61) % 6.283, still: REDUCED_MOTION?.matches ?? false });
        }
        for (let k = 0; k < Math.min(16, e.size * 4); k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 120 + Math.random() * 260;
          fx.push({ kind: "spark", x: e.x, y: e.y, t: 0, life: 0.5 + Math.random() * 0.3, color, radius: 3 + Math.random() * 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
        // 터진 자리에 색이 번지고 껍질이 조각나 날아간다 (한꺼번에 많이 터지면 번짐은 최근 열둘만)
        {
          const old = fx.filter((f) => f.kind === "splat");
          for (const f of old.slice(0, Math.max(0, old.length - 11))) f.life = Math.min(f.life, f.t + 0.08);
          fx.push({ kind: "splat", x: e.x, y: e.y, t: 0, life: 0.6, color, radius: 30 + Math.min(12, e.size) * 5 });
          for (let k = 0; k < Math.min(7, 2 + e.size); k++) {
            const a = (k / Math.min(7, 2 + e.size)) * Math.PI * 2 + Math.random();
            const sp = 150 + Math.random() * 150;
            fx.push({ kind: "shard", x: e.x + Math.cos(a) * 12, y: e.y + Math.sin(a) * 12, t: 0, life: 0.45 + Math.random() * 0.2, color, radius: 9 + Math.random() * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, ang: a });
          }
        }
        // 반짝 별: 방울이 터지는 느낌 (큰 팝일수록 많이)
        for (let k = 0; k < Math.min(4, 1 + Math.floor(e.size / 3)); k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 50 + Math.random() * 110;
          fx.push({ kind: "star", x: e.x, y: e.y, t: 0, life: 0.55 + Math.random() * 0.25, color: k % 2 ? "#ffe14d" : "#fff8e7", radius: 7 + Math.random() * 5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 });
        }
        // 무기가 날려서 터진 팝은 어떤 무기인지 알린다 (공·폭탄·원인 없음 제외)
        if (e.by && e.by !== "ball" && e.by !== "bomb" && e.by !== "none") {
          fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.6, color: "#ffffff", radius: 40 + e.size * 8 });
          // 글자는 무기마다 처음 다섯 번만 (고리 효과는 계속 보인다. 후반에는 같은 글자가 네댓 곳에 동시에 떴다)
          const key = `pop:${e.by}`;
          // 저금통은 무리마다 같은 글이 겹쳐 뜬다: 주인공 위의 "저금 팡!" 하나로 알린다
          if (e.by !== "piggy_bank" && (weaponNameShown[key] = (weaponNameShown[key] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.x, y: e.y + 26, t: 0, life: 1.2, color: "#fff3c4", text: euro(weaponName(e.by)) ? `${weaponName(e.by)}으로 터짐` : `${weaponName(e.by)}로 터짐` });
        }
        shake = Math.min(14, shake + 3 + e.size * 1.5 + e.chainDepth * 2);
        lastPop = { x: e.x, y: e.y, t: game.time };
        // 태어나 처음 터뜨린 순간은 크게 축하한다 (평소와 똑같이 지나가 무엇을 해냈는지 몰랐다)
        if (run && run !== firstPopOf && save.runs === 0 && !run.dev) {
          firstPopOf = run;
          if (run.stageIndex === 0 && !run.endless) {
            const candy = ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff", "#c9b2ff"];
            fx.push({ kind: "rays", x: e.x, y: e.y, t: 0, life: 0.9, color: "#ffd84a", radius: 150 });
            for (let k = 0; k < 18; k++) {
              const a = (k / 18) * Math.PI * 2;
              const sp = 200 + (k % 3) * 70;
              fx.push({ kind: k % 3 ? "shard" : "star", x: e.x, y: e.y, t: 0, life: 0.8 + (k % 3) * 0.15, color: candy[k % 5]!, radius: 10, ang: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90 });
            }
            // 멀리 화면 끝에서 터져도 글은 눈에 드는 곳에
            const near = (v: number, c: number, d: number): number => Math.min(c + d, Math.max(c - d, v));
            fx.push({ kind: "text", x: near(e.x, game.player.x, 260), y: near(e.y - 40, game.player.y - 40, 140), t: 0, life: 1.7, color: "#ffe14d", text: "첫 팡!", size: 2.1, gala: true });
          }
        }
        sfx.pop(e.size, e.chainDepth, sideOf(e.x));
        if (e.chainDepth >= 1 || e.size >= 5) hitStop = Math.max(hitStop, Math.min(0.09, 0.04 + e.chainDepth * 0.015 + Math.max(0, e.size - 4) * 0.01));
        // 연쇄 총합: 이어지는 동안 단계와 터뜨린 수를 모아, 끊기면 화면 위쪽에 한 번 크게 보여 준다
        if (e.chainDepth >= 1) {
          if (!chainRun || game.time - chainRun.t > RULES.chain.window + 0.6) chainRun = { depth: 0, pops: 0, t: game.time };
          chainRun.depth = Math.max(chainRun.depth, e.chainDepth + 1);
          chainRun.pops += e.size;
          chainRun.t = game.time;
        }
        if (e.chainDepth >= 1) {
          // 연쇄: 앞 팝에서 이 팝으로 빛줄기를 잇고, 단계가 오를수록 글자가 커지고 더 흔들린다
          if (prevPop && game.time - prevPop.t < RULES.chain.window + 0.6) fx.push({ kind: "line", x: prevPop.x, y: prevPop.y, x2: e.x, y2: e.y, t: 0, life: 0.45, color, radius: 6 + Math.min(6, e.chainDepth * 2) });
          // 연쇄 글자는 최근 둘만 남긴다 (연쇄가 많으면 예닐곱 개가 겹쳤다)
          {
            const chains = fx.filter((f) => f.kind === "text" && f.text?.startsWith("CHAIN"));
            for (const old of chains.slice(0, Math.max(0, chains.length - 1))) fx.splice(fx.indexOf(old), 1);
            // 남은 앞 단계도 새 글이 뜨면 금방 스러진다 (×2, ×3, ×4가 함께 떠 판을 가렸다)
            for (const old of chains.slice(-1)) old.life = Math.min(old.life, old.t + 0.25);
          }
          // 여섯 단계부터는 다른 급: 빛살 위에 무지개 글자가 더 크게 뜬다
          const big = e.chainDepth + 1 >= BIG_CHAIN;
          if (big) {
            for (const old of fx) if (old.kind === "rays" && old.gala) old.life = Math.min(old.life, old.t + 0.12);
            fx.push({ kind: "rays", x: e.x, y: e.y - 8, t: 0, life: 0.7, color: "#ffd84a", radius: 150 + Math.min(6, e.chainDepth - 5) * 16, gala: true });
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + e.x;
              fx.push({ kind: "star", x: e.x, y: e.y, t: 0, life: 0.6, color: ["#ff8fcf", "#ffe14d", "#7ee8ff", "#8dffb0"][k % 4]!, radius: 12, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260 });
            }
          }
          fx.push({ kind: "text", x: e.x, y: e.y, t: 0, life: big ? 1.25 : 1.0, color: CHAIN_COLOR[Math.min(CHAIN_COLOR.length - 1, e.chainDepth)]!, text: `CHAIN ×${e.chainDepth + 1}!`, size: big ? Math.min(2.75, 2.2 + (e.chainDepth - 5) * 0.12) : [1.2, 1.32, 1.46, 1.68, 2][e.chainDepth] ?? 2, gala: big });
          // 다섯부터는 화면 가장자리도 잠깐 빛난다. 단계가 오를수록 세고, 여섯부터는 두 색 (노랑·주황은 보라 바닥에서 탁해진다)
          if (e.chainDepth + 1 >= 5) lightEdge(big ? ["#ff4fb0", "#3fd0ff"] : ["#ff4fb0"], Math.min(0.9, 0.45 + (e.chainDepth - 4) * 0.09));
          shake = Math.min(18, shake + 2 + e.chainDepth);
        }
        else if (e.cushions >= 3) {
          // 쓰리쿠션: 가장 큰 보너스. 크게 알리고 화면을 더 흔든다
          fx.push({ kind: "rays", x: e.x, y: e.y, t: 0, life: 0.6, color: "#7ee8ff", radius: 130 });
          for (let k = 0; k < 3; k++) fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.1 * k, life: 0.5, color: k % 2 ? "#ffffff" : "#9fe3ff", radius: 90 + k * 34 });
          fx.push({ kind: "text", x: e.x, y: e.y, t: 0, life: 1.4, size: 1.45, color: "#ffcf5a", text: `${e.cushions}쿠션! +${Math.round((RULES.ball.cushionBonus[3] ?? 0) * 100)}%` });
          shake = Math.min(18, shake + 6);
          hitStop = Math.max(hitStop, 0.08);
        } else if (e.cushions >= 1) {
          fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.45, color: "#9fe3ff", radius: 70 + e.cushions * 25 });
          fx.push({ kind: "text", x: e.x, y: e.y, t: 0, life: 1, color: "#9fe3ff", text: `${e.cushions}쿠션 +${Math.round((RULES.ball.cushionBonus[e.cushions] ?? 0) * 100)}%` });
        } else if (e.cushion) fx.push({ kind: "text", x: e.x, y: e.y, t: 0, life: 0.9, color: "#9fe3ff", text: "쿠션!" });
        break;
      }
      case "chain-miss": {
        // 같은 색에 맞았지만 무리가 모자라 붙기만 함: 왜 안 터졌는지 "2/3"으로 보여 준다
        const col = PALETTE[e.color];
        // 꽃 범퍼 등에 튕겨 같은 적이 연달아 닿으면 같은 표기가 겹겹이 쌓인다: 같은 적은 1.2초에 한 번, 같은 자리의 같은 글자는 하나로 합친다
        const last = missAt.get(e.id);
        if (last !== undefined && game.time - last < 1.2) break;
        missAt.set(e.id, game.time);
        if (missAt.size > 300) for (const [k, t] of missAt) if (game.time - t > 1.2) missAt.delete(k);
        const label = `${e.size}/${e.need}`;
        if (fx.some((f) => f.kind === "text" && f.text === label && f.t < 0.8 && Math.hypot(f.x - e.x, f.y - (e.y - MISS_UP)) < 60)) break;
        fx.push({ kind: "text", x: e.x, y: e.y - MISS_UP, t: 0, life: 0.9, color: col, text: label, size: 1.08 });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.35, color: col, radius: 30 });
        break;
      }
      case "chain-bounce":
        // 연쇄가 다른 색·회색에 막혀 튕김: 작은 불꽃
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 90 + Math.random() * 120;
          fx.push({ kind: "spark", x: e.x, y: e.y, t: 0, life: 0.35, color: "#ffe9a8", radius: 2 + Math.random() * 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
        break;
      case "whistle": {
        dbg.whistles = (dbg.whistles ?? 0) + 1;
        // 입바람(코드 이름 whistle)은 밀기 전용: 하늘색 고리와 퍼지는 물방울, "후-" 소리 (팝 충격파와 구별). 날아간 적은 회색 꼬리.
        // 12/4: 아래쪽에 같은 case가 하나 더 있어 소리와 물방울이 한 번도 나오지 않던 것을 합쳤다
        const p = game.player;
        const rad = RULES.whistle.radius * p.stats.area;
        sfx.whistle();
        fx.push({ kind: "ring", x: p.x, y: p.y, t: 0, life: 0.5, color: "#bfefff", radius: rad });
        fx.push({ kind: "ring", x: p.x, y: p.y, t: 0, life: 0.35, color: "#e4f7ff", radius: rad * 0.6 });
        // 입바람: 후 불어 낸 작은 방울들이 사방으로 퍼진다
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2 + Math.random() * 0.3;
          const sp = RULES.whistle.radius * (1.0 + Math.random() * 0.7);
          fx.push({ kind: "bubble", x: game.player.x, y: game.player.y, t: 0, life: 0.5 + Math.random() * 0.25, color: "#ffffff", radius: 5 + Math.random() * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
        break;
      }
      case "blast":
        sfx.boom(sideOf(e.x));
        shake = Math.min(14, shake + 4);
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.4, color: "#ffd43b", radius: e.radius });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.3, color: "#ff5d8f", radius: e.radius * 0.6 });
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          fx.push({ kind: "spark", x: e.x, y: e.y, t: 0, life: 0.5, color: k % 2 ? "#ffd43b" : "#7ee8ff", radius: 3, vx: Math.cos(a) * e.radius * 2.2, vy: Math.sin(a) * e.radius * 2.2 });
        }
        break;
      case "gust": {
        sfx.gust();
        const mid = Math.atan2(e.dy, e.dx);
        const half = (e.coneDeg * Math.PI) / 180;
        fx.push({ kind: "gust", x: e.x, y: e.y, t: 0, life: 0.42, color: "#e2d4ff", radius: e.range, ang: mid, half });
        // 바람에 실려 가는 잎과 반짝이
        for (let k = 0; k < 7; k++) {
          const a = mid - half * 0.8 + (half * 1.6 * k) / 6;
          const sp = e.range * (1.4 + (k % 3) * 0.35);
          fx.push({ kind: k % 2 ? "star" : "spark", x: e.x + Math.cos(a) * 26, y: e.y + Math.sin(a) * 26, t: 0, life: 0.5, color: k % 2 ? "#e2d4ff" : "#d2f060", radius: k % 2 ? 6 : 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
        break;
      }
      case "player-hit":
        // 범퍼 방패를 든 동안에는 닿는 피해가 줄어든다: 배우는 동안 몇 번 알린다
        if (!game.player.dead && game.walls.some((w) => w.carried) && game.time - guardSaid > 3 && (weaponNameShown["guard"] = (weaponNameShown["guard"] ?? 0) + 1) <= 5) {
          guardSaid = game.time;
          fx.push({ kind: "text", x: game.player.x, y: game.player.y - 40, t: 0, life: 1, color: "#ffe14d", text: "방패로 덜 아프다" });
        }
        hitFlash = HIT_FLASH;
        shake = Math.min(14, shake + 6);
        if (!game.player.dead) sfx.hit();
        break;
      case "fire": {
        if (e.weapon === "frost_breath" && e.hits > 0) sfx.frost();
        // 무기 발사선: 올가미는 줄, 킥·페인트는 짧은 선, 충격파는 고리
        const p = game.player;
        const look: Record<string, { color: string; w: number }> = {
          lasso: { color: "#ff8fd8", w: 5 },
          kick: { color: "#fff8e7", w: 6 },
          paint_gun: { color: "#c9b6ff", w: 3 },
        };
        // 무기 이름은 무기마다 처음 다섯 번만 띄운다 (배우는 동안만. 무기가 여럿이면 글자가 겹쳐 화면을 가렸다)
        if (e.hits > 0 && e.weapon !== "shockwave" && e.weapon !== "piggy_bank" && (weaponNameShown[e.weapon] = (weaponNameShown[e.weapon] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: p.x, y: p.y + 60, t: 0, life: 0.5, color: "#d9e4ea", text: weaponName(e.weapon) });
        const st = look[e.weapon];
        if (st) {
          for (const id of e.ids) {
            const t = game.enemies.find((x) => x.id === id);
            if (t) {
              fx.push({ kind: "line", x: p.x, y: p.y, x2: t.x, y2: t.y, t: 0, life: e.weapon === "lasso" ? 0.35 : 0.18, color: st.color, radius: st.w });
              // 맞은 자리에 임팩트 고리 (무기가 적을 날렸다는 표시)
              fx.push({ kind: "ring", x: t.x, y: t.y, t: 0, life: 0.3, color: st.color, radius: t.radius + 16 });
            }
          }
        }
        if (e.weapon === "shockwave") {
          const w = game.weapons.find((x) => x.def.id === "shockwave");
          fx.push({ kind: "ring", x: p.x, y: p.y, t: 0, life: 0.3, color: "#9fe3ff", radius: (w?.level.params.radius ?? 130) * p.stats.area * 1.4 });
        }
        break;
      }
      case "star-land": {
        sfx.starfall();
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.25, color: "#fff4aa", radius: 46 });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.35, color: "#ffe27a", radius: 34 });
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.3;
          fx.push({ kind: "star", x: e.x, y: e.y, t: 0, life: 0.45, color: ["#ffe14d", "#ff86c8", "#7ee8ff"][k % 3]!, radius: 7, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110 });
        }
        if ((weaponNameShown["star-land"] = (weaponNameShown["star-land"] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.x, y: e.y - 26, t: 0, life: 1, color: "#fff4aa", text: "무지개!" });
        break;
      }
      case "swap": {
        // 바꿔치기: 두 자리를 잇는 휜 줄 (방울이 순간이동한 것처럼 보이지 않게)
        sfx.swap();
        dbg.swaps = (dbg.swaps ?? 0) + 1;
        fx.push({ kind: "swap", x: e.ax, y: e.ay, x2: e.bx, y2: e.by, t: 0, life: 0.6, color: "#c89bff" });
        fx.push({ kind: "ring", x: e.ax, y: e.ay, t: 0, life: 0.45, color: "#ff8fd8", radius: 34 });
        fx.push({ kind: "ring", x: e.bx, y: e.by, t: 0, life: 0.45, color: "#8ff0d0", radius: 34 });
        if ((weaponNameShown["swap"] = (weaponNameShown["swap"] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.ax, y: e.ay - 26, t: 0, life: 1, color: "#ff8fd8", text: "바꿔!" });
        break;
      }
      case "gulp": {
        // 볼주머니: 삼킨 자리에서 입으로, 입에서 겨눈 무리로
        sfx.gulp();
        const p = game.player;
        // 삼킨 방울의 색: 겨눈 무리와 같은 색이다
        let near: (typeof game.enemies)[number] | null = null;
        for (const o of game.enemies) if (!near || Math.hypot(o.x - e.x, o.y - e.y) < Math.hypot(near.x - e.x, near.y - e.y)) near = o;
        const col = near ? PALETTE[near.color] : "#ffb08a";
        for (const f of e.from) fx.push({ kind: "slurp", x: f.x, y: f.y, x2: p.x, y2: p.y, t: 0, life: 0.38, color: col, radius: 13 });
        fx.push({ kind: "wave", x: p.x, y: p.y, t: -0.1, life: 0.34, color: "#ffcfa8", radius: 92, half: 0.42, ang: Math.atan2(e.y - p.y, e.x - p.x) });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.16, life: 0.42, color: col, radius: 46 });
        // 대장은 한 입 문다: 물린 자리에서 부스러기가 볼로 빨려 든다
        if (e.boss) {
          fx.push({ kind: "slurp", x: e.boss.x, y: e.boss.y, x2: p.x, y2: p.y, t: 0, life: 0.4, color: "#ffd43b", radius: 9 });
          fx.push({ kind: "ring", x: e.boss.x, y: e.boss.y, t: 0, life: 0.3, color: "#ffd43b", radius: 40 });
        }
        // 삼킨 수는 매번 보여 준다 (처음 몇 번은 이름과 함께)
        const first = (weaponNameShown["gulp"] = (weaponNameShown["gulp"] ?? 0) + 1) <= 5;
        if (first || e.from.length > 1) fx.push({ kind: "text", x: p.x, y: p.y - 44, t: 0, life: first ? 1 : 0.6, color: "#ffb08a", text: first ? `후룩! ×${e.from.length}` : `×${e.from.length}`, size: 1.2 });
        break;
      }
      case "echo": {
        sfx.echo();
        // 나팔 소리: 메아리 공이 나간 쪽으로 퍼지는 물결
        const b = game.balls.filter((o) => o.by === "echo_horn").at(-1);
        if (b) fx.push({ kind: "wave", x: e.x, y: e.y, t: 0, life: 0.5, color: "#8fe8ff", radius: 130, half: 0.62, ang: Math.atan2(b.vy, b.vx) });
        else fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.4, color: "#8fe8ff", radius: 50 });
        // 메아리가 잇따를 때(돌림노래·진화) 글이 쌓여 주인공을 가리지 않게 하나만
        if (!fx.some((f) => f.text === "야호!") && (weaponNameShown["echo"] = (weaponNameShown["echo"] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.x, y: e.y - 44, t: 0, life: 0.9, color: "#6ef0dc", text: "야호!" });
        break;
      }
      case "armor-break": {
        sfx.armorBreak();
        shake = Math.min(14, shake + 4);
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.22, color: "#9fe3ff", radius: 62 });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.45, color: "#9fe3ff", radius: e.radius });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.06, life: 0.4, color: "#ffffff", radius: e.radius * 0.6 });
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          fx.push({ kind: "bubble", x: e.x, y: e.y, t: 0, life: 0.45, color: "#ffffff", radius: 7, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190 });
        }
        fx.push({ kind: "text", x: e.x, y: e.y - 66, t: 0, life: 0.9, color: "#9fe3ff", text: "막았다!", size: 1.2 });
        break;
      }
      case "beat": {
        // 두근: 갑옷 색 고리 두 겹 (갑옷이 깨질 때보다 조용하게)
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.4, color: "#9fe3ff", radius: e.radius });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.12, life: 0.35, color: "#ff9ecb", radius: e.radius * 0.7 });
        // 고리만으로는 얇아 잘 안 보였다: 옅은 번쩍과 사방으로 튀는 분홍 방울 조각
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.18, color: "#ff9ecb", radius: 44 });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
          fx.push({ kind: "bubble", x: e.x, y: e.y, t: 0, life: 0.4, color: "#ff9ecb", radius: 6, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230 });
        }
        if ((weaponNameShown["beat"] = (weaponNameShown["beat"] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.x, y: e.y - 56, t: 0, life: 1, color: "#9fe3ff", text: "두근!" });
        break;
      }
      case "thread": {
        sfx.thread();
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.45, color: "#ff9ecb", radius: 60 });
        fx.push({ kind: "line", x: game.player.x, y: game.player.y, x2: e.x, y2: e.y, t: 0, life: 0.35, color: "#ff9ecb", radius: 4 });
        fx.push({ kind: "text", x: e.x, y: e.y - 36, t: 0, life: 1, color: "#ff9ecb", text: `묶음 ×${e.n}` });
        break;
      }
      case "clap": {
        sfx.clap();
        fx.push({ kind: "clap", x: e.x, y: e.y, t: 0, life: 0.5, color: "#ffd86b", radius: e.radius });
        if ((weaponNameShown["clap"] = (weaponNameShown["clap"] ?? 0) + 1) <= 5) fx.push({ kind: "text", x: e.x, y: e.y - 92, t: 0, life: 1, color: "#ffd08a", text: "짝짝!" });
        break;
      }
      case "sand": {
        sfx.sand();
        break;
      }
      case "bank": {
        sfx.bank();
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.55, color: "#ffd43b", radius: e.radius });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.1, life: 0.5, color: "#fff3c4", radius: e.radius * 0.7 });
        // 머리 위 저금통에서 동전이 솟구쳐 흩어진다
        for (let k = 0; k < 12; k++) {
          const a = (k / 11) * 2 - 1;
          fx.push({ kind: "coin", x: e.x + a * 10, y: e.y - 26, t: -(k % 3) * 0.05, life: 0.95, color: "#ffd43b", radius: 9 + (k % 3) * 2, vx: a * 190, vy: -250 - (1 - a * a) * 130 });
        }
        fx.push({ kind: "text", x: e.x, y: e.y - 74, t: 0, life: 1.1, color: "#ffd43b", text: "저금 팡!", size: 1.3 });
        break;
      }
      case "zap": {
        sfx.zap();
        // 번개 줄을 타고 따라 터짐: 터진 자리를 굵은 번개 모양으로 잇는다 (색이 아니라 꺾인 모양으로 알아본다)
        for (let k = 1; k < e.pts.length; k++) {
          const a = e.pts[k - 1]!;
          const b = e.pts[k]!;
          const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18;
          const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
          for (const [c, w] of [["#ffe14d", 7], ["#ffffff", 3]] as const) {
            fx.push({ kind: "line", x: a.x, y: a.y, x2: mx, y2: my, t: 0, life: 0.4, color: c, radius: w });
            fx.push({ kind: "line", x: mx, y: my, x2: b.x, y2: b.y, t: 0, life: 0.4, color: c, radius: w });
          }
        }
        break;
      }
      case "ball-throw":
        dbg.throws = (dbg.throws ?? 0) + 1;
        sfx.throwBall();
        break;
      case "chest-pickup": {
        // 상자는 모아 둔다: 머리 위 알림 + 위쪽 상자 개수가 튄다
        sfx.chest();
        // 보스가 터지는 중이면 글은 다 터진 뒤에 (글이 보스를 덮었다)
        soon(boomIn, () => void fx.push({ kind: "text", x: e.x, y: e.y + 20, t: 0, life: 1.6, color: e.kind === "boss" ? "#ffcf5a" : "#fff3c4", text: `${e.kind === "boss" ? "보스" : "엘리트"} 상자 획득 (정비 때 연다)` }));
        for (let k = 0; k < 10; k++) {
          const a = Math.random() * Math.PI * 2;
          fx.push({ kind: "spark", x: e.x, y: e.y, t: 0, life: 0.5, color: e.kind === "boss" ? "#ffcf5a" : "#fff3c4", radius: 3, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 - 60 });
        }
        if (hudRefs) {
          hudRefs.chests.classList.remove("bump");
          void hudRefs.chests.offsetWidth;
          hudRefs.chests.classList.add("bump");
        }
        break;
      }
      case "chest-open": {
        // 11/25: 상자는 창 없이 바로 열린다. 받은 보상을 플레이어 머리 위에 줄줄이 띄운다
        sfx.chest();
        const p = game.player;
        const lines = [...e.evolved.map((id) => `${weaponName(id)} 진화!`), ...e.picked.map(rewardName)];
        lines.forEach((text, k) => fx.push({ kind: "text", x: p.x, y: p.y + 70 + k * 32, t: 0, life: 2.8, color: k < e.evolved.length ? "#ffcf5a" : "#fff3c4", text: `상자: ${text}` }));
        break;
      }
      case "stage-clear": {
        if (run && run.stageIndex + 1 >= THRESHOLD.noHitFromStage && game.stats.damageTaken === 0) run.noHit = true;
        const wait = boomIn;
        boomIn = 0;
        clearHold = CLEAR_HOLD + wait;
        // 축하: 가장자리 빛과 위에서 쏟아지는 색종이, 주인공 뒤의 빛살과 양옆 아래에서 쏘아 올린 별
        const cheer = (): void => {
          sfx.clear();
          lightEdge(["#ff4fb0", "#3fd0ff"], 0.7);
          const [hx, hy] = [game.player.x, game.player.y];
          const [vw, vh] = [game.view?.w ?? 1100, game.view?.h ?? 620];
          for (let k = 0; k < 44; k++) {
            fx.push({ kind: "shard", x: hx + (Math.random() - 0.5) * vw, y: hy - vh * (0.15 + Math.random() * 0.4), t: -Math.random() * 0.35, life: 1.2 + Math.random() * 0.5, color: PALETTE[(["red", "blue", "yellow", "green"] as const)[k % 4]!], radius: 11 + Math.random() * 7, vx: (Math.random() - 0.5) * 160, vy: 60 + Math.random() * 140 });
          }
          if (game.stage?.clear !== "boss") fx.push({ kind: "rays", x: hx, y: hy, t: 0, life: 1.2, color: "#ffd84a", radius: 170 });
          fx.push({ kind: "ring", x: hx, y: hy, t: 0, life: 0.5, color: "#ffe14d", radius: 130 });
          for (let k = 0; k < 26; k++) {
            const side = k % 2 ? 1 : -1;
            const sp = 420 + Math.random() * 380;
            const a = -Math.PI / 2 - side * (0.25 + Math.random() * 0.45);
            fx.push({ kind: k % 3 ? "star" : "bubble", x: hx + side * 230, y: hy + 150, t: -(k >> 1) * 0.02, life: 0.9 + Math.random() * 0.4, color: ["#ffe14d", "#ff8fcf", "#7ee8ff", "#8dffb0"][k % 4]!, radius: 9 + Math.random() * 6, vx: Math.cos(a) * sp * 0.6, vy: Math.sin(a) * sp * 0.75 });
          }
        };
        soon(wait, cheer);
        // 도전 카드 보상
        if (stageDare === "tough") game.held.push("elite");
        if (stageDare === "spicy") game.player.gold += RULES.dare.spicyGold;
        if (stageDare) fx.push({ kind: "text", x: game.player.x, y: game.player.y - 60, t: 0, life: 2, color: "#ff9d5c", text: `도전 카드 성공! ${stageDare === "tough" ? "엘리트 상자 +1" : `골드 +${RULES.dare.spicyGold}`}`, size: 1.2 });
        stageDare = null;
        const clearKind = game.stage?.clear ?? "survive";
        let sign: NonNullable<typeof banner> = { text: clearKind === "boss" ? "BOSS CLEAR!" : clearKind === "elites" ? "ELITE CLEAR!" : "STAGE CLEAR!", sub: game.stats.poppedEnemies > 0 ? `방울 ${num(game.stats.poppedEnemies)}개 팡!` : "", t: CLEAR_HOLD + 0.2 };
        // 번 골드를 한마디로 (상점에 들어서면 그만큼 불어난다)
        const earned = stageGold(game);
        if (earned > 0) sign.sub = [sign.sub, `골드 +${earned}`].filter(Boolean).join(" · ");
        // 끝없는 밤의 20·30·40·50: 작은 축하
        if (run?.endless && (MILESTONES as readonly number[]).includes(run.stageIndex + 1)) {
          sign = { text: `끝없는 밤 ${run.stageIndex + 1}스테이지!`, sub: "밤이 더 깊어진다", t: CLEAR_HOLD + 0.6 };
          sfx.milestone(run.stageIndex + 1);
        }
        if (wait > 0) banner = null;
        soon(wait, () => (banner = sign));
        // 남은 방울은 작은 빈 방울이 되어 둥실 떠오르며 흩어진다 (터지는 팝과 구별, 많으면 일부만)
        const left = prevEnemies.filter((x) => !x.dead);
        const stride = Math.max(1, Math.ceil(left.length / 120));
        for (let k = 0; k < left.length; k += stride) {
          const x = left[k]!;
          fx.push({ kind: "ring", x: x.x, y: x.y, t: 0, life: 0.5 + Math.random() * 0.4, color: "rgba(235,240,245,0.75)", radius: x.radius + 10 });
          const a = Math.random() * Math.PI * 2;
          fx.push({ kind: "bubble", x: x.x, y: x.y, t: 0, life: 0.9 + Math.random() * 0.4, color: x.color === "rainbow" ? "#ffffff" : PALETTE[x.color], radius: x.radius * 0.7, vx: Math.cos(a) * 30, vy: -50 - Math.random() * 40 });
        }
        break;
      }
      case "stage-event":
        banner = { text: e.name, sub: e.sub, t: 2.4 };
        sfx.warn();
        break;
      case "commotion": {
        const [name, sub] = COMMOTION_TEXT[e.id];
        if (e.what === "warn") {
          banner = { text: `소동 · ${name}`, sub: `${e.id === "mono" ? `${sub} (${COLOR_WORD[e.color]})` : sub}${firstTime("@commotion") ? " · 끝까지 버티면 골드" : ""}`, t: RULES.commotion.warn + 0.6, uproar: { id: e.id, tint: commotionTint(e) } };
          commotionPic(e.id);
          sfx.warn();
        } else if (e.what === "start") {
          if (run) run.dex = mergeDex(run.dex, { commotions: [e.id] });
          if (auto) dbg.log.push(`소동 s${run ? run.stageIndex + 1 : 0} ${name}`);
          sfx.parade();
        } else {
          uproarGold = { gold: e.gold ?? 0, until: game.time + 2.8 };
          for (let k = 0; k < 9; k++) {
            const a = (k - 4) / 4;
            fx.push({ kind: "coin", x: game.player.x + a * 12, y: game.player.y - 24, t: -(k % 3) * 0.05, life: 0.95, color: "#ffd43b", radius: 9 + (k % 3) * 2, vx: a * 190, vy: -250 - (1 - a * a) * 130 });
          }
          sfx.chest();
        }
        break;
      }
      case "incident": {
        const T = {
          "altar-open": ["위험 제단", "원 안에 서면 가시 떼가 온다. 깨면 상자 하나 더"],
          "altar-taken": ["도전 시작!", "가시 떼를 버티고 상자를 챙기자"],
          "altar-gone": ["제단이 사라졌다", ""],
          parade: ["무지개 소풍", "어느 색과도 이어지는 방울이 지나간다"],
        } as const;
        const [text, sub] = T[e.what];
        banner = { text, sub, t: e.what === "altar-gone" ? 1.2 : 2.6 };
        if (e.what === "altar-open") sfx.altar();
        else if (e.what === "parade") sfx.parade();
        else if (e.what === "altar-taken") sfx.warn();
        break;
      }
      case "friend-come": {
        // 이름 뒤의 갈래("(당구)")는 뺀다
        const name = CHARACTERS[e.who]?.name.split(" (")[0] ?? e.who;
        // 아직 안 연 친구면 어떻게 합류하는지 알려 준다
        const rule = guestRule || (run && !run.dev && !isCharacterUnlocked(save, e.who)) ? UNLOCKS.characters[e.who] : undefined;
        banner = { text: `${name} 등장!`, sub: rule ? `만나려면 · ${shortRule(rule.text)}` : "잠깐 곁에서 색 공을 던져 준다", t: (rule ? 3.6 : 2) + NOTE_FOLD, small: "#7ee8ff", pic: friendPortrait(e.who, 180) };
        // 타고 온 비눗방울이 톡 터진다
        fx.push({ kind: "ring", x: e.x, y: e.y, t: -0.4, life: 0.5, color: "#7ee8ff", radius: 60 });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          fx.push({ kind: k % 2 ? "bubble" : "shard", x: e.x + Math.cos(a) * 24, y: e.y + Math.sin(a) * 24, t: -0.4, life: 0.5, color: "#bff3ff", radius: k % 2 ? 6 : 9, ang: a, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 - 40 });
        }
        sfx.parade();
        break;
      }
      case "friend-bye":
        fx.push({ kind: "bye", x: e.x, y: e.y, t: 0, life: 0.9, color: "#7ee8ff", shape: e.who });
        fx.push({ kind: "text", x: e.x, y: e.y + 50, t: 0, life: 1.1, color: "#7ee8ff", text: "다음에 또!" });
        break;
      case "gift-come":
        if (noteFree()) banner = { text: "선물 방울이 나타났다", sub: "도망가기 전에 터뜨리면 선물이 나온다", t: 2 + NOTE_FOLD, small: "#ffd23f", pic: enemyPortrait("jelly", "normal", "gift", 180) };
        sfx.starfall();
        break;
      case "gift-gone":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.4, color: "#ffd23f", radius: 34 });
        fx.push({ kind: "text", x: e.x, y: e.y - 30, t: 0, life: 1.1, color: "#ffd23f", text: "놓쳤다" });
        break;
      case "gift-open": {
        const text = e.reward === "gold" ? `선물: 골드 +${RULES.visits.gift.gold}` : e.reward === "milk" ? "선물: 체리 한 쌍" : "선물: 색 폭탄 셋";
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.6, color: "#ffd23f", radius: 90 });
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.25, color: "#fff6b0", radius: 50 });
        // 상자와 리본 조각이 튀고, 나온 선물이 크게 떠오른다
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 + 0.3;
          const sp = 170 + (k % 3) * 50;
          fx.push({ kind: "shard", x: e.x, y: e.y, t: 0, life: 0.6 + (k % 3) * 0.1, color: ["#fff3d6", "#9a7bff", "#ffd23f"][k % 3]!, radius: 9, ang: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80 });
        }
        fx.push({ kind: "prize", x: e.x, y: e.y, t: 0, life: 1.6, color: "#ffd23f", shape: e.reward });
        fx.push({ kind: "text", x: e.x, y: e.y + 34, t: 0, life: 1.6, color: e.reward === "gold" ? "#ffd23f" : e.reward === "milk" ? "#8ff0ae" : "#cbb8ff", text });
        if (e.reward === "gold") {
          for (let k = 0; k < 12; k++) {
            const a = (k - 5.5) / 5.5;
            fx.push({ kind: "coin", x: e.x + a * 12, y: e.y - 20, t: -(k % 3) * 0.05, life: 0.95, color: "#ffd43b", radius: 9 + (k % 3) * 2, vx: a * 190, vy: -250 - (1 - a * a) * 130 });
          }
        } else if (e.reward === "milk") {
          // 체리 물방울이 주인공에게 빨려 들고 초록 고리가 인다
          for (let k = 0; k < 3; k++) fx.push({ kind: "slurp", x: e.x, y: e.y - 20, x2: game.player.x, y2: game.player.y, t: -0.25 - k * 0.12, life: 0.5, color: "#ff7a9c", radius: 10 });
          fx.push({ kind: "ring", x: game.player.x, y: game.player.y, t: -0.7, life: 0.5, color: "#7ff0b0", radius: 56 });
        } else {
          // 폭탄 셋이 놓인 자리로 보랏빛이 날아간다
          for (const b of game.bombs.slice(-RULES.visits.gift.bombs)) {
            fx.push({ kind: "slurp", x: e.x, y: e.y - 20, x2: b.x, y2: b.y, t: 0, life: 0.45, color: PALETTE[b.color], radius: 11 });
            fx.push({ kind: "ring", x: b.x, y: b.y, t: -0.35, life: 0.45, color: PALETTE[b.color], radius: 40 });
          }
        }
        sfx.chest();
        break;
      }
      case "burst":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.55, color: "#ffcf5a", radius: e.radius });
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.25, color: "#fff6b0", radius: e.radius * 0.5 });
        if (e.id === "push") {
          // 사방으로 밀려 나가는 바람 물결 셋
          for (let k = 0; k < 3; k++) fx.push({ kind: "gust", x: e.x, y: e.y, t: 0, life: 0.6, color: "#e2f4ff", radius: e.radius, ang: (k * Math.PI * 2) / 3 - Math.PI / 2, half: Math.PI / 3 });
          sfx.whistle();
        } else if (e.id === "bombs") sfx.chest();
        else {
          // 물든 방울마다 위에서 물감이 벼락처럼 꽂히고 튄다
          // 손의 공은 그사이 던져서 바뀌었을 수 있다: 가까운 방울 사이에 가장 많은 색이 물든 색이다
          const far = (o: { x: number; y: number }): number => Math.hypot(o.x - e.x, o.y - e.y);
          const near = game.enemies.filter((o) => !o.dead && o.rank === "normal" && far(o) <= e.radius).sort((a, b) => far(a) - far(b)).slice(0, RULES.cards.burst.paint.count);
          const many = (c: string): number => near.filter((o) => o.color === c).length;
          const hit = near.filter((o) => near.every((q) => many(o.color) >= many(q.color)));
          for (const [k, o] of hit.entries()) {
            const t = -k * 0.025;
            const color = PALETTE[o.color];
            fx.push({ kind: "bolt", x: o.x, y: o.y, t, life: 0.4, color });
            fx.push({ kind: "ring", x: o.x, y: o.y, t: t - 0.08, life: 0.35, color, radius: 34 });
            for (let q = 0; q < 4; q++) fx.push({ kind: "spark", x: o.x, y: o.y, t: t - 0.08, life: 0.4, color, radius: 4, vx: Math.cos(q * 1.57 + k) * 110, vy: Math.sin(q * 1.57 + k) * 110 });
          }
          sfx.bomb();
        }
        break;
      case "guard-break":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.5, color: "#fff8e7", radius: RULES.traits.guardRadius });
        fx.push({ kind: "text", x: e.x, y: e.y - 30, t: 0, life: 1, color: "#fff8e7", text: "우산 접힘!" });
        sfx.stick(sideOf(e.x));
        break;
      case "split":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.35, color: PALETTE[e.color === "rainbow" ? "yellow" : e.color], radius: 40 });
        break;
      case "squirt":
        break;
      case "drum-come":
        if (noteFree()) banner = { text: "둥둥 방울이 왔다", sub: "둥둥 소리에 곁의 방울이 빨라진다. 먼저 터뜨리자", t: 2.2 + NOTE_FOLD, small: "#ffd76a", pic: enemyPortrait("drum", "normal", "drum", 180) };
        sfx.drumCome();
        break;
      case "drum-stop":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.55, color: "#ffe14d", radius: e.radius });
        fx.push({ kind: "text", x: e.x, y: e.y - 30, t: 0, life: 1, color: "#ffe14d", text: "박자 끊김!" });
        break;
      case "prism": {
        const c = e.id === "rain" ? "#9fe3ff" : e.id === "shield" ? "#c9b6ff" : "#ff9ad6";
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.5, color: c, radius: e.radius });
        const candy = ["#ff9ac0", "#ffe08a", "#a8f5c0", "#8fe0ff", "#c9b2ff"];
        if (e.id === "shield") {
          // 비눗방울이 터진 조각과 물방울이 둘레로 튄다
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + 0.2;
            const sp = 150 + (k % 3) * 45;
            fx.push({ kind: k % 2 ? "bubble" : "shard", x: e.x + Math.cos(a) * 26, y: e.y + Math.sin(a) * 26, t: 0, life: 0.5 + (k % 3) * 0.08, color: candy[k % 5]!, radius: k % 2 ? 7 : 11, ang: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 });
          }
          fx.push({ kind: "text", x: e.x, y: e.y - 36, t: 0, life: 0.9, color: c, text: "방패!" });
          sfx.armorBreak();
        } else if (e.id === "rain") {
          sfx.whistle();
          // 물든 방울마다 머리 위에 구름. 색을 칠한 바로 뒤라 가까운 차례로 count개가 그 방울들이다 (combat/prism.ts paintNear)
          const wet = game.enemies
            .filter((q) => !q.dead && q.rank === "normal" && q.color !== "rainbow" && Math.hypot(q.x - e.x, q.y - e.y) <= e.radius)
            .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y) || a.id - b.id)
            .slice(0, RULES.cards.prism.rain.count);
          for (const [k, q] of wet.entries()) fx.push({ kind: "rain", x: q.x, y: q.y, t: -k * 0.04, life: 1, color: PALETTE[q.color], over: q });
        } else {
          // 폭죽 주머니: 놓인 폭탄 둘레로 색종이가 튄다
          for (let k = 0; k < 10; k++) {
            const a = -Math.PI / 2 + (k - 4.5) * 0.3;
            const sp = 170 + (k % 3) * 50;
            fx.push({ kind: k % 3 ? "shard" : "star", x: e.x, y: e.y, t: 0, life: 0.6 + (k % 3) * 0.1, color: candy[k % 5]!, radius: k % 3 ? 8 : 9, ang: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60 });
          }
        }
        break;
      }
      case "wind-start": {
        const dir = Math.abs(e.dx) > Math.abs(e.dy) ? (e.dx > 0 ? "→" : "←") : e.dy > 0 ? "↓" : "↑";
        banner = { text: `돌풍 ${dir}`, sub: "날아가는 공과 방울이 바람에 휜다", t: 1.7 + NOTE_FOLD, small: "#bfeaff", pic: windPic(Math.abs(e.dx) > Math.abs(e.dy) ? (e.dx > 0 ? 0 : Math.PI) : e.dy > 0 ? Math.PI / 2 : -Math.PI / 2) };
        break;
      }
      case "ball-swap":
        dbg.ballSwaps = (dbg.ballSwaps ?? 0) + 1;
        sfx.stick();
        aimCache = null;
        break;
      case "ball-cushion": {
        // 쿠션: 튕긴 자리에 번쩍·불꽃, 쿠션 수가 늘수록 크고 음이 올라간다 (전에는 작은 고리와 숫자뿐이었다)
        sfx.cushion(e.n, sideOf(e.x));
        const hot = e.n >= 3 ? "#ffcf5a" : "#9fe3ff";
        const quick = fx.some((f) => f.kind === "flash" && f.life === 0.18 && Math.hypot(f.x - e.x, f.y - e.y) < 90);
        fx.push({ kind: "flash", x: e.x, y: e.y, t: 0, life: 0.18, color: hot, radius: 34 + Math.min(4, e.n) * 10 });
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.3, color: hot, radius: 26 + Math.min(4, e.n) * 12 });
        // 좁은 벽 사이에서 연달아 튕기면 1, 2, 3 … 17이 다 쌓이고 번쩍임이 겹쳐 주인공을 덮었다: 바로 앞 숫자는 지우고, 번쩍임과 고리는 한 자리에 하나만
        {
          const mine = fx.filter((f) => f.kind === "text" && f.text === String(e.n - 1)).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
          if (mine) fx.splice(fx.indexOf(mine), 1);
          for (const [kind, life] of [["flash", 0.18], ["ring", 0.3]] as const) {
            const lit = fx.filter((f) => f.kind === kind && f.life === life && f.color === hot && Math.hypot(f.x - e.x, f.y - e.y) < 90);
            for (const f of lit.slice(0, -1)) fx.splice(fx.indexOf(f), 1);
          }
        }
        // 연달아 튕기는 중이면 별 조각도 셋만 (검은 점처럼 쌓였다)
        for (let k = 0; k < (quick ? 3 : 3 + Math.min(4, e.n) * 2); k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 90 + Math.random() * 160;
          fx.push({ kind: "star", x: e.x, y: e.y, t: 0, life: 0.3 + Math.random() * 0.2, color: k % 2 ? hot : "#fff8e7", radius: 3 + Math.random() * 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
        fx.push({ kind: "text", x: e.x, y: e.y - 18, t: 0, life: 0.6, color: hot, text: String(e.n), size: Math.min(1.6, 1.1 + e.n * 0.12) });
        break;
      }
      case "ball-miss":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.25, color: "rgba(244,239,225,0.6)", radius: 20 });
        break;
      case "ball-stick":
        sfx.stick(sideOf(e.x));
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.3, color: "#fff3c4", radius: 30 });
        break;
      case "boss-spawn": {
        sfx.boss();
        shake = Math.min(18, shake + 10);
        const bossKind = game.enemies.find((x) => x.id === e.id)?.kind ?? "";
        if (bossKind === "moon_bubble") sfx.moon();
        const bossName = game.enemyDefs[bossKind]?.name ?? "보스";
        // 대장은 화면 밖에서 걸어 들어온다: 띠에 얼굴이 미끄러져 들어오고 화면 가장자리가 보스의 빛깔로 물든다. 그 밑에서 보스마다 다른 연출이 1.8초 지나간다
        lightEdge(INTRO_TINT[bossKind]?.edge ?? ["#ff2f5c", "#ff7a3c"], 0.95);
        banner = bossKind === "wool_giant"
          ? { text: `BOSS · ${bossName}`, sub: "빨간 바닥을 피하고, 머리 위 색 공을 맞혀라 · 돌진은 블록으로 유인", t: 3.5, mood: "boss" }
          : bossKind === "moon_bubble"
          ? { text: `BOSS · ${bossName}`, sub: "연쇄로 터뜨려야 크게 아프다 · 원의 틈으로, 달빛 줄 사이로 비켜라", t: 3.5, mood: "boss" }
          : { text: `BOSS · ${bossName}`, sub: "머리 위 색 공을 맞혀라 · 보호막은 쿠션 공으로 깬다", t: 3.5, mood: "boss" };
        banner.pic = enemyPortrait(bossKind, "boss", null, 240);
        banner.boss = bossKind;
        break;
      }
      case "elite-spawn": {
        sfx.warn();
        const sub: Record<string, string> = {
          chief_jelly: "내려찍기를 피하고, 몸 색 공을 맞혀라",
          chameleon: "물줄기를 피하고, 몸 색 공을 맞혀라 (색이 바뀐다)",
          armored: "돌진을 블록으로 유인해 기절시켜라",
        };
        banner = { text: `ELITE · ${game.enemyDefs[e.kind]?.name ?? "엘리트"}`, sub: sub[e.kind] ?? "곁에서 터뜨리면 보물 상자", t: ELITE_NOTE + NOTE_FOLD, small: "#ffd54a", pic: enemyPortrait(e.kind, "elite", null, 180) };
        break;
      }
      case "eclipse":
        banner = { text: "월식!", sub: "잠깐 피해를 받지 않는다. 공격을 피해라", t: 2.4 };
        sfx.eclipse();
        dbg.eclipses = (dbg.eclipses ?? 0) + 1;
        break;
      case "eclipse-end":
        banner = { text: "월식 끝", sub: "다시 때릴 수 있다", t: 1.4 };
        sfx.eclipseEnd();
        break;
      case "boss-phase":
        banner = { text: "PHASE 2", sub: "공격이 빨라진다", t: 2 };
        break;
      case "weak-hit":
        fx.push({ kind: "ring", x: e.x, y: e.y, t: 0, life: 0.45, color: "#ffcf5a", radius: 70 });
        fx.push({ kind: "text", x: e.x, y: e.y - 30, t: 0, life: 1.1, color: "#ffcf5a", text: e.cushions > 0 ? `약점! ${e.cushions}쿠션` : "약점!" });
        shake = Math.min(16, shake + 6);
        hitStop = Math.max(hitStop, 0.06);
        sfx.pop(4, 1, sideOf(e.x));
        break;
      case "groggy": {
        const t = game.enemies.find((x) => x.id === e.id);
        if (t) fx.push({ kind: "text", x: t.x, y: t.y - t.radius - 30, t: 0, life: 1.6, color: "#fff6b0", text: e.why === "crash" ? "쾅! 휘청!" : "보호막 깨짐! 휘청!" });
        shake = Math.min(18, shake + 8);
        hitStop = Math.max(hitStop, 0.1);
        sfx.chest();
        break;
      }
      case "shield-chip": {
        const t = game.enemies.find((x) => x.id === e.id);
        // 연달아 깎이면 앞 글자를 지운다 (두 글자가 겹쳐 "보보호막"으로 읽혔다)
        fx = fx.filter((f) => !(f.kind === "text" && f.text?.startsWith("보호막 ")));
        if (t) fx.push({ kind: "text", x: t.x, y: t.y + t.radius + 30, t: 0, life: 0.9, color: "#9fe3ff", text: e.left > 0 ? `보호막 ${e.left}` : "" });
        sfx.stick();
        break;
      }
      case "telegraph":
        if (e.act === "spotlight") sfx.beam();
        else sfx.warn();
        break;
      case "special-killed":
        if (e.rank === "boss") {
          bossDown = game.enemyDefs[e.kind]?.name ?? "보스";
          // 죽은 보스는 이 틱 끝에 목록에서 빠지므로 자리는 같은 틱의 보물 상자(보스 자리)로 찾는다
          const c = game.events.find((x) => x.type === "chest-drop" && x.kind === "boss");
          const calm = (REDUCED_MOTION?.matches ?? false) || lowEffects(quality, fxMode);
          const body = prevEnemies.find((x) => x.id === e.id);
          boomIn = calm || !body ? 0 : BOSS_BOOM;
          if (boomIn > 0 && body) {
            // 그냥 사라지지 않고: 떨면서 부풀고, 둘레에서 작은 팡이 잇달아 터지다가 크게 터진다
            const foe = { ...body, dead: false, hp: Math.max(1, body.hp), state: "walk" as const };
            for (const f of fx) if (f.kind === "text" && Math.hypot(f.x - foe.x, f.y - foe.y) < foe.radius * 2.6) f.life = Math.min(f.life, f.t + 0.1);
            fx.push({ kind: "fallen", x: foe.x, y: foe.y, t: 0, life: boomIn, color: "#ffffff", foe });
            for (let k = 0; k < 5; k++) {
              const a = k * 2.5 + 0.6;
              const [px, py] = [foe.x + Math.cos(a) * foe.radius * 0.95, foe.y + Math.sin(a) * foe.radius * 0.8];
              const color = PALETTE[(["yellow", "red", "blue", "green"] as const)[k % 4]!];
              soon(0.04 + k * 0.11, () => {
                fx.push({ kind: "flash", x: px, y: py, t: 0, life: 0.16, color, radius: 46 });
                fx.push({ kind: "ring", x: px, y: py, t: 0, life: 0.3, color, radius: 66 });
                for (let q = 0; q < 4; q++) fx.push({ kind: "shard", x: px, y: py, t: 0, life: 0.45, color, radius: 11, ang: a + q, vx: Math.cos(a + q * 0.7 - 1) * 230, vy: Math.sin(a + q * 0.7 - 1) * 230 - 60 });
                shake = Math.min(12, shake + 4);
                sfx.pop(3 + k, 0, sideOf(px));
              });
            }
          }
          const at = body ? { x: body.x, y: body.y } : c && c.type === "chest-drop" ? { x: c.x, y: c.y } : null;
          soon(boomIn, () => {
            if (at) {
              fx.push({ kind: "ring", x: at.x, y: at.y, t: 0, life: 0.9, color: "#ffcf5a", radius: 260 });
              fx.push({ kind: "ring", x: at.x, y: at.y, t: 0, life: 0.6, color: "#fff6b0", radius: 150 });
              // 절정: 번쩍 → 겹겹이 늦게 터지는 고리 → 사방으로 쏟아지는 별
              fx.push({ kind: "flash", x: at.x, y: at.y, t: 0, life: 0.45, color: "#fff6b0", radius: 300 });
              fx.push({ kind: "rays", x: at.x, y: at.y, t: 0, life: 1.1, color: "#ffd84a", radius: 330 });
              // 몸이 깨지는 껍질 조각: 네 방울 색이 쏟아진다
              for (let k = 0; k < 20; k++) {
                const a = (k / 20) * Math.PI * 2 + Math.random() * 0.3;
                const sp = 220 + Math.random() * 260;
                fx.push({ kind: "shard", x: at.x + Math.cos(a) * 36, y: at.y + Math.sin(a) * 36, t: -Math.random() * 0.06, life: 1.1 + Math.random() * 0.4, color: PALETTE[(["red", "blue", "yellow", "green"] as const)[k % 4]!], radius: 16 + Math.random() * 18, ang: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 170 });
              }
              for (let k = 1; k <= 4; k++) fx.push({ kind: "ring", x: at.x, y: at.y, t: -0.18 * k, life: 0.8, color: k % 2 ? "#ff7ac3" : "#7fe7ff", radius: 200 + k * 110 });
              for (let k = 0; k < 36; k++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 140 + Math.random() * 420;
                fx.push({ kind: "star", x: at.x, y: at.y, t: -Math.random() * 0.5, life: 0.9 + Math.random() * 0.5, color: k % 3 === 0 ? "#fff8e7" : "#ffe14d", radius: 8 + Math.random() * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80 });
              }
            }
            lightEdge(["#ffc62e", "#ff4fb0"], 0.95);
            shake = Math.min(22, shake + 14);
            sfx.clear();
          });
          hitStop = Math.max(hitStop, 0.25);
          // 히트스톱 뒤 잠깐 느리게 (자동 점검에서는 건너뛴다)
          if (!botOnly()) slowMo = 0.9;
          choiceHold = 1.4 + boomIn;
        } else {
          // 엘리트 처치: 상자가 떨어진 자리에 번쩍·고리·별 (전에는 일반 팝과 구별이 안 됐다)
          const c = game.events.find((x) => x.type === "chest-drop" && x.kind === "elite");
          if (c && c.type === "chest-drop") {
            fx.push({ kind: "flash", x: c.x, y: c.y, t: 0, life: 0.3, color: "#c9b6ff", radius: 150 });
            fx.push({ kind: "ring", x: c.x, y: c.y, t: 0, life: 0.6, color: "#c9b6ff", radius: 170 });
            fx.push({ kind: "ring", x: c.x, y: c.y, t: -0.12, life: 0.6, color: "#fff8e7", radius: 240 });
            for (let k = 0; k < 14; k++) {
              const a = Math.random() * Math.PI * 2;
              const sp = 120 + Math.random() * 260;
              fx.push({ kind: "star", x: c.x, y: c.y, t: 0, life: 0.7 + Math.random() * 0.3, color: k % 2 ? "#ffe14d" : "#fff8e7", radius: 7 + Math.random() * 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60 });
            }
            fx.push({ kind: "text", x: c.x, y: c.y - 80, t: 0, life: 1.2, color: "#ffe14d", text: "엘리트 처치!", size: 1.3 });
          }
          shake = Math.min(18, shake + 8);
          hitStop = Math.max(hitStop, 0.12);
        }
        break;
      case "wrapup-start": {
        const wrap: NonNullable<typeof banner> = bossDown
          ? { text: `${bossDown} 쓰러뜨림!`, sub: `마무리 ${RULES.stage.wrapUpSeconds}초 · 경험치 +${Math.round(RULES.stage.wrapUpXpBonus * 100)}%`, t: 3 }
          : { text: "마무리", sub: `${RULES.stage.wrapUpSeconds}초 동안 경험치 +${Math.round(RULES.stage.wrapUpXpBonus * 100)}%`, t: 2.5 };
        bossDown = "";
        soon(boomIn, () => (banner = wrap));
        boomIn = 0;
        break;
      }
      case "bomb-pickup":
        sfx.bomb();
        break;
      case "milk-pickup":
        sfx.heal();
        break;
      case "shield-up":
        sfx.warn();
        banner = { text: "무지개 보호막", sub: `벽에 튕긴 공으로 쿠션 ${e.need}개를 채워 깨라`, t: 2.5, mood: "boss" };
        break;
      case "evolve":
        sfx.evolve();
        fx.push({ kind: "flash", x: game.player.x, y: game.player.y, t: 0, life: 0.5, color: "#ffe14d", radius: 220 });
        for (let k = 0; k < 3; k++) fx.push({ kind: "ring", x: game.player.x, y: game.player.y, t: -0.14 * k, life: 0.7, color: k === 1 ? "#ff7ac3" : "#ffe14d", radius: 120 + k * 80 });
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          fx.push({ kind: "star", x: game.player.x, y: game.player.y, t: 0, life: 0.9, color: k % 2 ? "#ffe14d" : "#fff8e7", radius: 9, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240 });
        }
        banner = { text: "EVOLVE!", sub: `${weaponName(e.weapon)} 진화`, t: 2.5, mood: "evolve" };
        break;
      case "level-up":
        levelUpFx(game, e.level);
        break;
      case "player-dead": {
        sfx.death();
        // 쓰러짐: 방울이 터지듯 번쩍·고리·빈 방울이 퍼지고, 잠깐 느려진 뒤에 결과 창
        const p = game.player;
        fx.push({ kind: "flash", x: p.x, y: p.y, t: 0, life: 0.35, color: "#ffffff", radius: 120 });
        for (let k = 0; k < 3; k++) fx.push({ kind: "ring", x: p.x, y: p.y, t: -0.15 * k, life: 0.8, color: k === 1 ? "#ff7ac3" : "#fff8e7", radius: 160 + k * 90 });
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 80 + Math.random() * 200;
          fx.push({ kind: "bubble", x: p.x, y: p.y, t: 0, life: 0.9 + Math.random() * 0.4, color: "#fff8e7", radius: 8 + Math.random() * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60 });
        }
        shake = Math.min(22, shake + 12);
        hitStop = Math.max(hitStop, 0.18);
        deathHold = botOnly() ? 0.3 : 0.75;
        downAge = 0;
        culprit = findCulprit(game);
        hideEnemy(culprit);
        // 쓰러지는 순간에는 떠 있던 배너를 지운다 (연출 위에 엘리트 배너가 겹쳤다)
        banner = null;
        slowMo = deathHold;
        break;
      }
      case "player-revive":
        sfx.revive();
        banner = { text: "ONE MORE!", sub: "두 번째 기회", t: 2 };
        break;
    }
  }
  // 업적: 연쇄·레벨·보스·진화·클리어가 있었을 때만 확인한다
  if (game.events.some((e) => e.type === "level-up" || e.type === "special-killed" || e.type === "evolve" || e.type === "stage-clear" || (e.type === "pop" && e.chainDepth + 1 >= THRESHOLD.chainEasy))) checkAchievements();
}

/* ───────────────────────── HUD ───────────────────────── */

interface BarRefs {
  root: HTMLElement;
  fill: HTMLElement;
  label: HTMLElement;
}
function bar(label: string, frac: number, color: string, text: string): BarRefs {
  const b = el("div", "bar");
  const fill = el("div", "fill");
  fill.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  fill.style.background = color;
  const lab = el("span", "label", `${label} ${text}`);
  b.append(fill, lab);
  return { root: b, fill, label: lab };
}

/** 바뀔 때만 DOM을 건드린다 (같은 값을 다시 넣어도 스타일 계산이 다시 돈다) */
function setText(e: HTMLElement, t: string): void {
  // 영어 화면은 글이 옮겨져 있으니 원문(koText)과 견준다. textContent와 견주면 매 프레임 다시 썼다
  if (koText(e) !== t) e.textContent = t;
}
function setBar(b: BarRefs, frac: number, text: string, color?: string): void {
  const w = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  if (b.fill.style.width !== w) b.fill.style.width = w;
  // style.background는 rgb()로 바뀌어 읽히므로 넣은 값을 따로 기억해 비교한다
  if (color && b.fill.dataset.c !== color) {
    b.fill.dataset.c = color;
    b.fill.style.background = color;
  }
  setText(b.label, text);
}

/**
 * HUD는 구조(무기 목록, 보스 막대, 색 공 칸)가 바뀔 때만 새로 만들고, 그 밖에는 글자·막대 길이만 바꾼다.
 * 예전에는 10Hz마다 통째로 다시 만들어 폰에서 스타일·배치 계산이 프레임을 가끔 늦췄다 (docs/2026-11-24-성능.md). 보이는 것은 같다.
 */
/** 대장 한 마리의 체력 줄 */
interface BossBar {
  id: number;
  bar: BarRefs;
  /** 방금 깎인 만큼 하얗게 남았다 따라 줄어드는 줄 */
  trail: HTMLElement;
  /** 지나온 눈금 수 (-1: 아직 모른다) */
  passed: number;
}
/** 대장의 몸짓이 바뀌는 체력 선: 반 아래면 빨라지고, 보호막·월식이 있는 대장은 그 선에서도 (src/combat/bosses.ts) */
function bossMarks(b: Enemy): number[] {
  const p = b.boss?.params;
  return [0.5, ...(p?.shieldNeed ? [p.shieldAt1, p.shieldAt2] : []), ...(p?.eclipseTime ? ECLIPSE_AT : [])].filter((m): m is number => m !== undefined);
}
function bossBarOf(b: Enemy): BossBar {
  const refs = bar("BOSS", b.hp / b.maxHp, PALETTE[b.color === "rainbow" ? "yellow" : b.color], "");
  const trail = el("i", "trail");
  refs.root.classList.add("boss");
  refs.root.prepend(trail);
  for (const m of bossMarks(b)) {
    const tick = el("i", "mark");
    tick.style.left = `${m * 100}%`;
    refs.label.before(tick);
  }
  return { id: b.id, bar: refs, trail, passed: -1 };
}

interface HudRefs {
  sig: string;
  hp: BarRefs;
  goal: HTMLElement;
  gold: HTMLElement;
  chests: HTMLElement;
  chestText: HTMLElement;
  bosses: BossBar[];
  lv: BarRefs;
  whistle: HTMLElement;
  cur: HTMLElement | null;
  next: HTMLElement | null;
  uproar: HTMLElement | null;
}
let hudRefs: HudRefs | null = null;
/** 이미 줄이 차오르는 모습을 보인 대장 (무기가 늘어 줄을 다시 만들 때 또 차오르지 않게) */
let bossSeen: { game: Game; ids: Set<number> } | null = null;
/**
 * 대장이 쓰러지면 줄도 함께: 몸이 부푸는 동안(BOSS_BOOM) 남은 체력이 빠지며 떨다가, 터지는 순간 둘로 갈라져 떨어진다.
 * old는 방금까지의 줄 (.one). 새로 만든 HUD 위에 그림으로만 얹는다.
 */
function breakBossBar(old: HTMLElement, at: DOMRect): void {
  const ui = Number(document.documentElement.style.getPropertyValue("--ui")) || 1;
  const ghost = el("div", "boss-ghost");
  // 대장이 하나 남았으면 그 줄을 가리지 않게 바로 아래에서 부서진다
  const under = hud.querySelector(".boss-top") ? at.height / ui + 10 : 0;
  ghost.style.cssText = `left:${at.left / ui}px;top:${at.top / ui + under}px;width:${at.width / ui}px;height:${at.height / ui}px;--boom:${BOSS_BOOM}s`;
  for (const side of ["left", "right"]) {
    const half = old.cloneNode(true) as HTMLElement;
    half.classList.add("half", side);
    ghost.append(half);
  }
  ghost.setAttribute("aria-hidden", "true");
  hud.append(ghost);
  hud.classList.add("breaking");
  setTimeout(() => {
    ghost.remove();
    if (!hud.querySelector(".boss-ghost")) hud.classList.remove("breaking");
  }, (BOSS_BOOM + 0.6) * 1000);
}
/** 위쪽 HUD의 아래 끝 (CSS 픽셀). 판 위의 글이 이 아래에서 뜬다 */
let hudTop = 0;
/** 아래쪽 HUD의 위 끝 (CSS 픽셀). 판 위의 글이 이 아래로 내려가지 않는다 */
let hudFloor = 1e9;
let hudTick = 0;
/** 지금 옅게 한 조각과, 벗어난 뒤 더 머물 차례 수 (HUD를 새로 지어도 이어진다) */
const hudFaded = new Map<string, number>();
/** 벗어나도 이만큼(0.4초)은 옅은 채로: 대장이 끝에서 들락거려도 깜빡이지 않는다 */
const FADE_STAY = 4;
/** 옅게 할 수 있는 조각들과 그 이름 (위쪽 칸들과 아래 줄) */
function hudParts(): [string, Element][] {
  return [...(hud.querySelector(".top")?.children ?? []), ...hud.querySelectorAll(":scope > .bottom")].map((e, k) => [e.classList.contains("bottom") ? "bottom" : `top${k}`, e]);
}
/**
 * 대장·엘리트·주인공이 HUD 밑으로 들어가면 그 조각만 옅게 한다 (대장의 몸이 무기 줄에 반쯤 가렸다). 카메라와 판정은 그대로.
 * 일반 방울은 세지 않고, 벗어날 때는 조금 더 멀어져 잠깐 지나야 돌아온다: 모두 깜빡이지 않게.
 */
function fadeHudOver(game: Game): void {
  const v = computeView(game, canvas.width, canvas.height);
  // 아주 넓은 화면(32:9)은 캔버스가 창 왼쪽 끝에서 떨어져 있다: 창이 아니라 캔버스의 자리에서 잰다
  const box = canvas.getBoundingClientRect();
  const px = box.width / canvas.width;
  // 그림은 판정 원보다 조금 크다 (대장의 왕관·머리, 주인공의 모자)
  const big = game.enemies.filter((e) => e.rank !== "normal" && !e.dead).map((e) => [e.x, e.y, e.radius * 1.1]);
  if (game.player.hp > 0) big.push([game.player.x, game.player.y, game.player.radius * 1.5]);
  const at = big.map(([x, y, r]) => [box.left + (v.ox + (x! - v.camX) * v.scale) * px, box.top + (v.oy + (y! - v.camY) * v.scale) * px, r! * v.scale * px] as const);
  hud.classList.toggle("still", stillMenu());
  for (const [key, e] of hudParts()) {
    const b = e.getBoundingClientRect();
    const was = hudFaded.has(key);
    const room = was ? 10 : -4;
    const hit = b.width > 0 && at.some(([x, y, r]) => Math.hypot(x - Math.max(b.left, Math.min(b.right, x)), y - Math.max(b.top, Math.min(b.bottom, y))) < r + room);
    const stay = hit ? FADE_STAY : (hudFaded.get(key) ?? 0) - 1;
    const on = stay > 0;
    if (on) hudFaded.set(key, stay);
    else hudFaded.delete(key);
    e.classList.toggle("under", on);
  }
}
function renderHud(game: Game): void {
  hudTick++;
  if (hudTick % 6 !== 0) return; // 10Hz면 충분하다
  const p = game.player;
  const st = game.stage!;
  const lvFrom = xpTotalFor(p.level);
  const lvTo = xpTotalFor(p.level + 1);
  let goal: string;
  // 끝없는 밤 깊은 곳(20·30·40…)에서는 대장 둘이 함께 나온다: 줄도 둘
  const bosses = game.enemies.filter((e) => e.rank === "boss" && !e.dead);
  const boss = bosses[0];
  const twins = bosses.length > 1;
  // 쓰러진 뒤에는 위쪽 안내를 지운다 (쓰러지는 연출 위에 "BOSS 등장까지"가 남았다)
  if (game.player.hp <= 0) goal = "";
  else if (game.phase === "wrapup") goal = `마무리 ${Math.max(0, Math.ceil(game.wrapUpAt + RULES.stage.wrapUpSeconds - game.time))}초`;
  else if (st.clear === "boss") {
    goal = boss
      ? twins ? "BOSS ×2" : `BOSS ${hpNumbers(boss.hp, boss.maxHp)}`
      : game.stats.bossKilled > 0
        ? "BOSS CLEAR!"
        : `BOSS 등장까지 ${Math.max(0, Math.ceil((st.boss?.at ?? 0) - game.time))}초`;
  } else if (st.clear === "elites") goal = `ELITE ${game.stats.elitesKilled}/${st.elites?.length ?? 0}`;
  else goal = `${Math.floor(Math.max(0, st.duration - game.time) / 60)}:${String(Math.floor(Math.max(0, st.duration - game.time) % 60)).padStart(2, "0")}`;
  // 갈래 이름은 일시정지 화면에서 본다: 이름·갈래·단계가 같은 크기로 늘어서 정작 단계가 안 읽혔다. 폰에서는 "Lv"도 뺀다
  const narrow = innerWidth <= 520;
  const weaponTexts = game.weapons.map((w) => (narrow ? `${weaponName(w.def.id)} ${w.level.lv === "evo" ? "★" : w.level.lv}` : `${weaponName(w.def.id)} ${w.level.lv === "evo" ? "★" : `Lv${w.level.lv}`}`));
  // 소동: 예고·진행·막 끝남에 따라 시계 아래의 쪽지가 바뀐다
  const uproar = p.hp > 0 ? commotionStage(game) : null;
  const reward = !uproar && p.hp > 0 && uproarGold && uproarGold.until > game.time && uproarGold.until - game.time < 3 ? uproarGold.gold : 0;
  const uproarKey = uproar ? `${uproar.c.id}${uproar.c.state}` : reward ? "gold" : "";
  // 배율이 바뀌면 한 줄에 드는 길이도 다시 잰다
  const sig = `${document.documentElement.style.getPropertyValue("--ui")}|${bosses.map((b) => b.id).join("+")}|${game.ball ? "ball" : ""}|${run?.stageIndex ?? 0}|${forkNow() ?? ""}|${uproarKey}|${weaponTexts.join(",")}`;
  const hpText = hpNumbers(p.hp, p.maxHp);
  const lvFrac = (game.stats.xp - lvFrom) / Math.max(1, lvTo - lvFrom);
  const whistleText = p.whistleCd > 0 ? `입바람 ${Math.ceil(p.whistleCd)}초` : "입바람 준비";
  const goldText = `골드 ${Math.floor(p.gold)}`;
  if (!hudRefs || hudRefs.sig !== sig || !hud.firstChild) {
    // 방금 쓰러진 대장의 줄 (위쪽에 있을 때만. 효과 줄이기·움직임 줄이기면 바로 없앤다)
    const fallen = game.stats.bossKilled > 0 && !hud.hidden && !stillMenu() && bossSeen?.game === game
      ? (hudRefs?.bosses ?? []).filter((b) => !bosses.some((x) => x.id === b.id)).flatMap((b) => {
        const one = b.bar.root.closest<HTMLElement>(".boss-top .one");
        return one ? [{ one, at: one.getBoundingClientRect() }] : [];
      })
      : [];
    // 스테이지 첫 프레임에는 아직 숨어 있어 폭이 0으로 재어졌다: 자리가 남는데도 무기 이름을 뺐다
    hud.hidden = false;
    const top = el("div", "top");
    const hp = bar("HP", p.hp / p.maxHp, "#ff5470", hpText);
    const goalEl = el("div", "goal", goal);
    const goldEl = el("span", "", goldText);
    const chestsEl = el("span", "chests-hud", "");
    const box = el("i", "box");
    box.style.backgroundImage = `url("${ART.chest?.src ?? ""}")`;
    const chestText = el("span");
    chestsEl.append(box, chestText);
    const right = el("div", "gold");
    right.append(chestsEl, goldEl);
    // 지금 몇 스테이지인지 (하드 모드면 HARD도) 목표 위에 작게 보여 준다
    const mid = el("div", "mid");
    const tag = el("div", run?.hard ? "stage-tag hard" : "stage-tag", `${run?.daily ? `${challengeName(run.daily)} · ` : ""}${run?.hard ? "HARD · " : ""}${run?.endless ? "끝없는 밤 · " : ""}STAGE ${(run?.stageIndex ?? 0) + 1}`);
    if (stageNews) tag.append(el("span", "news", ` · ${stageNews.name}`));
    if (stageDare) tag.append(el("span", "dare", ` · ${DARES[stageDare].name}`));
    const way = forkNow();
    if (way) {
      const chip = el("span", `way ${way}`, FORK_NAME[way]);
      chip.title = FORK_NAME[way];
      const ic = icon(`fork_${way}`);
      if (ic) chip.prepend(ic);
      tag.append(chip);
    }
    missionEl = el("span", "news", missionText());
    tag.append(missionEl);
    // PC: 대장 체력 줄을 숫자와 한 덩이로 위에. 아래에서 경험치 줄과 나란히 길게 놓여 헷갈렸다 (파란 대장은 색까지 닮았다)
    const bossBars = bosses.map(bossBarOf);
    const bossOnTop = boss !== undefined && innerWidth >= 900 && innerHeight >= 480;
    if (bossOnTop) {
      const box = el("div", twins ? "boss-top twins" : "boss-top");
      if (bossSeen?.game !== game) bossSeen = { game, ids: new Set() };
      for (const b of bossBars) {
        const one = el("div", bossSeen.ids.has(b.id) ? "one" : "one enter");
        bossSeen.ids.add(b.id);
        one.append(b.bar.root, uiIcon("skull"));
        box.append(one);
      }
      box.append(goalEl);
      mid.append(tag, box);
    } else mid.append(tag, goalEl);
    let uproarEl: HTMLElement | null = null;
    if (uproar) {
      uproarEl = el("div", uproar.c.state === "warn" ? "uproar soon" : "uproar");
      uproarEl.style.setProperty("--c", commotionTint(uproar.c));
      uproarEl.append(uiIcon(COMMOTION_ICON[uproar.c.id]), el("span", "", COMMOTION_TEXT[uproar.c.id][0]), el("i", "left"));
    } else if (reward) {
      uproarEl = el("div", "uproar won");
      uproarEl.append(uiIcon("coin"), el("span", "", `소동 끝! 골드 +${reward}`));
    }
    if (uproarEl) mid.append(uproarEl);
    top.append(hp.root, mid, right);
    const bottom = el("div", "bottom");
    if (!bossOnTop) bottom.append(...bossBars.map((b) => b.bar.root));
    const lv = bar(`Lv${p.level}`, lvFrac, "#7ee8ff", "");
    lv.root.classList.add("xp");
    bottom.append(lv.root);
    const ws = el("div", "weapons");
    // 이름과 단계(Lv·★)를 따로 담아 단계만 눈에 띄는 색으로 보인다
    const setChip = (chip: Element, text: string): void => {
      const m = /^(.*?)\s?(Lv\d+|★|진화|evolution|Evolved)$/.exec(currentLang() === "en" ? translate(text) : text);
      chip.querySelector(".wname")!.textContent = m ? m[1]! : text;
      // "Lv"는 작게, 숫자는 크게
      const lv = m ? m[2]! : "";
      chip.querySelector("b")!.replaceChildren(...(lv.startsWith("Lv") ? [el("small", "", "Lv"), lv.slice(2)] : [lv]));
    };
    game.weapons.forEach((w, k) => {
      const chip = el("span", "w");
      chip.append(el("span", "wname"), el("b"));
      setChip(chip, weaponTexts[k]!);
      const ic = icon(w.def.id, w.level.lv === "evo");
      if (ic) chip.prepend(ic);
      ws.append(chip);
    });
    const whistle = el("span", "w whistle-cd", whistleText);
    ws.append(whistle);
    // 영어는 글이 나중에 옮겨지므로(web/i18n.ts) 폭을 재기 전에 먼저 옮겨 둔다
    const say = (s: string): string => (currentLang() === "en" ? translate(s) : s);
    whistle.textContent = say(whistleText);
    let cur: HTMLElement | null = null;
    let next: HTMLElement | null = null;
    if (game.ball) {
      const ball = el("span", "w balls");
      cur = el("span", "dot", "");
      next = el("span", "dot", "");
      ball.append(el("span", "", say("공")), cur, el("span", "", say("다음")), next);
      ws.append(ball);
    }
    bottom.append(ws);
    hud.replaceChildren(top, bottom);
    // 옅던 조각은 새로 지어도 처음부터 옅게: 배치를 재기 전에 입혀야 또렷해졌다 다시 옅어지지 않는다
    for (const [key, e] of hudParts()) e.classList.toggle("under", hudFaded.has(key));
    hud.classList.toggle("breaking", fallen.length > 0);
    for (const f of fallen) breakBossBar(f.one, f.at);
    // 아래 줄이 두 줄이 되면 판을 더 가린다: 한 줄에 안 들면 이름을 작게, 그래도 안 들면 뺀다 (자세한 것은 일시정지 화면에 있다)
    if (!narrow) {
      const chips = [...ws.children].slice(0, game.weapons.length) as HTMLElement[];
      const write = (f: (w: Game["weapons"][number], k: number) => string): void => chips.forEach((c, k) => setChip(c, f(game.weapons[k]!, k)));
      // 입바람 글이 "준비"에서 "12초"로 바뀌며 조금 늘어도 꺾이지 않게 여유를 둔다
      const fits = (): boolean => {
        const last = ws.lastElementChild!.getBoundingClientRect();
        return last.top < ws.firstElementChild!.getBoundingClientRect().bottom && last.right + ws.clientWidth * 0.015 <= ws.getBoundingClientRect().right;
      };
      write((_, k) => weaponTexts[k]!);
      if (!fits()) ws.classList.add("tight");
      if (!fits()) write((w) => (w.level.lv === "evo" ? "★" : `Lv${w.level.lv}`));
    }
    hudRefs = { sig, hp, goal: goalEl, gold: goldEl, chests: chestsEl, chestText, bosses: bossBars, lv, whistle, cur, next, uproar: uproarEl };
    hudTop = Math.max(top.getBoundingClientRect().bottom, uproarEl?.getBoundingClientRect().bottom ?? 0);
    // 터치 버튼(입바람·바꾸기)은 아래 HUD 위에 놓는다 (보스 막대·무기 두 줄이면 입바람 버튼이 보스 막대를 가리던 것)
    hudFloor = bottom.getBoundingClientRect().top;
    document.documentElement.style.setProperty("--hud-bottom", `${Math.ceil(innerHeight - hudFloor)}px`);
  }
  const r = hudRefs;
  if (uproar && r.uproar) r.uproar.style.setProperty("--p", `${((uproar.c.state === "warn" ? uproar.warn : uproar.left) * 100).toFixed(1)}%`);
  setBar(r.hp, p.hp / p.maxHp, `HP ${hpText}`);
  // 위쪽 대장 줄에는 이름이 따로 있으니 숫자만 (좁으면 남은 체력만)
  if (boss && !twins && r.goal.parentElement?.classList.contains("boss-top"))
    goal = document.documentElement.classList.contains("narrow") ? String(Math.ceil(boss.hp)) : hpNumbers(boss.hp, boss.maxHp);
  setText(r.goal, goal);
  setText(r.gold, goldText);
  const heldBoss = game.held.filter((k) => k === "boss").length;
  const heldElite = game.held.length - heldBoss;
  // 좁은 화면과 글자를 크게 키운 창에서는 "보스"를 빼 대장 줄·체력 줄과 겹치지 않게
  const tightTop = innerWidth <= 560 || document.documentElement.classList.contains("narrow");
  r.chests.hidden = game.held.length === 0;
  setText(r.chestText, `${heldElite > 0 ? `×${heldElite}` : ""}${heldBoss > 0 ? (tightTop ? ` ★×${heldBoss}` : ` ★보스×${heldBoss}`) : ""}`);
  r.chests.classList.toggle("has-boss", heldBoss > 0);
  bosses.forEach((b, k) => {
    const one = r.bosses[k];
    if (!one) return;
    const frac = b.hp / b.maxHp;
    setBar(one.bar, frac, twins ? `BOSS ${Math.ceil(b.hp)}` : one.bar.root.closest(".boss-top") ? (game.enemyDefs[b.kind]?.name ?? "BOSS") : "BOSS ", PALETTE[b.color === "rainbow" ? "yellow" : b.color]);
    if (one.trail.style.width !== one.bar.fill.style.width) one.trail.style.width = one.bar.fill.style.width;
    // 보호막·월식: 때려도 안 깎이는 동안 줄이 은빛으로 잠긴다
    one.bar.root.classList.toggle("guard", (b.boss?.shield ?? 0) > 0 || (b.boss?.eclipse ?? 0) > 0);
    const passed = bossMarks(b).filter((m) => frac <= m + 1e-6).length;
    if (one.passed >= 0 && passed > one.passed) {
      one.bar.root.classList.remove("crack");
      void one.bar.root.offsetWidth;
      one.bar.root.classList.add("crack");
    }
    one.passed = passed;
  });
  fadeHudOver(game);
  setBar(r.lv, lvFrac, `Lv${p.level} `);
  setText(r.whistle, whistleText);
  // 입바람: 차오르는 만큼 밝은 바탕이 밀려오고, 다 차면 칩이 통째로 밝아진다 (글만 바뀌어 곁눈으로는 몰랐다)
  r.whistle.classList.toggle("ready", p.whistleCd <= 0);
  const blown = `${Math.round((1 - p.whistleCd / (RULES.whistle.cooldown * (1 - p.stats.cooldown))) * 50) * 2}%`;
  if (r.whistle.style.getPropertyValue("--p") !== blown) r.whistle.style.setProperty("--p", blown);
  if (game.ball && r.cur && r.next) {
    // 색만으로 알리지 않게 점 안에 모양 표식 (● ■ ▲ ◆, web/index.html)
    if (r.cur.dataset.c !== game.ball.current) r.cur.dataset.c = game.ball.current;
    if (r.next.dataset.c !== game.ball.next) r.next.dataset.c = game.ball.next;
    const c = PALETTE[game.ball.current as keyof typeof PALETTE];
    const n = PALETTE[game.ball.next as keyof typeof PALETTE];
    if (r.cur.style.getPropertyValue("--c") !== c) r.cur.style.setProperty("--c", c);
    if (r.next.style.getPropertyValue("--c") !== n) r.next.style.setProperty("--c", n);
  }
}

/* ───────────────────────── 루프 ───────────────────────── */

/**
 * 그리기 해상도 (캔버스 픽셀 / CSS 픽셀). 처음에는 기기 배율(최대 2)이고, 느린 기기에서만 낮춘다 (web/quality.ts).
 * 성능 점검(tools/perf.ts, CPU 감속)에서 병목은 시뮬·그리기 코드가 아니라 칠하는 픽셀 수였다.
 * 빠른 기기에서는 해상도가 그대로라 화면이 전과 같다. 시뮬(결정론)에는 영향이 없다.
 */
const deviceScale = (): number => Math.min(2, window.devicePixelRatio || 1);
/** 창을 배율이 다른 모니터로 옮기면 바뀐다 */
let maxRenderScale = deviceScale();
const FX_KEY = "pop-club-survivors-effects";
let fxMode: FxMode = (() => {
  try {
    const v = localStorage.getItem(FX_KEY) as FxMode | null;
    return v && FX_MODES.includes(v) ? v : "auto";
  } catch {
    return "auto";
  }
})();
const quality = newQuality(maxRenderScale);
/** 창에 초점이 있는가, 마지막으로 돌아온 시각 (화질 판정에서 뺄 프레임) */
let appFocused = true;
let returnedAt = -Infinity;
/** 처음 단계부터 다시 잰다 (새 판, 설정 바꿈) */
function resetQuality(): void {
  Object.assign(quality, newQuality(maxRenderScale));
  applyEffects();
  resize();
}
function applyEffects(): void {
  setLowEffects(lowEffects(quality, fxMode));
  // 메뉴의 움직임(해금·진화 연출)도 효과 줄이기를 따른다
  document.body.classList.toggle("low-fx", lowEffects(quality, fxMode));
}
function setFxMode(mode: FxMode): void {
  fxMode = mode;
  try {
    localStorage.setItem(FX_KEY, mode);
  } catch {
    // 기억하지 못해도 지금은 적용된다
  }
  // 설정을 바꾸면 처음부터 다시 맞춘다
  resetQuality();
}

/** 화면 갱신 간격 (30·50Hz 화면을 느린 기기로 보지 않게) */
const refresh = newRefresh();
function adaptResolution(gap: number): void {
  if (adapt(quality, gap, fxMode, maxRenderScale, refreshMs(refresh))) {
    resize();
    applyEffects();
  }
}

function resize(): void {
  const dpr = quality.scale;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
}
// 모니터 배율이 바뀌었으면 화질을 처음부터 다시 맞춘다 (낮은 배율 그대로면 흐리고, 높은 배율 그대로면 헛일을 한다)
function onResize(): void {
  noteResize();
  if (deviceScale() !== maxRenderScale) {
    maxRenderScale = deviceScale();
    resetQuality();
  } else resize();
}
addEventListener("resize", onResize);
/** 창 크기는 그대로인 채 배율만 바뀌면 resize가 오지 않을 수 있다 */
function watchScale(): void {
  globalThis.matchMedia?.(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener("change", () => {
    onResize();
    watchScale();
  }, { once: true });
}
watchScale();
// 창 크기 이벤트 없이 캔버스 폭이 바뀔 때도 있다 (메뉴의 세로 스크롤 막대가 생기고 없어질 때)
new ResizeObserver(() => resize()).observe(canvas);
// 창 크기가 바뀌면 아래 HUD 높이(--hud-bottom)를 다시 잰다
addEventListener("resize", () => (hudRefs = null));
// 글꼴이 늦게 읽히면 글 폭이 바뀐다: 한 줄에 드는지 다시 잰다
document.fonts?.addEventListener("loadingdone", () => (hudRefs = null));
// 게임패드가 빠지면(배터리·케이블) 판을 멈추고 눌린 것으로 남은 던지기를 푼다
addEventListener("gamepaddisconnected", () => {
  if (!readPad()) useInput("key");
  keys.delete("PadThrow");
  if (screen === "play" && !paused && !choiceShown && !auto) renderPause();
});
// 큰 모니터에서 메뉴·HUD가 작아 보이지 않게 화면 높이에 맞춰 키운다 (900px 아래는 그대로)
addEventListener("resize", applyUiScale);
// 창 크기가 바뀌면 결과 화면을 다시 맞춘다
addEventListener("resize", () => screen === "result" && fitResultScreen());
applyUiScale();
applyEffects();
resize();

let last = performance.now();
let acc = 0;
let clock = 0;
const DT = 1 / RULES.tickHz;

/**
 * 프레임 시간 측정 (성능 점검용, window.__pop.perf). sim = 시뮬 틱(step+이벤트), draw = 월드 그리기,
 * hud = HUD DOM, gap = 앞 프레임과의 간격(브라우저 그리기 포함). __pop.perfReset()으로 0부터.
 */
const perf = { frames: 0, steps: 0, sim: 0, draw: 0, hud: 0, total: 0, maxTotal: 0, gaps: [] as number[] };
function perfReset(): void {
  Object.assign(perf, { frames: 0, steps: 0, sim: 0, draw: 0, hud: 0, total: 0, maxTotal: 0, gaps: [] });
}

function frame(now: number): void {
  // 다음 프레임을 먼저 건다: 이번 프레임에서 오류가 나도 게임이 영영 멈추지 않게 (오류는 기록에 남는다)
  requestAnimationFrame(frame);
  if (minimized) {
    // 보이지 않는 창에 그리지 않는다 (게임은 포커스를 잃으며 이미 일시정지). 돌아오면 시간은 건너뛰지 않는다
    last = now;
    return;
  }
  if (appFocused && document.hasFocus()) observeGap(refresh, now - last);
  padMenu(now);
  titleNewDay();
  // 멈춘 동안(일시정지·레벨업 카드)은 같은 곡이 먹먹하게 물러난다: 돌아오면 그 자리에서 이어진다
  // 쓰러진 순간에는 멎고, 결과 창에서는 징글이 끝난 뒤 그 결과에 맞는 곡이 든다
  setMusicMood(screen === "play" ? (g?.player.dead ? "off" : paused ? "hush" : "play") : screen === "shop" ? "shop" : screen === "result" ? (lastOutcome.won ? "won" : "lost") : "menu");
  if (run && screen === "play") {
    setMusicStage(run.stageIndex + 1, run.seed);
    if (g) setMusicScene(musicScene(g));
  } else setMusicScene({}); // 판을 벗어나면 판의 형편을 지운다: 낮은 체력으로 쓰러지면 결과·제목의 곡에 심장 소리가 남았다
  const t0 = performance.now();
  if (g && screen === "play" && !paused) {
    perf.gaps.push(now - last);
    if (measurable({ gap: now - last, playing: overlay.hidden, focused: appFocused && document.hasFocus(), sinceReturn: now - returnedAt })) adaptResolution(now - last);
  }
  // 멈춘 동안(일시정지·고르기 창·상점)에는 쥔 톡을 버린다: 돌아온 뒤 누른 적 없는 때에 공이 나갔다
  if (!g || screen !== "play" || paused || (g.choices.length > 0 && !g.choiceWait)) {
    mouseTap = false;
    tapThrow = null;
    tapHeld = 0;
  }
  const dt = frameDt(now, last);
  last = now;
  let tSim = 0;
  let tDraw = 0;
  let tHud = 0;
  clock += dt;
  if (g && screen === "play") {
    if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
    else if (!paused && !freeze && (g.choices.length === 0 || (g.choiceWait = waitingForChain(g)))) {
      acc += dt * (auto?.speed ?? 1) * (slowMo > 0 ? 0.3 : 1);
      if (slowMo > 0) slowMo = Math.max(0, slowMo - dt);
      let n = 0;
      const maxSteps = 5 * (auto?.speed ?? 1);
      const s0 = performance.now();
      while (acc >= DT && n < maxSteps) {
        prevEnemies = g.enemies;
        step(g, readInput());
        if (run && !g.player.dead && g.player.hp < g.player.maxHp * LOW_HP) run.lowTime = (run.lowTime ?? 0) + DT;
        handleEvents(g);
        chargeSounds(g);
        drumSounds(g);
        acc -= DT;
        n++;
        if (g.choices.length > 0) {
          g.choiceWait = waitingForChain(g);
          if (!g.choiceWait) break;
        }
        if (g.phase === "cleared" || g.phase === "failed") break;
      }
      tSim = performance.now() - s0;
      perf.steps += n;
      if (g.time - liveAt >= LIVE_EVERY) saveLive();
      // 쓰러지거나 실패한 순간을 적어 둔다: 결과 전에 새로고침해도 되감기지 않고 결과로 간다
      if ((g.player.dead || g.phase === "failed") && liveOn) {
        saveLive();
        liveOn = false;
      }
      // 깬 순간도 한 번 적는다: 보스 격파 연출·레벨업 창 사이에 닫아도 깬 스테이지가 남는다
      if (g.phase === "cleared" && liveOn && clearSaved !== g) {
        clearSaved = g;
        saveLive();
      }
      if (n >= maxSteps) acc = 0;
    }
    // 클리어(보스 처치 포함) 연출이 끝난 뒤에 레벨업 창을 띄운다: 보스 바가 남아 보이는데 창부터 뜨고 고르면 갑자기 클리어되던 문제 (11/25)
    if (g.phase === "cleared" && clearHold > 0 && !paused) clearHold -= dt;
    const holding = g.phase === "cleared" && clearHold > 0;
    // 이겼다! 주인공이 두 번 폴짝 뛴다 (그림만)
    if (g.phase === "cleared" && !stillMenu()) {
      const up = CLEAR_HOLD - 0.1 - clearHold;
      setHeroDrop(up > 0 && up < 0.8 ? Math.abs(Math.sin((up / 0.4) * Math.PI)) * 34 : 0);
    }
    if (choiceHold > 0) choiceHold = Math.max(0, choiceHold - dt);
    if (g.choices.length === 0) levelWait = null;
    else g.choiceWait = waitingForChain(g);
    if (g.choices.length > 0 && !choiceShown && !paused && !holding && choiceHold <= 0 && !g.choiceWait) renderChoice();
    if (g.choices.length === 0 && !paused) {
      if (g.phase === "cleared") {
        if (!holding) endStage();
      }
      else if (g.phase === "failed" || g.player.dead) {
        if (deathHold > 0) deathHold -= dt;
        else finishRun(false);
      }
    }
  }
  if (screen !== "play") {
    // 메뉴가 떠 있는 동안 다음 바닥을 조금씩 칠해 둔다
    const next = screen === "shop" && run ? run.stageIndex + 1 : 0;
    prepareFloor(next + 1, run && screen === "shop" && !isLastStage() ? (stageDef(next).night ?? 0) : 0, canvas.width, canvas.height);
  }
  if (auto) autoTick(dt);
  if (screen === "play" && g && now - questChecked > 1000) {
    questChecked = now;
    checkQuests();
  }
  if (g && screen === "play") stepHeroDrop(g, dt);
  // 그리지 않을 장식은 아예 버린다 (느린 기기에서 세고 옮기는 일도 줄인다). 움직임 줄이기면 날아가는 것만 (조각, 빠른 별·불똥·비눗방울)
  if (lowEffects(quality, fxMode)) fx = fx.filter((f) => !SHOWY.has(f.kind));
  else if (REDUCED_MOTION?.matches) fx = fx.filter((f) => f.kind !== "shard" && !((f.kind === "star" || f.kind === "spark" || f.kind === "bubble") && Math.hypot(f.vx ?? 0, f.vy ?? 0) > 100));
  if (later.length > 0) {
    const due = later.filter((x) => (x.t -= dt) <= 0);
    later = later.filter((x) => x.t > 0);
    for (const x of due) x.run();
  }
  mergeTexts();
  tidyTexts();
  for (const f of fx) {
    f.t += dt;
    if (!f.over) continue;
    // 비구름은 방울을 따라다니고, 방울이 터지면 바로 걷힌다
    if (f.over.dead) f.t = Math.max(f.t, f.life * 0.8);
    else {
      f.x = f.over.x;
      f.y = f.over.y;
    }
  }
  // 상자·갈림길·정비 창이 뜨면 판의 글은 지운다 ("LEVEL 21!"이 창 뒤로 비쳤다)
  if (screen === "shop") fx = fx.filter((f) => f.kind !== "text" && f.kind !== "rays");
  fx = fx.filter((f) => f.t < f.life);
  if (banner) (banner.t -= dt), (banner.age = (banner.age ?? 0) + dt);
  if (g && screen === "play" && !hint && tutorialMayShow(hint) && hintQueue.length > 0) {
    // 몰렸을 때의 안내(입바람)는 차례를 앞질러 나온다
    const hurt = g.player.hp < g.player.maxHp * 0.75 ? hintQueue.findIndex((t) => t.hurt) : -1;
    const k = hurt >= 0 ? hurt : g.time >= hintQueue[0]!.at && g.time - tipEnded >= HINT_GAP ? 0 : -1;
    if (k >= 0) {
      tipNow = hintQueue.splice(k, 1)[0]!;
      const keys = tipNow.keys?.() ?? null;
      hint = { text: tipNow.text(), t: keys && tipNow.at < 10 ? 6 : 5, keys };
    }
  }
  const playShown = screen === "play" && overlay.hidden;
  if (playShown && !hint && toasts.length > 0) hint = { text: toasts.shift()!, t: 4, toast: true };
  if (hint && playShown) {
    hint.t -= dt;
    // 시키는 것을 벌써 해 보았거나 스테이지를 깼으면 오래 두지 않는다
    if (tipNow && !hint.toast && hint.t < 4 && (tipNow.done?.() || g?.phase === "cleared")) hint.t = Math.min(hint.t, 0.3);
    if (hint.t <= 0) {
      hint = tipNow = null;
      tipEnded = g?.time ?? tipEnded;
    }
  }
  const hintEl = $("hint");
  hintEl.hidden = !(hint && playShown); // 카드·일시정지 창 뒤에 비치지 않게
  hintEl.classList.toggle("award", hint?.text.startsWith("업적 달성") === true || hint?.text.startsWith("친구 미션 완료") === true);
  if (hint && hint !== hintShown) {
    hintShown = hint;
    const both = hint.keys;
    const top = row((both?.key ?? []).map(([key, does], k) => row([...byInput(key, both!.pad[k]![0], "kbd"), el("span", "", does)], "hint-key")), "hint-keys");
    hintEl.replaceChildren(...(both ? [top] : []), el("span", "hint-text", hint.text));
    // 새 안내마다 다시 튀어나온다
    hintEl.classList.toggle("odd", !hintEl.classList.contains("odd"));
  }
  if (banner && banner.t <= 0) banner = null;
  hitFlash = Math.max(0, hitFlash - dt);
  shake = Math.max(0, shake - dt * 40);

  if (ending && screen !== "result") ending = null;
  if (ending) {
    ending.t += Math.min(dt, 0.05);
    drawEnding(ctx, ending, clock, stillMenu());
    if (endingOn() && ending.t >= ending.span) closeEnding();
  } else if (g) {
    const v = computeView(g, canvas.width, canvas.height);
    view = v;
    // 보이는 월드 크기를 시뮬에 알려 준다: 적이 화면 밖에서 나타나고, 폭탄은 보이는 범위를 지운다
    g.view = { w: Math.max(RULES.view.w * 0.5, canvas.width / v.scale), h: Math.max(RULES.view.h * 0.5, canvas.height / v.scale) };
    // 화면 흔들림: 팝·피격 때 잠깐 (줄인 움직임 설정이면 끈다)
    const calm = (REDUCED_MOTION?.matches ?? false) || lowEffects(quality, fxMode);
    const sv = calm || !shakeOn || shake <= 0 || dbg.bare ? v : { ...v, ox: v.ox + (Math.random() - 0.5) * shake * v.scale, oy: v.oy + (Math.random() - 0.5) * shake * v.scale };
    if (g.ball && screen === "play") {
      aimTick++;
      if (!aimCache || aimTick % 6 === 0) {
        const ready = new Set<number>();
        for (const c of readyClusters(g, g.ball.current, 2)) for (const id of c.ids) ready.add(id);
        aimCache = { x: 0, y: 0, ready, line: true, cushions: 1 };
      }
      const a = aimPoint();
      if (a && aimCache) {
        aimCache.x = a.x;
        aimCache.y = a.y;
        // 조준 가이드: 스테이지 1은 끝까지, 2~3은 처음 25초만, 그 뒤로는 손에 든 공만 보인다.
        // 큐(당구사)는 늘 보이고 쿠션 3번까지 꺾인 길을 보여 준다
        const si = run?.stageIndex ?? 0;
        const cue = g.player.trait === "three_cushion";
        aimCache.line = cue || si === 0 || (si <= 2 && g.time < AIM_GUIDE_SECONDS);
        aimCache.cushions = cue ? 3 : 1;
      }
    } else aimCache = null;
    const zones = topZones(v.scale);
    setTextZones(zones.all);
    setTextFloor(hudFloor * (canvas.width / innerWidth) - 4 * v.scale);
    const d0 = performance.now();
    setBossIntro(banner?.boss && screen === "play" ? banner.boss : null, banner?.age ?? 9, calm);
    setHeroHit(calm ? 0 : Math.max(0, hitFlash - (HIT_FLASH - HIT_WHITE)) > 0 ? 0.92 : 0);
    drawWorld(ctx, g, sv, dbg.bare === 2 ? [] : fx, clock, aimCache);
    tDraw = performance.now() - d0;
    // 효과를 줄였으면 화면 전체를 덮는 번쩍임은 건너뛴다
    if (hitFlash > 0 && screen === "play") {
      // 맞은 순간: 가장자리만 붉게 (전에는 화면 전체를 덮어 방울과 예고까지 붉어졌다). 줄였으면 옅은 띠로 알린다
      const k = hitFlash / HIT_FLASH;
      if (lowEffects(quality, fxMode)) {
        ctx.strokeStyle = `rgba(255,50,80,${(0.5 * k).toFixed(3)})`;
        ctx.lineWidth = Math.min(canvas.width, canvas.height) * 0.03;
        ctx.strokeRect(0, 0, canvas.width, canvas.height);
      } else {
        const grd = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.5, canvas.width / 2, canvas.height / 2, Math.hypot(canvas.width, canvas.height) / 2);
        grd.addColorStop(0, "rgba(255,40,70,0)");
        grd.addColorStop(1, `rgba(255,40,70,${((calm ? 0.35 : 0.72) * k).toFixed(3)})`);
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    if (g && screen === "play" && !g.player.dead && g.player.hp < g.player.maxHp * 0.3) {
      // 체력 30% 아래: 화면 가장자리가 붉게 맥박친다 (낮을수록 진하게)
      const low = 1 - g.player.hp / (g.player.maxHp * 0.3);
      // 가운데는 맑게, 가장자리만 (처음에는 화면 전체가 어두워져 가장자리의 방울과 예고가 안 보였다)
      const a = (0.16 + 0.2 * low) * (calm ? 0.85 : 0.6 + 0.4 * Math.sin(clock * (5 + 4 * low)));
      if (lowEffects(quality, fxMode)) {
        // 효과를 줄였으면 그러데이션 대신 가장자리 띠만 (체력 경고는 남긴다)
        const t = Math.round(Math.min(canvas.width, canvas.height) * 0.025);
        ctx.fillStyle = `rgba(255,40,80,${(a + 0.2).toFixed(3)})`;
        ctx.fillRect(0, 0, canvas.width, t);
        ctx.fillRect(0, canvas.height - t, canvas.width, t);
        ctx.fillRect(0, t, t, canvas.height - t * 2);
        ctx.fillRect(canvas.width - t, t, t, canvas.height - t * 2);
      } else {
      const grd = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.62, canvas.width / 2, canvas.height / 2, Math.hypot(canvas.width, canvas.height) / 2);
      grd.addColorStop(0, "rgba(255,40,80,0)");
      grd.addColorStop(1, `rgba(255,40,80,${a.toFixed(3)})`);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    if (edgeLight) {
      edgeLight.t += dt;
      if (edgeLight.t >= EDGE_LIFE) edgeLight = null;
      // 체력 경고(붉은 가장자리)와 겹치면 경고가 먼저다
      else if (!calm && screen === "play" && g.player.hp >= g.player.maxHp * 0.3) drawEdgeLight(ctx, edgeLight.colors, edgeLight.power * (1 - edgeLight.t / EDGE_LIFE));
    }
    if (screen === "result" && g.player.dead) {
      // 결과 창 뒤에서도 쓰러진 자리의 어둠이 이어지고, 천천히 옅어진다 (창이 뜨는 순간 판이 갑자기 밝아졌다)
      downAge += dt;
      downFade = calm ? 1 : Math.min(1, downFade + dt / 0.6);
      drawDowned(ctx, g, v, downAge, calm, "", 1 - 0.4 * downFade, () => culprit && drawCulprit(ctx, g!, v, culprit, downAge, false, clock));
    }
    if (screen === "play" && g.player.dead) {
      downAge += dt;
      downFade = 0;
      drawDowned(ctx, g, v, downAge, calm, currentLang() === "en" ? translate("쓰러졌다!") : "쓰러졌다!", 1, () => culprit && drawCulprit(ctx, g!, v, culprit, downAge, calm, clock));
    }
    if (wipe !== null) {
      // 막은 첫 프레임이 늦어도(바닥 칠하기) 건너뛰지 않게 조금씩 걷는다
      if (screen !== "play" || wipe >= WIPE_TIME) wipe = null;
      else {
        drawStageWipe(ctx, v.ox + (g.player.x - v.camX) * v.scale, v.oy + (g.player.y - v.camY) * v.scale, wipe / WIPE_TIME, calm);
        wipe += Math.min(dt, 1 / 30);
      }
    }
    if (screen === "play") drawCommotionEdge(ctx, g, v.scale, lowEffects(quality, fxMode), clock);
    if (banner?.small && screen === "play") drawNote(banner, zones.bannerY, v.scale, calm);
    else if (banner && screen === "play") {
      // 바쁜 화면 위에서도 읽히게: 어두운 띠를 깔고, 부제가 화면보다 넓으면 " · "에서 줄을 나눈다 (휴대폰 세로)
      ctx.textAlign = "center";
      ctx.globalAlpha = Math.min(1, banner.t * 2);
      // 세로 화면(휴대폰)은 플레이어가 화면 가운데라 배너를 더 위로 (첫 공격 예고를 가리지 않게)
      // 끝 카운트다운 숫자(위쪽)가 떠 있으면 그 아래로 내린다 (돌풍 배너가 숫자에 가렸다)
      const cy = zones.bannerY;
      const subFont = `${Math.round(22 * v.scale)}px Jua, sans-serif`;
      ctx.font = subFont;
      // 영어는 통째로 옮긴 뒤에 나눈다 (한국어를 먼저 나누면 " · "이 든 문구가 표와 안 맞았다)
      const sub = currentLang() === "en" ? translate(banner.sub) : banner.sub;
      let lines = sub ? [sub] : [];
      if (sub && ctx.measureText(sub).width > canvas.width * 0.9) {
        // 넘치면 " · "에서 나누되 한 줄에 들어가는 만큼 묶는다 (하나씩 쌓으니 다섯 줄이 주인공을 덮었다)
        lines = [];
        for (const part of sub.split(" · ")) {
          const joined = lines.length > 0 ? `${lines[lines.length - 1]} · ${part}` : part;
          if (lines.length > 0 && ctx.measureText(joined).width <= canvas.width * 0.86) lines[lines.length - 1] = joined;
          else lines.push(part);
        }
      }
      bannerLines = lines.length;
      const lh = 30 * v.scale;
      // 뜨는 순간: 띠가 가운데서 펼쳐지고 글이 크게 떨어져 자리 잡는다 (줄이기 설정이면 바로 제자리)
      const age = calm ? 9 : (banner.age ?? 9);
      const open = Math.min(1, age / 0.14);
      const land = Math.min(1, age / 0.24);
      // 굵은 줄(대장·진화·소동)의 띠는 그만큼 아래를 늘린다 (부제의 아랫부분이 줄에 닿았다). 스테이지 시작 띠도 위아래 여백이 같게
      const full = (66 + (banner.mood || banner.uproar ? 6 : banner.start && lines.length > 0 ? 8 : 0)) * v.scale + lines.length * lh;
      const h = full * (1 - (1 - open) ** 2);
      const top = cy - 50 * v.scale + (full - h) / 2;
      ctx.fillStyle = "rgba(16,12,48,0.72)";
      ctx.fillRect(0, top, canvas.width, h);
      // 띠 위아래 줄: 보통은 분홍, 보스는 붉은 굵은 줄, 진화는 금색
      ctx.fillStyle = banner.boss ? (INTRO_TINT[banner.boss]?.line ?? "#ff4d6d") : banner.mood === "boss" ? "#ff4d6d" : banner.mood === "evolve" ? "#ffe14d" : (banner.uproar?.tint ?? "#ff7ac3");
      const edge = (banner.mood || banner.uproar ? 7 : 3) * v.scale;
      ctx.fillRect(0, top, canvas.width, edge);
      ctx.fillRect(0, top + h - edge, canvas.width, edge);
      ctx.font = `${Math.round(48 * v.scale * (1 + 0.5 * (1 - land) ** 2))}px "Bagel Fat One", Jua, sans-serif`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 8 * v.scale;
      ctx.strokeStyle = "#170f3a";
      ctx.strokeText(banner.text, canvas.width / 2, cy);
      ctx.fillStyle = banner.mood === "boss" ? "#ff8fa3" : "#ffe14d";
      ctx.fillText(banner.text, canvas.width / 2, cy);
      if (banner.pic) {
        // 얼굴은 글 왼쪽에, 띠보다 크게. 왼쪽 밖에서 미끄러져 들어와 멈춘다
        const words = [banner.text, ...lines].map((l, i) => ((ctx.font = i ? subFont : `${Math.round(48 * v.scale)}px "Bagel Fat One", Jua, sans-serif`), ctx.measureText(currentLang() === "en" ? translate(l) : l).width));
        const q = (banner.mood === "boss" ? 196 : 150) * v.scale;
        const rest = Math.max(q * 0.5, canvas.width / 2 - Math.max(...words) / 2 - q * 0.56);
        const s = Math.min(1, age / 0.36) - 1;
        // 넘쳤다 돌아오던 것은 뺀다: 넘친 0.3초 동안 얼굴이 설명 첫 글자를 가렸다
        const slide = Math.min(1, 1 + 2.7 * s ** 3 + 1.7 * s ** 2);
        ctx.drawImage(banner.pic, -q + (rest + q) * slide - q / 2, cy - 17 * v.scale + (lines.length * lh) / 2 - q / 2, q, q);
      }
      const pic = banner.uproar && commotionPic(banner.uproar.id);
      if (pic) {
        // 이름 양옆에 종류의 그림
        const text = currentLang() === "en" ? translate(banner.text) : banner.text;
        const q = 62 * v.scale;
        const dx = Math.min(ctx.measureText(text).width / 2 + 48 * v.scale, canvas.width / 2 - q * 0.55);
        for (const side of [-1, 1]) ctx.drawImage(pic, canvas.width / 2 + side * dx - q / 2, cy - 17 * v.scale - q / 2, q, q);
      }
      ctx.lineJoin = "miter";
      ctx.font = subFont;
      ctx.fillStyle = "#fff8e7";
      lines.forEach((l, i) => ctx.fillText(l, canvas.width / 2, cy + 38 * v.scale + i * lh));
      ctx.globalAlpha = 1;
    }
    drawCountdown(g, v.scale);
    // 연쇄가 끊겼으면 총합을 띄운다
    if (chainRun && g.time - chainRun.t > RULES.chain.window + 0.6) {
      if (chainRun.depth >= CHAIN_SUMMARY_FROM) chainSummary = { text: `연쇄 ×${chainRun.depth} · 방울 ${chainRun.pops}`, t: 1.8, big: chainRun.depth >= 8 };
      if (auto && chainRun.depth >= CHAIN_SUMMARY_FROM) dbg.log.push(`연쇄 총합 s${(run?.stageIndex ?? 0) + 1} ×${chainRun.depth} 방울 ${chainRun.pops}`);
      // 연쇄 도전 집계
      if (mission && !mission.done && !mission.cushion && chainRun.depth >= MISSION.depth) {
        mission.got++;
        if (mission.got >= mission.need) missionWin(g);
        if (missionEl) missionEl.textContent = missionText();
      }
      chainRun = null;
    }
    // 통통의 도전: 쿠션 팝 횟수
    if (mission && mission.cushion && !mission.done && g.stats.cushionPops !== mission.got) {
      mission.got = g.stats.cushionPops;
      if (mission.got >= mission.need) missionWin(g);
      if (missionEl) missionEl.textContent = missionText();
    }
    if (chainSummary) {
      chainSummary.t -= dt;
      // 쓰러지면 바로 지운다 ("쓰러졌다!"와 결과 창 위에 남았다)
      if (chainSummary.t <= 0 || g.player.dead) chainSummary = null;
      else {
        // 화면 위쪽 고정 자리 (시계 아래): 처음에 크게 떴다가 자리 잡고, 끝에 옅어진다
        const age = 1.8 - chainSummary.t;
        const k = 1 + 0.5 * Math.max(0, 1 - age / 0.18);
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.globalAlpha = Math.min(1, chainSummary.t / 0.4);
        ctx.font = `${Math.round((chainSummary.big ? 40 : 30) * v.scale * k)}px Jua, sans-serif`;
        ctx.lineJoin = "round";
        ctx.lineWidth = 8 * v.scale;
        ctx.strokeStyle = "rgba(23,15,58,0.95)";
        const cy = zones.summaryY;
        // 뒤의 방울이 글자 틈(가운뎃점 자리)으로 비쳐 글처럼 읽히지 않게 알약 바탕을 깐다
        const w = ctx.measureText(currentLang() === "en" ? translate(chainSummary.text) : chainSummary.text).width + 44 * v.scale;
        const h = (chainSummary.big ? 52 : 42) * v.scale * k;
        ctx.fillStyle = "rgba(23,15,58,0.86)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - w / 2, cy - h / 2, w, h, h / 2);
        ctx.fill();
        ctx.strokeText(chainSummary.text, canvas.width / 2, cy);
        ctx.fillStyle = chainSummary.big ? "#ff7ac3" : "#ffe14d";
        ctx.fillText(chainSummary.text, canvas.width / 2, cy);
        ctx.restore();
      }
    }
    const h0 = performance.now();
    if (screen === "play") renderHud(g);
    tHud = performance.now() - h0;
  } else {
    // 메뉴 배경: 방울 나라의 밤(달 방울·별·언덕) 위로 천천히 떠오르는 방울 떼
    // 움직임 줄이기면 아주 느리게 (별똥별·반짝임도)
    const slow = clock * (REDUCED_MOTION?.matches ? 0.15 : 1);
    drawMenuBackdrop(ctx, slow, nightMenu);
    drawDecor(ctx, shownDecor(save), slow);
    if (screen === "title" || screen === "select") {
      // 판의 자리는 가끔만 잰다 (프레임마다 재면 배치를 다시 셈한다)
      if (menuTick++ % 20 === 0) {
        // 32:9에서는 캔버스가 창보다 좁아 양옆이 비니, 창이 아니라 캔버스의 왼쪽 끝에서 잰다
        const box = canvas.getBoundingClientRect();
        const k = canvas.width / box.width;
        const panel = overlay.querySelector(".panel")?.getBoundingClientRect();
        menuRoom = Math.max(0, ((panel?.left ?? 0) - box.left) * k);
        titleBox = panel ? [(panel.left - box.left) * k, (panel.top - box.top) * k, (panel.right - box.left) * k, (panel.bottom - box.top) * k] : null;
      }
    }
    const colors = ["red", "blue", "yellow", "green"] as const;
    const ms = Math.max(1, Math.min(canvas.width, canvas.height) / 720);
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 28; i++) {
      const r = (18 + (i % 3) * 7) * ms;
      const span = canvas.height + r * 4;
      const y = canvas.height + r * 2 - ((i * 97 * ms + slow * (22 + (i % 5) * 8) * ms) % span);
      const x = ((i * 173 * ms) % canvas.width) + Math.sin(slow * 0.8 + i) * 14 * ms;
      // 제목 화면은 창틀이 없다: 글과 단추 뒤를 지나는 방울은 스러졌다가 나와서 다시 또렷해진다
      const away = (screen === "title" || screen === "select") && titleBox ? Math.max(titleBox[0] - x, x - titleBox[2], titleBox[1] - y, y - titleBox[3]) / (60 * ms) : 1;
      ctx.globalAlpha = 0.6 * Math.min(1, Math.max(0.05, away));
      if (!drawBubble(ctx, colors[i % 4]!, x, y, r, true)) {
        ctx.fillStyle = PALETTE[colors[i % 4]!];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // 친구들은 떠다니는 방울 앞에 선다 (방울이 얼굴을 덮고 지나갔다)
    if (screen === "title") drawMenuHeroes(ctx, menuCast(), menuRoom, shownDecor(save).some((d) => GROUND_DECOR.includes(d)), clock, (REDUCED_MOTION?.matches ?? false) || lowEffects(quality, fxMode), screen === "title" && !stillMenu() ? showCheer(clock) : undefined);
    // 제목 화면에서는 떠다니는 방울 위로 팡 쇼가 되풀이된다 (움직임·효과 줄이기면 없다)
    if (screen === "title" && !stillMenu()) drawMenuShow(ctx, clock, menuRoom, currentLang() === "en" ? translate("팡!") : "팡!", (c) => PALETTE[c], (c, x, y, r, f) => void drawBubble(ctx, c, x, y, r, f), { burst: (...a) => stampBurst(ctx, ...a), tail: (...a) => drawTail(ctx, ...a) }, showThrower());
  }
  hud.hidden = screen !== "play";
  // 메뉴에서는 뒤 배경 그림이 보이게 덮개를 옅게 한다 (판 안에서는 방울이 가려지게 짙게)
  overlay.classList.toggle("over-menu", screen !== "play");
  $("whistle").hidden = screen !== "play";
  $("swap").hidden = screen !== "play" || !g?.ball;
  $("pausebtn").hidden = screen !== "play" || paused || choiceShown;
  if (g && screen === "play" && !paused) {
    const total = performance.now() - t0;
    perf.frames++;
    perf.sim += tSim;
    perf.draw += tDraw;
    perf.hud += tHud;
    perf.total += total;
    perf.maxTotal = Math.max(perf.maxTotal, total);
  }
}

/* ───────────────────────── 자동 플레이 (점검용) ───────────────────────── */

/**
 * 자동 플레이: 주소가 #auto 로 시작하면 봇이 실제 화면에서 런을 한다 (조작·카드·갈래·상점 버튼까지 실제 UI로).
 * #auto-cue-s15-x4 처럼 캐릭터, 시작 스테이지(s), 속도 배율(x)을 붙일 수 있다. -coh0 / -flock 은 응집 시험안(11/25). 시험 판이라 기록에 남지 않는다.
 * #auto-rec-x8 은 메타 흐름 점검용: 바로 시작하지 않고 제목 화면에서 기다린다. 메뉴(시작·캐릭터·영구 강화)는
 * 점검 도구(tools/metaflow.ts)가 실제 버튼으로 누르고, 판 안(카드·갈래·상점)만 봇이 한다. 이 판은 기록·코인에 남는다.
 * 점검 도구(Playwright)는 window.__pop 으로 상태를 읽는다.
 */
interface AutoState {
  character: string;
  stage: number;
  speed: number;
  hard?: boolean;
  lock?: boolean;
  /** 점검용: 방울 나라 소식을 끈다 (-nonews) */
  nonews?: boolean;
  /** 점검용: 끝없는 밤 (-endless). -s16 이상은 15스테이지 빌드로 시작한다 */
  endless?: boolean;
  /** 점검용: 봇이 상점에서 늘 도전 카드를 건다 (-tough, -spicy) */
  dare?: Dare;
  /** 점검용: 체력을 계속 채워 쓰러지지 않는다 (-god, 긴 판의 메모리·프레임 점검) */
  god?: boolean;
  /** 점검용: 갈림길에서 자동 조작을 멈춘다 (-holdfork, 사람 입력을 시험한다) */
  holdFork?: boolean;
  /** 점검용: 소동 종류를 지정한다 (-cdark, -ccherry …) */
  commotion?: CommotionId;
  /** 다음 UI 동작까지 남은 시간 (사람처럼 조금 기다렸다 누른다) */
  wait: number;
  runs: number;
  /** 기록에 남는 판 (메타 흐름 점검) */
  rec: boolean;
  /** 업적·도감·선물·연출까지 사람처럼 */
  human?: boolean;
  /** 점검용: 서툰 사람 (-clumsy). 늦고 빗나가며 카드·상점을 아무거나 고른다 */
  clumsy?: boolean;
}
let auto: AutoState | null = null;
/** 점검 봇인가: 업적·도감·첫 판 선물·연출을 뺀다. -human을 붙이면 사람처럼 모두 센다 (흐름 점검용) */
const botOnly = (): boolean => !!auto && !auto.human;

interface PopDebug {
  /** 점검용: 사건 종류마다 마지막으로 일어난 판 시각 */
  seen?: Record<string, number>;
  /** 점검용: 1이면 화면을 흔들지 않고, 2면 효과도 빼고 그린다 (같은 순간을 견줘 주인공이 얼마나 덮이는지 잰다. tools/read-check.mjs) */
  bare?: 0 | 1 | 2;
  screen: string;
  stage: number;
  time: number;
  hp: number;
  maxHp: number;
  level: number;
  enemies: number;
  balls: number;
  fps: number;
  result: { won: boolean; reached: number; level: number } | null;
  runs: number;
  log: string[];
  /** 보스·엘리트 공격 예고 수, 보스 상태 (스크린샷 시점 고르기용): "" | "walk" | "groggy" | "shield" */
  hazards: number;
  boss: string;
  /** 그리기 해상도 (느린 기기에서 낮아진다) */
  renderScale: number;
  /** 자동 화질 단계가 효과를 줄였는가 */
  lowFx: boolean;
  /** 지금 판의 캐릭터와 능력치 (영구 강화가 실제로 붙었는지 확인용) */
  player: { character: string; maxHp: number; revives: number; gold: number; stats: Record<string, number> } | null;
  /** 반사벽 중 가장 빨리 사라지는 벽의 남은 시간 (없으면 −1), 게임 단계 (스크린샷 시점 고르기용) */
  wallT: number;
  phase: string;
  /** 점검용(스크린샷 시점): 짝꿍 방울 수, 들고 다니는 범퍼 방패 수, 보조 공 수, 색 웅덩이 수 */
  dogs?: number;
  carried?: number;
  aux?: number;
  puddle?: number;
  /** 점검용: 바닥의 색 폭탄 수 */
  bombs?: number;
  /** 점검용(스크린샷 시점): 바꿔치기가 일어난 횟수 */
  swaps?: number;
  /** 점검용(tools/input-check.mjs): 받아들여진 던지기·공 바꾸기·입바람 횟수 */
  throws?: number;
  ballSwaps?: number;
  whistles?: number;
  /** 점검용(영상 시점): 월식이 시작된 횟수 */
  eclipses?: number;
  /** 점검용: 지금 스테이지 소동의 상태 */
  commotion?: string;
  /** 점검용: 언 방울 수, 도화선이 타는 폭죽 통 수, 부채 바람을 부친 횟수 */
  frozen?: number;
  kegs?: number;
  wired?: number;
  flowers?: number;
  yoyos?: number;
  fans?: number;
  /** 점검용(촬영 시점 고르기): 화면 안 방울 수, 누적 팝, 예고 띠, 주인공 자리(0~1), 화면 글의 겹침과 가장자리 */
  shot?: { /** 이어지는 연쇄의 단계 */ chain: number; on: number; popped: number; banner: boolean; hx: number; hy: number; texts: number; overlap: number; edge: number; claps: number; /** 모래 자리 하나에 든 방울 수(가장 많은 곳), 소동이 벌어지는 중 */ sand: number; uproar: boolean; /** 화면 안에 대장이 있는가 */ boss: boolean; /** 스테이지의 남은 초 */ left: number; /** 주인공 둘레(1080p 110px)에 있는 방울, 방금 맞았는가 */ near: number; hit: boolean; /** 대장 자리(0~1)와 남은 체력 비율 */ bx: number; by: number; bhp: number; /** 떠 있는 공격 예고 수 */ warn: number; /** 방울이 가장 많이 든 모래 자리의 자리와 그 안의 색 수 */ sx: number; sy: number; scolors: number; /** 연쇄 가장자리 빛의 세기(0~1) */ glow: number; /** 둥둥 방울 자리(0~1, 없으면 -1) */ dx: number; dy: number; /** 중반의 손님이 와 있는가 */ friend: boolean; gift: boolean };
  /** 점검용(촬영): 무기를 앞의 n개만 남긴다 (방울이 쌓이게) */
  keep: (n: number) => void;
  /** 점검용: 지금 판에 무기를 준다 (스크린샷용, 예: give("whirlwind", 6, "A")) */
  give: (id: string, lv: number | "evo", branch?: string | null) => void;
  /** 점검용: 플레이어 무기 범위(area) 배율을 바꾼다 (범위 상한 확인용) */
  setArea: (a: number) => void;
  /** 점검용: 경험치를 더해 레벨업 창을 띄운다 */
  xp: (n: number) => void;
  fall?: () => void;
  /** 점검용: 지금 자리에서 보스 상자를 연다 */
  chest: () => void;
  /** 점검용: 스테이지 시계를 t초로 옮긴다 (카운트다운 확인용) */
  seek: (t: number) => void;
  /** 점검용(tools/resume-check.mjs): 체력을 가득 채운다 */
  heal: () => void;
  /** 점검용(화면 확인): 지금 스테이지의 목표를 바로 채운다. 체력도 크게 */
  win: (keepHp?: boolean) => void;
  /** 점검용(tools/menu-input-check.mjs): 이번 스테이지에서 골드를 번 것처럼 */
  addGold: (n: number) => void;
  /** 점검용(tools/boss-hud-check.mjs): k번째 대장을 쓰러뜨린다 */
  slayBoss: (k: number) => void;
  /** 점검용: 모아 둔 상자를 늘린다 / 패시브를 준다 */
  hold: (kind: "elite" | "boss") => void;
  passive: (id: string) => void;
  /** 점검용: 지금 떠 있는 글의 수, 서로 겹친 넓이(글 넓이에 대한 비율), 글에 가려진 방울 수와 그 글들 */
  texts: () => { n: number; overlap: number; hidden: number; words: string[] };
  /** 점검용(촬영): 무지개 카드를 쥐여 준다. fire면 그 자리에서 한 번 일으킨다 (방패는 깨뜨린다) */
  prism: (id: PrismId, fire?: boolean) => void;
  /** 점검용(촬영): 손님을 지금 부른다 (gift를 다시 부르면 와 있는 선물 방울을 주인공 곁으로 옮긴다). gold·milk·bomb는 그 선물이 막 나온 장면 */
  guest: (kind: "friend" | "gift" | "gold" | "milk" | "bomb" | "drum" | "wind" | "cushion" | "three", who?: string, rule?: boolean) => void;
  /** 점검용: 나와 있는 대장들의 체력을 이 비율로 */
  bossHp: (frac: number) => void;
  /** 점검용: 정비 상점을 연다 */
  shop: () => void;
  /** 점검용: 캐릭터로 새 판을 시작한다 */
  start: (character: string) => void;
  /** 점검용: 연쇄 표시 장면을 놓고 시뮬을 멈춘다. "chain" 빨강 팝 → 파랑 연쇄, "miss" 같은 색 하나에 맞음, "bounce" 다른 색에 맞음 */
  chainScene: (kind: "chain" | "miss" | "bounce") => void;
  /** 점검용: 멈춘 시뮬을 n틱 진행 (이벤트 연출 포함). 인자 없이 풀면 계속 진행 */
  tick: (n: number) => void;
  freeze: () => void;
  thaw: () => void;
  /** 점검용(tools/hud-fade-check.mjs): 시뮬을 멈추고 방울 하나를 그 등급으로 화면의 아래·위·가운데에 놓는다 */
  hudSpot: (rank: "normal" | "elite" | "boss", where: "bottom" | "top" | "center") => void;
}
const dbg: PopDebug = {
  screen: "", stage: 0, time: 0, hp: 0, maxHp: 0, level: 0, enemies: 0, balls: 0, fps: 0, result: null, runs: 0, log: [], hazards: 0, boss: "", player: null, renderScale: 0, lowFx: false, wallT: -1, phase: "",
  give: (id, lv, branch = null) => {
    const def = WEAPONS[id];
    if (!g || !def) return;
    g.weapons = g.weapons.filter((w) => w.def.id !== id);
    g.weapons.push(makeWeapon(def, lv, branch));
  },
  keep: (n) => {
    // 자동 플레이(주소 해시)에서만: 보통 판에는 아무 일도 하지 않는다
    if (auto && g) g.weapons = g.weapons.slice(0, n);
  },
  setArea: (a) => {
    if (g) g.player.stats.area = a;
  },
  xp: (n) => {
    if (g) g.stats.xp += n;
  },
  /** 점검용: 지금 쓰러뜨린다 */
  fall: () => {
    if (g) Object.assign(g.player, { hp: 0, dead: true });
  },
  chest: () => {
    if (g) openChest(g, { x: g.player.x, y: g.player.y, kind: "boss" } as never);
  },
  hold: (kind) => {
    if (g) g.held.push(kind);
  },
  texts: () => {
    if (!g) return { n: 0, overlap: 0, hidden: 0, words: [] };
    const { boxes, hidden } = textLoad(g, computeView(g, canvas.width, canvas.height));
    let area = 0;
    let both = 0;
    boxes.forEach(([l, a, r, b], i) => {
      area += (r! - l!) * (b! - a!);
      for (const [L, A, R, B] of boxes.slice(0, i)) both += Math.max(0, Math.min(r!, R!) - Math.max(l!, L!)) * Math.max(0, Math.min(b!, B!) - Math.max(a!, A!));
    });
    return { n: boxes.length, overlap: area > 0 ? both / area : 0, hidden, words: fx.flatMap((f) => (f.kind === "text" && f.t >= 0 && f.text ? [f.text] : [])) };
  },
  passive: (id) => {
    if (g) addPassive(g, id);
  },
  guest: (kind, who = "echo", rule = false) => {
    if (!g) return;
    guestRule = rule;
    if (kind === "friend") g.visit = { who, at: 0, left: 0, cd: 0, x: 0, y: 0, state: "wait" };
    else if (kind === "gift" && g.gift?.state === "here") {
      const e = g.enemies.find((q) => q.id === g!.gift!.id);
      if (e) Object.assign(e, { x: g.player.x + 110, y: g.player.y + 20 });
    } else if (kind === "gift") g.gift = { at: 0, left: 0, id: 0, state: "wait" };
    else {
      const [x, y] = [g.player.x + 150, g.player.y - 60];
      if (kind === "bomb") for (const [i, color] of (["red", "blue", "yellow"] as const).entries()) g.bombs.push({ x: g.player.x + Math.cos(i * 2.1 - 1.57) * 90, y: g.player.y + Math.sin(i * 2.1 - 1.57) * 90, color });
      // 다음 틱이 이벤트를 비우므로 바로 처리한다
      const rest = g.events;
      // cushion: 공 하나가 좁은 틈에서 열일곱 번 튕긴 장면
      if (kind === "three") g.events = [{ type: "pop", x, y, size: 4, color: "blue", chainDepth: 0, cushions: 3, by: "ball" } as never];
      else g.events = kind === "cushion" ? Array.from({ length: 17 }, (_, i) => ({ type: "ball-cushion" as const, x: x + (i % 2) * 34, y: y + i * 5, n: i + 1 })) : [kind === "drum" ? { type: "drum-come", x, y } : kind === "wind" ? { type: "wind-start", dx: -1, dy: 0 } : { type: "gift-open", reward: kind, x, y }];
      handleEvents(g);
      g.events = rest;
    }
  },
  prism: (id, fire = false) => {
    if (!g) return;
    const has = (g.player.prisms ??= []);
    if (!has.includes(id)) has.push(id);
    if (!fire) return;
    if (id === "rain") g.prismRain = g.time;
    else if (id === "boom") g.prismBoom = g.stats.poppedEnemies;
    else prismBlock(g);
  },
  heal: () => {
    if (g && !g.player.dead) g.player.hp = g.player.maxHp;
  },
  addGold: (n) => {
    if (g) g.player.gold += n;
  },
  slayBoss: (k) => {
    const e = g?.enemies.filter((x) => x.rank === "boss" && !x.dead)[k];
    if (g && e) killSpecial(g, e);
  },
  win: (keepHp) => {
    if (!g?.stage) return;
    // 촬영할 때는 체력을 그대로 둔다 (10억이 화면에 찍힌다)
    if (!keepHp) g.player.maxHp = g.player.hp = 1e9;
    g.stats.bossKilled = 2;
    g.stats.elitesKilled = g.stage.elites?.length ?? 0;
    if ((g.stage.clear ?? "survive") === "survive") dbg.seek(-0.2);
  },
  seek: (t) => {
    if (g) {
      if (t < 0 && g.stage) t = g.stage.duration + t; // 음수면 끝에서부터 (seek(-5) = 남은 5초)
      g.tick = Math.floor(t * RULES.tickHz);
      g.time = g.tick / RULES.tickHz;
    }
  },
  bossHp: (frac) => {
    for (const e of g?.enemies ?? []) if (e.rank === "boss") e.hp = e.maxHp * frac;
  },
  shop: () => {
    if (!g || !run) return;
    g.player.gold = 99999;
    shop = openShop(g, { extraSlots: run.meta.specials.shopSlots, freeRerolls: run.meta.specials.freeRerolls });
    screen = "shop";
    renderShop();
  },
  start: (character) => startRun(character),
  chainScene: (kind) => {
    if (!g) return;
    const p = g.player;
    const ox = p.x - 330;
    const oy = p.y - 90;
    g.enemies = [];
    fx = [];
    banner = null;
    hint = null;
    lastPop = null;
    const at = (color: "red" | "blue" | "green" | "yellow", x: number, y: number) => {
      const e = spawnEnemy(g!, "jelly", color, ox + x, oy + y);
      e.speed = 0;
      return e;
    };
    const fire = (e: ReturnType<typeof at>, knock: number, src: Parameters<typeof launch>[4]) => launch(e, 1, 0, knock, src);
    if (kind === "chain") {
      // 빨강 3마리 팝 → 파란 하나가 연쇄로 날아가 파란 둘에 부딪친다. 아래 두 줄: 입바람·무기로 날린(연쇄 불가) 적
      const r0 = at("red", 0, 0);
      at("red", 45, 0);
      at("red", 72, 0);
      at("blue", 140, 0);
      at("blue", 340, 0);
      at("blue", 368, 0);
      fire(r0, 700, { chainDepth: 0, chainT: 0, by: "ball" });
      fire(at("blue", 120, -70), 600, { chainDepth: 0, chainT: 0, by: "whistle" });
      fire(at("green", 120, -115), 600, { chainDepth: 0, chainT: 0, weapon: true, by: "kick" });
    } else if (kind === "miss") {
      at("red", 140, 0);
      fire(at("red", 0, 0), 600, { chainDepth: 1, chainT: 1, by: "ball" });
    } else {
      at("blue", 140, 0);
      at("blue", 168, 0);
      fire(at("red", 0, 0), 600, { chainDepth: 1, chainT: 1, by: "ball" });
    }
    rebuildGrid(g);
    freeze = true;
  },
  tick: (n) => {
    if (!g) return;
    for (let i = 0; i < n; i++) {
      prevEnemies = g.enemies;
      step(g, { moveX: 0, moveY: 0, whistle: false });
      handleEvents(g);
    }
  },
  freeze: () => {
    freeze = true;
  },
  hudSpot: (rank, where) => {
    const e = g?.enemies.find((x) => !x.dead);
    if (!auto || !g || !e) return;
    freeze = true;
    for (const x of g.enemies) x.rank = "normal";
    g.player.x = g.arena.w / 2;
    g.player.y = g.arena.h / 2;
    const v = computeView(g, canvas.width, canvas.height);
    e.rank = rank;
    e.radius = rank === "normal" ? 20 : 50;
    e.x = v.camX + 120 * Number(where === "center");
    e.y = v.camY + ((where === "bottom" ? 0.96 : where === "top" ? 0.04 : 0.5) - 0.5) * (canvas.height / v.scale);
  },
  thaw: () => {
    freeze = false;
  },
};
(globalThis as { __pop?: PopDebug }).__pop = dbg;
/*
 * 판을 바꾸는 함수는 점검 표시가 있을 때만 남긴다 (보통 화면의 콘솔에서는 부를 수 없다). 읽기용(peek·sight·perf)은 늘 둔다.
 * - 점검 도구: 자동화 브라우저(Playwright의 navigator.webdriver)거나 주소에 ?popcheck(데스크톱 스모크). 사람 판처럼 기록한다
 * - ?dev(데스크톱 --dev): 부른 판은 시험 판이 되어 기록·업적·코인·이어 하기에 남지 않는다
 */
const checkRun = typeof navigator !== "undefined" && (navigator.webdriver === true || new URLSearchParams(location.search).has("popcheck"));
const MUTATORS = ["give", "keep", "setArea", "xp", "fall", "chest", "hold", "passive", "guest", "prism", "heal", "win", "seek", "shop", "chainScene", "tick", "freeze", "thaw", "pin", "slayBoss", "addGold"] as const;
function gateMutators(): void {
  if (checkRun) return;
  const hooks = dbg as unknown as Record<string, ((...args: unknown[]) => void) | undefined>;
  for (const name of [...MUTATORS, "start" as const]) {
    const fn = hooks[name];
    if (!devByUrl) delete hooks[name];
    else if (fn && name !== "start")
      hooks[name] = (...args) => {
        if (run && g) {
          run.dev = true;
          liveOn = false;
        }
        fn(...args);
      };
  }
}
// 점검용: 조작이 시뮬에 닿았는지 본다 (게임패드·키보드 점검)
Object.assign(dbg, {
  peek: () => ({ screen, ending: endingOn(), paused, choice: choiceShown, x: g?.player.x, y: g?.player.y, aim: g?.player.aim, aimAt: ((a) => (a && g ? { x: a.x - g.player.x, y: a.y - g.player.y } : null))(aimPoint()), balls: g?.balls.length ?? 0, ball: g?.ball?.current, next: g?.ball?.next, whistleCd: g?.player.whistleCd, time: g?.time, gold: g?.player.gold }),
});
Object.assign(dbg, { perf, perfReset, sounds: soundTally });
/**
 * 점검용(데스크톱 스모크, 읽기만): 판 그림(바닥·주인공·보스·기믹)이 모두 풀리고 실제로 그려지는가.
 * 못 읽는 형식이면 판에서는 조용히 빈 칸이 된다 (AVIF를 못 읽는 Electron)
 */
Object.assign(dbg, {
  art: async () => {
    const bad: string[] = [];
    let total = 0;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    const walk = async (v: unknown, name: string): Promise<void> => {
      if (v instanceof HTMLImageElement) {
        total++;
        try {
          await v.decode();
          x.clearRect(0, 0, 64, 64);
          x.drawImage(v, 0, 0, 64, 64);
          if (!x.getImageData(0, 0, 64, 64).data.some((n, i) => i % 4 === 3 && n > 0)) bad.push(`${name}: empty`);
        } catch (e) {
          bad.push(`${name}: ${String(e)}`);
        }
      } else if (v && typeof v === "object") for (const [k, child] of Object.entries(v)) await walk(child, name ? `${name}.${k}` : k);
      else bad.push(`${name}: missing`);
    };
    await walk(ART, "");
    return { total, bad };
  },
});
/** 점검용(tools/spawn-check.mjs, 자동 플레이에서만): 주인공을 경기장의 한자리(0~1)에 붙여 둔다 */
let pinAt: [number, number] | null = null;
Object.assign(dbg, {
  // 화면 안 보통 방울의 자리(캔버스 px)·반지름·색 (tools에서 바닥과의 대비를 잴 때)
  spots: () => {
    if (!g) return [];
    const v = computeView(g, canvas.width, canvas.height);
    return g.enemies.filter((e) => !e.dead && e.rank === "normal" && e.state === "walk").map((e) => [v.ox + (e.x - v.camX) * v.scale, v.oy + (e.y - v.camY) * v.scale, e.radius * v.scale, e.color]);
  },
  // 마지막에 닿은 것: 등급과 공격 이름 (몸에 닿은 것이면 공격 이름이 비어 있다)
  downBy: () => (g?.player.dead && culprit ? [culprit.rank, struckBy] : null),
  // 화면 안 방울 가운데 아래 표시(대장 막대·무기 줄. solid면 비치는 경험치 줄도, ink면 무기 줄은 바탕을 빼고 글자와 아이콘만) 뒤에 가운데가 숨은 수, 그 안에 중심이 든 공격 예고 수
  covered: (solid = false, ink = false) => {
    if (!g) return null;
    const v = computeView(g, canvas.width, canvas.height);
    const k = canvas.getBoundingClientRect();
    const boxes = [...hud.querySelectorAll(`.bottom .bar:not(.xp), .bottom .weapons > .w${solid ? ", .bottom .bar.xp" : ""}`)].flatMap((e) => {
      if (!ink || !e.classList.contains("w")) return [e.getBoundingClientRect()];
      const r = document.createRange();
      return [...(e.children.length > 0 ? e.childNodes : [e])].filter((n) => n.textContent || (n instanceof Element && n.getBoundingClientRect().width > 0)).flatMap((n) => {
        r.selectNodeContents(n);
        return n.textContent ? [...r.getClientRects()] : [(n as Element).getBoundingClientRect()];
      });
    });
    const at = (x: number, y: number): [number, number] => [k.left + ((v.ox + (x - v.camX) * v.scale) * k.width) / canvas.width, k.top + ((v.oy + (y - v.camY) * v.scale) * k.height) / canvas.height];
    const under = ([x, y]: [number, number]): boolean => boxes.some((b) => x > b.left && x < b.right && y > b.top && y < b.bottom);
    const live = g.enemies.filter((e) => !e.dead).map((e) => ({ id: e.id, p: at(e.x, e.y) })).filter(({ p: [x, y] }) => x > k.left && x < k.right && y > k.top && y < k.bottom);
    return { on: live.length, hid: live.filter((e) => under(e.p)).map((e) => e.id), warn: g.hazards.length, warnHid: g.hazards.filter((h) => under(at(h.x, h.y))).length };
  },
  pin: (x: number, y: number) => (pinAt = [x, y]),
  // 지금 카메라 중심과 보이는 반폭·반높이(월드 단위), 주인공 자리, 판 시각
  sight: () => {
    if (!g) return null;
    const v = computeView(g, canvas.width, canvas.height);
    return { x: v.camX, y: v.camY, hw: canvas.width / v.scale / 2, hh: canvas.height / v.scale / 2, px: g.player.x, py: g.player.y, time: g.time, friend: g.visit?.state === "here", gift: g.gift?.state === "here" };
  },
});
gateMutators();
let fpsAcc = 0;
let fpsN = 0;

function parseAuto(): AutoState | null {
  const m = /^#auto(.*)$/.exec(location.hash);
  // 보통 화면에서는 주소의 #auto를 무시한다 (봇이 대신 한 판이 기록·코인에 남지 않게)
  if (!m || !(checkRun || devByUrl)) return null;
  const st: AutoState = { character: "olly", stage: 1, speed: 1, wait: 0.5, runs: 0, rec: false };
  for (const t of (m[1] ?? "").split("-").filter(Boolean)) {
    if (CHARACTERS[t]) st.character = t;
    else if (/^s\d+$/.test(t)) st.stage = Number(t.slice(1));
    else if (t === "rec") st.rec = true;
    else if (t === "human") st.human = true;
    else if (t === "clumsy") st.clumsy = true;
    // 점검용: 시험 판에도 하드 모드 / 세이브의 무기 잠금을 건다
    else if (t === "hard") st.hard = true;
    else if (t === "lock") st.lock = true;
    else if (t === "endless") st.endless = true;
    else if (t === "nonews") st.nonews = true;
    else if (t === "god") st.god = true;
    else if (t === "holdfork") st.holdFork = true;
    else if ((COMMOTION_IDS as readonly string[]).includes(t.slice(1)) && t.startsWith("c")) st.commotion = t.slice(1) as CommotionId;
    else if (t === "tough" || t === "spicy") st.dare = t;
    else if (/^x\d+$/.test(t)) st.speed = Math.max(1, Math.min(8, Number(t.slice(1))));
    // 11/25 응집 시험안 화면 비교용: coh0 = 응집 없앰, flock = 짝이 무리로 함께 걷기
    else if (t === "coh0") (RULES.cohesion as { speed: number }).speed = 0;
    else if (t === "flock") (RULES.cohesion as { mode: string }).mode = "flock";
    // 11/25 응집 가다듬기 전 동작 (전후 화면 비교용)
    else if (t === "cohold") (RULES.cohesion as { smooth: boolean }).smooth = false;
  }
  // ?dev로만 붙은 봇은 늘 시험 판이다
  if (!checkRun) st.rec = st.human = false;
  return st;
}

/** 오버레이에서 글자가 맞는 버튼 (없으면 null) */
function overlayButton(pred: (b: HTMLButtonElement) => boolean): HTMLButtonElement | null {
  return ([...overlay.querySelectorAll("button")] as HTMLButtonElement[]).find((b) => !b.disabled && pred(b)) ?? null;
}

function autoTick(dt: number): void {
  const a = auto!;
  if (a.god && g && !g.player.dead) g.player.hp = g.player.maxHp;
  if (pinAt && g) {
    const r = g.player.radius + 2;
    g.player.x = r + (g.arena.w - r * 2) * pinAt[0];
    g.player.y = r + (g.arena.h - r * 2) * pinAt[1];
  }
  if (a.commotion && g?.commotion) g.commotion.id = a.commotion;
  dbg.commotion = g?.commotion?.state ?? "";
  fpsAcc += dt;
  fpsN++;
  if (fpsAcc >= 1) {
    dbg.fps = Math.round(fpsN / fpsAcc);
    fpsAcc = 0;
    fpsN = 0;
  }
  dbg.screen = screen;
  dbg.runs = a.runs;
  if (g) {
    dbg.stage = run ? run.stageIndex + 1 : dbg.stage;
    dbg.time = g.time;
    dbg.hp = g.player.hp;
    dbg.maxHp = g.player.maxHp;
    dbg.renderScale = quality.scale;
    dbg.lowFx = quality.autoLow;
    dbg.level = g.player.level;
    dbg.player = { character: run?.character ?? "", maxHp: g.player.maxHp, revives: g.player.revives, gold: g.player.gold, stats: { ...g.player.stats } };
    dbg.enemies = g.enemies.filter((e) => !e.dead).length;
    dbg.balls = g.balls.length;
    dbg.hazards = g.hazards.length;
    dbg.wallT = g.walls.length ? Math.min(...g.walls.map((w) => w.t)) : -1;
    dbg.dogs = g.weapons.reduce((a, w) => a + (w.dogs?.length ?? 0), 0);
    dbg.carried = g.walls.filter((w) => w.carried).length;
    dbg.aux = g.balls.filter((b) => b.by).length;
    dbg.puddle = g.totems.filter((t) => t.paintRate).length;
    dbg.bombs = g.bombs.length;
    dbg.frozen = g.enemies.filter((e) => (e.frozenT ?? 0) > 0).length;
    dbg.kegs = g.effects.filter((f) => f.kind === "cracker").length;
    dbg.wired = g.enemies.filter((e) => e.link).length;
    dbg.flowers = g.flowers.length;
    dbg.yoyos = g.weapons.reduce((a, w) => a + (w.yoyos?.length ?? 0), 0);
    dbg.fans = g.weapons.reduce((a, w) => a + (w.def.id === "fan_wind" ? w.fires : 0), 0);
    dbg.phase = g.phase;
    {
      const v = computeView(g, canvas.width, canvas.height);
      const at = (x: number, y: number): [number, number] => [(v.ox + (x - v.camX) * v.scale) / canvas.width, (v.oy + (y - v.camY) * v.scale) / canvas.height];
      const inside = ([x, y]: [number, number]): boolean => x >= 0 && x <= 1 && y >= 0 && y <= 1;
      const words = fx.flatMap((f) => (f.kind === "text" && f.t < f.life * 0.8 ? [at(f.x, f.y)] : [])).filter(inside);
      // 글 겹침은 글 너비(언어마다 다르다)가 아니라 자리 사이 거리로 본다
      let overlap = 0;
      for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) if (Math.abs(words[i]![0] - words[j]![0]) < 0.09 && Math.abs(words[i]![1] - words[j]![1]) < 0.045) overlap++;
      const [hx, hy] = at(g.player.x, g.player.y);
      const near = (110 * canvas.height) / 1080 / v.scale;
      const chief = g.enemies.find((e) => e.rank === "boss" && !e.dead);
      const [bx, by] = chief ? at(chief.x, chief.y) : [-1, -1];
      const pit = g.weapons
        .flatMap((w) => (w.sands ?? []).map((s) => ({ s, in: g!.enemies.filter((e) => !e.dead && Math.hypot(e.x - s.x, e.y - s.y) <= Number(w.level.params.radius ?? 0) * g!.player.stats.area) })))
        .filter((x) => inside(at(x.s.x, x.s.y)))
        .sort((a, b) => b.in.length - a.in.length)[0];
      const [sx, sy] = pit ? at(pit.s.x, pit.s.y) : [-1, -1];
      const beat = g.drums.find((e) => !e.dead && !e.broken);
      const [dx, dy] = beat ? at(beat.x, beat.y) : [-1, -1];
      dbg.shot = {
        chain: chainRun && g.time - chainRun.t < 1 ? chainRun.depth : 0,
        friend: g.visit?.state === "here",
        gift: g.gift?.state === "here",
        dx,
        dy,
        glow: edgeLight ? edgeLight.power * (1 - edgeLight.t / EDGE_LIFE) : 0,
        near: g.enemies.filter((e) => !e.dead && Math.hypot(e.x - g!.player.x, e.y - g!.player.y) <= near).length,
        hit: g.player.iframes > 0,
        warn: g.hazards.length,
        bx,
        by,
        bhp: chief ? chief.hp / chief.maxHp : 1,
        sx,
        sy,
        scolors: new Set(pit?.in.map((e) => e.color) ?? []).size,
        on: g.enemies.filter((e) => !e.dead && inside(at(e.x, e.y))).length,
        popped: (run?.popped ?? 0) + g.stats.poppedEnemies,
        banner: !!banner,
        hx,
        hy,
        texts: words.length,
        overlap,
        edge: words.filter(([x, y]) => y > 0.82 || y < 0.08 || x < 0.07 || x > 0.93).length,
        claps: g.weapons.reduce((a, w) => a + (w.def.id === "hand_clap" ? w.fires : 0), 0),
        sand: Math.max(0, ...g.weapons.flatMap((w) => (w.sands ?? []).filter((s) => inside(at(s.x, s.y))).map((s) => g!.enemies.filter((e) => !e.dead && Math.hypot(e.x - s.x, e.y - s.y) <= Number(w.level.params.radius ?? 0) * g!.player.stats.area).length))),
        uproar: g.commotion?.state === "on",
        left: (g.stage?.duration ?? 999) - g.time,
        boss: g.enemies.some((e) => !e.dead && e.rank === "boss" && ((q) => q[0] > 0.1 && q[0] < 0.9 && q[1] > 0.2 && q[1] < 0.75)(at(e.x, e.y))),
      };
    }
    const bs = g.enemies.find((e) => e.rank === "boss" && !e.dead)?.boss;
    dbg.boss = !bs ? "" : bs.groggy > 0 ? "groggy" : bs.shield > 0 ? "shield" : "walk";
  }
  a.wait -= dt;
  if (a.wait > 0) return;
  a.wait = (a.clumsy ? 3 : 0.4) / a.speed;
  // 상자 화면(screen "shop")에서 연 카드·갈래 창도 같은 방식으로 고른다
  if ((screen === "play" || screen === "shop") && g && choiceShown && g.choices[0]) {
    // 카드 고르기 또는 갈래 고르기: 봇이 고른 번호의 실제 버튼을 누른다
    // 갈래 화면은 갈래 단추로 가린다 (카드 설명 "갈래를 고른다: A 또는 B"와 헷갈려 멈춘 적이 있다)
    const branchScreen = !!overlay.querySelector('button[data-act="branch"]');
    let idx: number;
    if (branchScreen) {
      const c = g.choices[0].cards.find((x) => x.kind === "weaponUp" && needsBranch(g!, x));
      const w = c && c.kind === "weaponUp" ? g.weapons.find((x) => x.def.id === c.id) : undefined;
      idx = w && botChooseBranch(w, g) === "B" ? 1 : 0;
    } else idx = a.clumsy ? Math.floor(Math.random() * g.choices[0].cards.length) : botChooseCard(g.choices[0].cards, g);
    const btn = overlay.querySelector(`button[data-key="${idx + 1}"]`) as HTMLButtonElement | null;
    if (btn) {
      dbg.log.push(`${dbg.stage}스테이지 ${g.time.toFixed(0)}초 Lv${g.player.level}: ${koText(btn.querySelector("strong")) || "?"}`);
      btn.click();
    } else dbg.log.push(`오류: 카드 버튼 ${idx + 1}이 없음`);
    return;
  }
  if (screen === "shop") {
    // 상점 앞 상자 화면: 상자를 다 열고 정비 상점(마지막이면 결과)으로 넘어간다
    const chestBtn = overlayButton((b) => b.dataset.act === "chest" || b.dataset.act === "chest-done");
    if (chestBtn) {
      chestBtn.click();
      return;
    }
    // 상점에서 Lv3 → Lv4를 사며 뜬 갈래 창: 봇이 고른 갈래를 누른다 (품목 번호로 누르다 버튼이 없어 멈춘 적이 있다)
    if (g && overlay.querySelector('button[data-act="branch"]')) {
      const id = overlay.querySelector<HTMLElement>("button[data-weapon]")?.dataset.weapon;
      const w = g.weapons.find((x) => x.def.id === id);
      const pick = w && botChooseBranch(w, g) === "B" ? 2 : 1;
      (overlay.querySelector(`button[data-key="${pick}"]`) as HTMLButtonElement | null)?.click();
      return;
    }
    // 갈림길: 자동 플레이는 곧장 간다
    if (!a.holdFork) overlay.querySelector<HTMLButtonElement>('button[data-prep="lunch"]')?.click();
    const forkBtn = overlay.querySelector<HTMLButtonElement>('button[data-fork="pass"]');
    if (forkBtn) {
      if (!a.holdFork) forkBtn.click();
      return;
    }
    // 시뮬의 봇 상점과 같은 점수로 고른다 (체력이 60% 아래면 회복부터). 살 것이 없으면 다음 스테이지로
    if (g && shop) {
      if (auto?.dare && !darePick && overlay.querySelector(".dare-card")) darePick = auto.dare;
      const sc = (i: number): number => {
        const it = shop!.items[i]!;
        if (it.sold || it.price > g!.player.gold) return 0;
        if (it.card.kind === "heal") return g!.player.hp < g!.player.maxHp * 0.6 ? 200 : g!.player.hp < g!.player.maxHp * 0.85 ? 30 : 0;
        return botCardScore(it.card, g!);
      };
      let best = -1;
      for (let i = 0; i < shop.items.length; i++) if (sc(i) > 0 && (best < 0 || sc(i) > sc(best))) best = i;
      // 서툰 사람: 살 수 있는 것 가운데 아무거나, 가끔은 그냥 넘어간다
      if (a.clumsy && best >= 0) {
        const can = shop.items.flatMap((_, i) => (sc(i) > 0 ? [i] : []));
        best = Math.random() < 0.3 ? -1 : can[Math.floor(Math.random() * can.length)]!;
      }
      const cards = [...overlay.querySelectorAll("button.card")] as HTMLButtonElement[];
      const card = best >= 0 ? cards[best] : undefined;
      if (card && !card.disabled) {
        dbg.log.push(`상점: ${koText(card.querySelector("strong")) || "?"}`);
        card.click();
        return;
      }
    }
    overlayButton((b) => b.dataset.act === "next-stage")?.click();
    return;
  }
  if (screen === "result") {
    if (!dbg.result) {
      const lede = koText(overlay.querySelector(".lede"));
      const { won, reached, level } = lastOutcome;
      dbg.result = { won, reached, level };
      dbg.log.push(`결과: ${won ? "완주" : "실패"} · ${lede}`);
      a.runs++;
    }
  }
}

/** 시험 판에서 고를 캐릭터 (스테이지 시험 화면) */
let devChar = "fizzy";

/**
 * 스테이지 시험: 캐릭터와 스테이지를 골라 바로 시작한다. 기록·코인에는 넣지 않는다.
 * 스테이지 2 이후는 봇 런에서 그 스테이지 시작 때 실제로 가진 레벨·무기·패시브로 시작한다 (체력은 가득).
 */
function renderDevPick(): void {
  screen = "select";
  const chars = row(
    CHAR_ORDER.map((id) => button(`${devChar === id ? "● " : ""}${CHAR_NAME[id] ?? id}`, () => {
      devChar = id;
      renderDevPick();
    }, devChar === id ? "btn" : "btn ghost")),
  );
  const stages = row(
    CAMPAIGN.map((id, i) => {
      const st = stage(id);
      const boss = st.clear === "boss" ? " (보스)" : st.clear === "elites" ? " (엘리트)" : "";
      return button(`${i + 1}${boss}`, () => devBegin(devChar, i + 1), i === CAMPAIGN.length - 1 ? "btn" : "btn ghost");
    }),
  );
  if (!DEV_BUILDS) return withDevBuilds(renderDevPick);
  const b = DEV_BUILDS[devChar]?.[String(CAMPAIGN.length)];
  show([
    el("p", "eyebrow", "시험 판 · 기록에 남지 않음"),
    el("h2", "", "스테이지 시험"),
    el("p", "lede", "캐릭터를 고르고 스테이지를 누르면 바로 시작한다. 뒤 스테이지는 봇이 실제로 거기까지 가며 만든 빌드로 시작한다 (체력은 가득)."),
    chars,
    stages,
    el("p", "small", b ? `스테이지 ${CAMPAIGN.length} 빌드: Lv${b.level} · ${b.weapons.map((w) => `${weaponName(w.id)} ${lvText(w.lv)}`).join(", ")}` : ""),
    el("p", "small", "주소 끝에 #stage15 나 #stage15-cue 를 붙여도 바로 시작한다."),
    row([button("돌아가기", () => renderTitle(), "btn ghost", "back")]),
  ]);
}

/** 테스트 설정 화면의 보던 캐릭터 */
let testChar = "olly";
/** 테스트 설정 화면의 안내 글 (바로 전 동작의 결과) */
let testNote = "";

function setSave(next: SaveData, note = ""): void {
  save = next;
  writeSave(store, save);
  testNote = note;
  renderTestSave();
}

/**
 * 테스트 설정 (11/26): 세이브를 초기화하거나 해금·코인·영구 강화를 직접 정한다. 바꾸면 바로 저장된다.
 * 규칙: 노드 레벨은 최대까지, 선행 조건이 모자란 노드는 읽을 때처럼 버려진다.
 * 잠근 캐릭터도 기록이 해금 조건을 채우면 다시 열린다.
 */
function renderTestSave(): void {
  screen = "testsave";
  const ch = testChar;
  const profile = profileOf(save, ch);
  const chars = row(CHAR_ORDER.filter((id) => CHARACTERS[id]).map((id) => {
    const open = isCharacterUnlocked(save, id);
    return button(`${open ? "🔓" : "🔒"} ${CHAR_NAME[id] ?? id}`, () => setSave(TS.setCharacterUnlocked(save, id, !open)), open ? "btn" : "btn ghost");
  }));
  const coinInput = document.createElement("input");
  coinInput.type = "number";
  coinInput.inputMode = "numeric";
  coinInput.min = "0";
  coinInput.value = String(save.coins);
  coinInput.className = "field";
  const apply = (): void => setSave(TS.setCoins(save, Number(coinInput.value)), `코인 ${Math.floor(Number(coinInput.value)) || 0}`);
  coinInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") apply();
    e.stopPropagation();
  });
  const picks = row(CHAR_ORDER.filter((id) => CHARACTERS[id]).map((id) => button(`${ch === id ? "● " : ""}${CHAR_NAME[id] ?? id}`, () => {
    testChar = id;
    renderTestSave();
  }, ch === id ? "btn" : "btn ghost")));
  const nodes = el("div", "testnodes");
  for (const n of nodesFor(ch)) {
    const lv = profile[n.id] ?? 0;
    const locked = lv === 0 && !isUnlocked(profile, n.id);
    const line = el("div", "testnode");
    const label = el("span", "", `${n.name}  ${lv}/${n.maxLevel}${locked ? " · 선행 필요" : ""}`);
    const minus = button("−", () => setSave(TS.setNodeLevel(save, ch, n.id, lv - 1)), "btn ghost mini");
    minus.disabled = lv <= 0;
    const plus = button("+", () => setSave(TS.setNodeLevel(save, ch, n.id, lv + 1)), "btn ghost mini");
    plus.disabled = lv >= n.maxLevel || locked;
    line.append(label, minus, plus);
    nodes.append(line);
  }
  const area = document.createElement("textarea");
  area.className = "field";
  area.rows = 3;
  area.placeholder = "세이브 JSON (가져오기: 붙여넣고 가져오기)";
  area.value = serializeSave(save);
  area.addEventListener("keydown", (e) => e.stopPropagation());
  show([
    el("p", "eyebrow", "테스트 설정 · 바꾸면 바로 저장된다"),
    el("h2", "", "테스트 설정"),
    ...(testNote ? [el("p", "lede", testNote)] : []),
    el("p", "small", `코인 ${save.coins} · 열린 캐릭터 ${save.unlocked.length}/${Object.keys(CHARACTERS).length} · 기록 ${save.runs}판`),
    row([
      button("세이브 초기화", () => {
        if (confirm("세이브를 처음 상태로 되돌릴까? (몽글만 열림, 코인 0, 트리·기록 비움)")) {
          testChar = "olly";
          setSave(TS.resetSave(), "초기화했다");
        }
      }, "btn ghost"),
      button("캐릭터 모두 열기", () => setSave(TS.unlockAll(save), "모두 열었다")),
    ]),
    el("p", "small", "캐릭터 해금 (누르면 열기/잠그기, 몽글은 늘 열림. 잠가도 기록이 조건을 채우면 다시 열린다)"),
    chars,
    el("p", "small", "코인"),
    row([coinInput, button("지정", apply, "btn ghost"), button("+500", () => setSave(TS.addCoins(save, 500)), "btn ghost"), button("+5000", () => setSave(TS.addCoins(save, 5000)), "btn ghost")]),
    el("p", "small", `영구 강화 · ${CHAR_NAME[ch] ?? ch} 트리 ${Math.round(treeProgress(save, ch) * 100)}% (선행 조건이 모자란 노드는 읽을 때 버려진다)`),
    picks,
    row([button("모두 채우기", () => setSave(TS.fillTree(save, ch), `${CHAR_NAME[ch] ?? ch} 트리를 채웠다`)), button("비우기", () => setSave(TS.clearTree(save, ch), `${CHAR_NAME[ch] ?? ch} 트리를 비웠다`), "btn ghost")]),
    nodes,
    el("p", "small", "세이브 내보내기 / 가져오기"),
    area,
    row([
      button("가져오기", () => {
        const r = parseSave(area.value);
        if (!r.ok) {
          testNote = `가져오기 실패: ${r.error}`;
          renderTestSave();
          return;
        }
        setSave(r.save, `가져왔다${r.dropped.length > 0 ? ` (버려진 노드 ${r.dropped.length}개)` : ""}`);
      }, "btn ghost"),
      button("복사", () => {
        area.select();
        void navigator.clipboard?.writeText(area.value).catch(() => {});
        testNote = "복사했다 (안 되면 글 상자를 길게 눌러 복사)";
      }, "btn ghost"),
    ]),
    row([button("영구 강화 보기", () => renderMeta(ch), "btn ghost"), button("친구 고르기", () => renderSelect(), "btn ghost", "select"), button("돌아가기", () => renderTitle(), "btn ghost", "back")]),
  ]);
}

/** 시험 판 시작: n번째 스테이지부터 */
function devBegin(characterId: string, n: number): void {
  const endless = auto?.endless === true;
  n = Math.min(endless ? 99 : CAMPAIGN.length, Math.max(1, n));
  if (n > 1 && !DEV_BUILDS) return withDevBuilds(() => devBegin(characterId, n));
  startRun(characterId, true, { hard: auto?.hard || undefined, lock: auto?.lock, endless });
  if (!run) return;
  run.dev = true;
  if (n === 1) return;
  const carry = DEV_BUILDS?.[characterId]?.[String(Math.min(n, CAMPAIGN.length))];
  if (!carry) return;
  run.stageIndex = n - 1;
  run.carry = structuredClone(carry);
  beginStage();
  if (g) g.player.hp = g.player.maxHp;
}

/** 시험 진입로: 주소 끝이 #stage1 ~ #stage15 (또는 #stage15-cue처럼 캐릭터까지)이면 바로 시작한다 */
function devStart(): boolean {
  const m = /^#stage(\d{1,2})(?:-(\w+))?$/.exec(location.hash);
  if (!m) return false;
  const ch = m[2] && CHARACTERS[m[2]] ? m[2] : "olly";
  devBegin(ch, Number(m[1]));
  return true;
}
addEventListener("hashchange", () => {
  if (devStart()) return;
});

auto = parseAuto();
// 옛 세이브가 이미 채운 업적을 소급한다. 저장해 둔 것도 다시 알려, 스팀 없이 달성한 것이 다음에 올라가게 한다
if (!auto) {
  const r = grant(save);
  if (r.fresh.length > 0) {
    save = r.save;
    writeSave(store, save);
  }
  tellSteam(save.achieved);
}
if (auto && !auto.rec) devBegin(auto.character, auto.stage);
else if (auto) renderTitle();
else if (!devStart()) renderTitle();
requestAnimationFrame(frame);
