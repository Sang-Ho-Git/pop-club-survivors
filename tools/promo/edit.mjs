/**
 * 홍보 영상의 장면(SHOTS)과 편집표(CUTS).
 * 박자는 8분음표 단위(0.21초 = 12.6프레임)로 적는다. 첫 마디는 반 마디라, 마디의 첫 박은 4, 12, 20, 28 …이다. 한 마디 = 8박 = 1.68초.
 */
import * as M from "./menus.mjs";
export const frameAt = (steps) => Math.round(steps * 12.6);

const two = (w) => [w, "shockwave"];
/** 찍을 판. 프레임 번호는 판을 시작한 때부터다 (tools/promo/find.mjs로 찾아 눈으로 골랐다) */
export const SHOTS = {
  open: { cfg: { ch: "olly", stage: 8, seed: 23, weapons: ["lasso"], hard: 1 }, dpr: 2 },
  night: M.night,
  first: { cfg: { ch: "olly", stage: 1, seed: 187, cushion: 0.4, planAt: 80, roam: 1 }, dpr: 2 },
  newfriend: { ...M.newfriend, dpr: 2 },
  cushion: { cfg: { ch: "cue", stage: 3, seed: 4, weapons: ["kick"], cushion: 3 }, dpr: 2 },
  select: { ...M.select, dpr: 2 },
  spark: { cfg: { ch: "spark", stage: 12, seed: 1, weapons: two("spark_wire") }, dpr: 2 },
  sand: { cfg: { ch: "sand", stage: 6, seed: 1, weapons: two("hour_glass") }, dpr: 2 },
  stack: { cfg: { ch: "stack", stage: 6, seed: 1, weapons: two("piggy_bank") }, dpr: 2 },
  yoyo: { cfg: { ch: "yoyo", stage: 9, seed: 1, weapons: two("yoyo") }, dpr: 2 },
  wave: { cfg: { ch: "wave", stage: 9, seed: 1, weapons: two("ripple_drop") }, dpr: 2 },
  clap: { cfg: { ch: "clap", stage: 12, seed: 1, weapons: ["hand_clap"] }, dpr: 2 },
  dark: { cfg: { ch: "olly", stage: 9, seed: 4, weapons: ["lasso"], commotion: "dark" }, dpr: 2 },
  moon: { cfg: { ch: "olly", stage: 10, seed: 14, weapons: ["lasso", "shockwave"] }, dpr: 2 },
  endless: { cfg: { ch: "twinkle", stage: 30, endless: 1, seed: 1, weapons: two("star_dust") }, dpr: 2 },
  storm: { cfg: { ch: "olly", stage: 13, seed: 21, weapons: ["lasso", "shockwave"] }, dpr: 2 },
  // 대장 둘은 처음부터 끝까지 실제로 싸운 판이다 (대왕은 107초를 싸워 쿠션 연쇄로 쓰러뜨린다)
  king: { cfg: { ch: "olly", stage: 15, seed: 13, cushion: 2.5 }, dpr: 2 },
  ending: M.ending,
};

const T = {
  ko: { logo: "../../assets/store/logo.png", rule: "같은 색 셋이 모이면, 팡!", friends: "친구는 스무 명", wish: "스팀에서 찜하기" },
  en: { logo: "../../assets/store/en/library_logo.png", rule: "Three of a color go POP!", friends: "Twenty friends to meet", wish: "Wishlist on Steam" },
};
/**
 * 편집표. at·hit의 둘째 칸은 박자, in·hit의 첫째 칸은 장면의 프레임. hit이면 그 프레임(팡이 터지는 순간)이 그 박자에 온다.
 * cam은 [컷 안의 프레임, 가운데 x, 가운데 y, 배율]: 이만큼 당겨 본다. cursor면 게임 마우스 모양(십자)을 되살린다
 */
/** 대왕이 터진 빛이 그대로 아침이 된다: 컷 앞뒤로 하얗게 번졌다 걷힌다 */
const white = (at) => ({ at: at - 0.6, to: at + 2.2, color: "#fff9ec", alpha: 1, fade: 8, out: 27 });
export const CUTS = {
  main: (lang) => ({
    clips: [
      { shot: "open", at: 0, hit: [2415, 4] },
      { shot: "night", at: 11.75, in: 40 },
      { shot: "first", at: 20, hit: [882, 28], cam: [[0, 705, 585, 1.7], [98, 720, 590, 1.7], [152, 1000, 460, 1.5]], cursor: true },
      // 뒤집히는 순간의 번쩍임에 초록 모자가 하늘색으로 타 보이는 몇 프레임은 덜어낸다. 코인을 다 센 순간 알약이 한 칸 비는 두 프레임도
      { shot: "newfriend", at: 36, segs: [[13, 51, 1], [53, 65, 1], [74, 130, 1]], cam: [[0, lang === "en" ? 855 : 805, 531, 2.24]] },
      // 공이 벽과 벽 사이를 튕기는 동안(0.6초)만 반 빠르기로: 길이 눈에 들어온다
      { shot: "cushion", at: 44, segs: [[3108, 3134, 1], [3134, 3172, 0.5], [3172, 3260, 1]], cam: [[0, 700, 388, 1.8], [24, 690, 358, 2], [106, 690, 358, 2], [140, 900, 531, 1.22], [176, 900, 534, 1.22]], cursor: true },
      { shot: "select", at: 58, in: 20, cam: [[0, 860, 567, 1.75], [76, 1040, 567, 1.75]], cursor: true },
      { shot: "stack", at: 64, in: 3431, cam: [[0, 640, 520, 1.3]] },
      { shot: "spark", at: 68, hit: [2483, 71], cam: [[0, 1080, 530, 1.32], [100, 1060, 530, 1.22]] },
      { shot: "sand", at: 76, hit: [2417, 80], cam: [[0, 800, 520, 1.4], [100, 780, 530, 1.32]] },
      { shot: "yoyo", at: 84, in: 1950, cam: [[0, 820, 500, 1.35]] },
      { shot: "wave", at: 88, hit: [2534, 91] },
      { shot: "clap", at: 96, in: 2900, cam: [[0, 1040, 560, 1.5]] },
      { shot: "dark", at: 100, hit: [5050, 108] },
      { shot: "moon", at: 115, in: 6112 },
      { shot: "endless", at: 120, in: 630 },
      { shot: "storm", at: 124, in: 3794, cam: [[0, 1080, 545, 1.2]] },
      { shot: "king", at: 132, hit: [7776, 140], cam: [[0, 960, 540, 1], [34, 960, 540, 1], [98, 950, 515, 1.4], [148, 950, 515, 1.4], [172, 960, 540, 1]] },
      // 237프레임부터는 완주 결과 창이 뜬다: 그 앞에서 끝낸다
      { shot: "ending", at: 146, in: 22, cam: [[0, 960, 680, 1.35], [30, 960, 680, 1.35], [115, 960, 580, 1.06]] },
    ],
    end: 163,
    shades: [{ at: 58, to: 64, foot: 748, soft: 30, alpha: 1, fade: 1 }, white(146)],
    texts: [
      { kind: "logo", img: T[lang].logo, w: 1080, x: 960, y: 450, at: 12, to: 20 },
      { kind: "line", text: T[lang].rule, x: 620, y: 945, size: 104, at: 23, to: 35.5 },
      { kind: "line", text: T[lang].friends, x: 960, y: 922, size: 120, at: 58.4, to: 64 },
      { kind: "logo", img: T[lang].logo, w: 1100, x: 960, y: 292, at: 150, to: 163, stay: true },
      { kind: "line", text: T[lang].wish, x: 960, y: 612, size: 120, at: 154, to: 163, stay: true },
    ],
    music: {
      start: -4 * 0.21, gain: 0.4, end: 150,
      // 마디 첫 박은 4, 12, 20 …. 구간마다 반주가 다르다: 표는 콘티 문서의 '음악이 바뀌는 자리'
      bars: ["r", "xaBKctzM", "hpb", "hq", "hbzq", "hjr", "zkjb", "xaBKctz", "jWCt", "aBKctm", "jWHn2", "ABKctzM2", "zWCnr", "pohq", "pbkr", "GFtzm", "GKDctAM2", "GDpFr", "-", "p", "E", "p"],
      chords: [3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 1, 2, 1, 4, 1, 0, 0, 1, 0],
      muffle: [[100.5, 108, 700]],
      ducks: [[4, 0.35, 0.5], [140, 0.9, 0.9]],
      fx: [[11.75, "whoosh", 0.8], [12, "plop", 0.9], [12.6, "spark", 0.7], [36, "whoosh", 0.5], [40, "spark", 0.9], [58, "whoosh", 0.6], [100, "boom", 0.8], [116, "whoosh", 0.5], [146, "whoosh", 0.5], [146, "rise", 1]],
    },
  }),
  /** 15초 컷: 한 방 → 규칙 → 친구 둘 → 대왕 → 로고 */
  short: (lang) => ({
    clips: [
      { shot: "open", at: 0, hit: [2415, 4] },
      { shot: "first", at: 11.75, hit: [882, 20], cam: [[0, 705, 585, 1.7], [98, 720, 590, 1.7], [152, 1000, 460, 1.5]], cursor: true },
      { shot: "spark", at: 28, hit: [2483, 31], cam: [[0, 1080, 530, 1.32], [100, 1060, 530, 1.22]] },
      { shot: "yoyo", at: 36, in: 1950, cam: [[0, 820, 500, 1.35]] },
      { shot: "wave", at: 39, hit: [2534, 40] },
      { shot: "king", at: 44, hit: [7776, 52], cam: [[0, 960, 540, 1], [34, 960, 540, 1], [98, 950, 515, 1.4], [148, 950, 515, 1.4], [172, 960, 540, 1]] },
      { shot: "ending", at: 58, in: 46, cam: [[0, 960, 680, 1.35], [12, 960, 680, 1.35], [70, 960, 580, 1.06]] },
    ],
    end: 69,
    shades: [white(58)],
    texts: [
      { kind: "line", text: T[lang].rule, x: 620, y: 945, size: 104, at: 15, to: 27.5 },
      { kind: "logo", img: T[lang].logo, w: 1100, x: 960, y: 292, at: 60, to: 69, stay: true },
      { kind: "line", text: T[lang].wish, x: 960, y: 612, size: 120, at: 62, to: 69, stay: true },
    ],
    music: {
      start: -4 * 0.21, gain: 0.4, end: 60,
      bars: ["r", "xaBKctzM", "hbq", "hbzqr", "aBKctM", "jWHAn2", "GDptFr", "-", "hp"],
      chords: [3, 0, 1, 3, 0, 2, 1, 0, 0],
      ducks: [[4, 0.35, 0.5], [52, 0.9, 0.9]],
      fx: [[11.75, "whoosh", 0.8], [36, "whoosh", 0.5], [58, "whoosh", 0.6]],
    },
  }),
};
