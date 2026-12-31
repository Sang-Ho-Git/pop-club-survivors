/**
 * 홍보 영상의 장면(SHOTS)과 편집표(CUTS).
 * 박자는 8분음표 단위(0.21초 = 12.6프레임)로 적는다. 첫 마디는 반 마디라, 마디의 첫 박은 4, 12, 20, 28 …이다. 한 마디 = 8박 = 1.68초.
 */
import * as M from "./menus.mjs";
export const frameAt = (steps) => Math.round(steps * 12.6);

const king = "const b=g.enemies.find(e=>e.rank==='boss'&&!e.dead);if(b)";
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
  yoyo: { cfg: { ch: "yoyo", stage: 9, seed: 1, weapons: two("yoyo") }, dpr: 2 },
  wave: { cfg: { ch: "wave", stage: 9, seed: 1, weapons: two("ripple_drop") }, dpr: 2 },
  clap: { cfg: { ch: "clap", stage: 9, seed: 1, weapons: ["hand_clap"] }, dpr: 2 },
  dark: { cfg: { ch: "olly", stage: 9, seed: 4, weapons: ["lasso"], commotion: "dark" }, dpr: 2 },
  moon: { cfg: { ch: "olly", stage: 10, seed: 3, weapons: ["lasso", "shockwave"], seek: 80, cue: [[1100, `${king}b.hp=b.maxHp*0.2`]] }, dpr: 2 },
  endless: { cfg: { ch: "twinkle", stage: 30, endless: 1, seed: 1, weapons: two("star_dust") }, dpr: 2 },
  storm: { cfg: { ch: "olly", stage: 13, seed: 21, weapons: ["lasso", "shockwave"] }, dpr: 2 },
  // 싸움 막바지: 대왕의 체력이 조금 남은 때부터. 마지막은 연쇄 ×3이 끝낸다. 보호막 안내 띠는 화면에서만 걷는다
  king: { cfg: { ch: "olly", stage: 15, seed: 17, weapons: ["lasso", "shockwave"], cue: [[2100, `${king}b.hp=b.maxHp*0.12`], [2190, `${king}{b.boss.shield=0;b.boss.groggy=4}`], [2130, "P.noBanner()"]] }, dpr: 2 },
  ending: M.ending,
};

const T = {
  ko: { logo: "../../assets/store/logo.png", rule: "같은 색 셋이면, 팡!", friends: "친구는 스무 명", wish: "스팀에서 찜하기" },
  en: { logo: "../../assets/store/en/library_logo.png", rule: "Three of a color? Pop!", friends: "Twenty friends to meet", wish: "Wishlist on Steam" },
};
/**
 * 편집표. at·hit의 둘째 칸은 박자, in·hit의 첫째 칸은 장면의 프레임. hit이면 그 프레임(팡이 터지는 순간)이 그 박자에 온다.
 * cam은 [컷 안의 프레임, 가운데 x, 가운데 y, 배율]: 이만큼 당겨 본다. cursor면 게임 마우스 모양(십자)을 되살린다
 */
export const CUTS = {
  main: (lang) => ({
    clips: [
      { shot: "open", at: 0, hit: [2415, 4] },
      { shot: "night", at: 11.75, in: 40 },
      { shot: "first", at: 20, hit: [882, 28], cam: [[0, 800, 530, 1.7], [95, 800, 545, 1.62], [150, 1000, 460, 1.5]], cursor: true },
      { shot: "newfriend", at: 36, hit: [72, 40], cam: [[0, 1000, 468, 2.6]] },
      { shot: "cushion", at: 44, hit: [3171, 52], cam: [[0, 664, 372, 1.45], [112, 664, 372, 1.45], [150, 960, 540, 1]], cursor: true },
      { shot: "select", at: 58, in: 22, cam: [[0, 660, 485, 1.75], [126, 1240, 485, 1.75]], cursor: true },
      { shot: "spark", at: 68, hit: [2483, 71], cam: [[0, 1080, 530, 1.32], [100, 1060, 530, 1.22]] },
      { shot: "sand", at: 76, hit: [2417, 80], cam: [[0, 800, 520, 1.4], [100, 780, 530, 1.32]] },
      { shot: "yoyo", at: 84, in: 1950, cam: [[0, 820, 500, 1.35]] },
      { shot: "wave", at: 88, hit: [2534, 91] },
      { shot: "clap", at: 96, in: 2690, cam: [[0, 1240, 590, 1.4]] },
      { shot: "dark", at: 100, hit: [5050, 108] },
      { shot: "moon", at: 115, in: 2203, cam: [[0, 740, 500, 1.4]] },
      { shot: "endless", at: 120, in: 630 },
      { shot: "storm", at: 124, in: 3794, cam: [[0, 1080, 530, 1.2]] },
      { shot: "king", at: 132, hit: [2329, 140], cam: [[0, 960, 540, 1], [40, 960, 540, 1], [98, 690, 520, 1.42], [146, 690, 520, 1.42], [172, 960, 540, 1]] },
      { shot: "ending", at: 148, in: 0 },
    ],
    end: 167,
    shades: [{ at: 58, to: 68, foot: 850, alpha: 1, fade: 1 }],
    texts: [
      { kind: "logo", img: T[lang].logo, w: 1000, x: 960, y: 440, at: 12, to: 20 },
      { kind: "line", text: T[lang].rule, x: 520, y: 930, size: 88, at: 23, to: 35.5 },
      { kind: "line", text: T[lang].friends, x: 960, y: 985, size: 88, at: 59, to: 68 },
      { kind: "logo", img: T[lang].logo, w: 940, x: 960, y: 320, at: 152, to: 167, stay: true },
      { kind: "pill", text: T[lang].wish, x: 960, y: 610, size: 50, pad: "14px 50px", at: 157, to: 167, stay: true },
    ],
    music: {
      start: -4 * 0.21, gain: 0.46, end: 152,
      bars: ["r", "xBKctM", "xhp", "h", "h", "hr", "aBkt", "xaBkct", "aBkct", "BKctm", "BKctm2", "BKctM", "BKctM2r", "xpk", "pbkr", "xBKctM", "BKctM2", "Kbtr", "-", "pR", "hpbm", "p"],
      chords: [3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 0, 3, 0, 1, 0, 0, 0],
      ducks: [[4, 0.35, 0.5], [140, 0.9, 0.9]],
    },
  }),
  /** 15초 컷: 한 방 → 규칙 → 친구 둘 → 대왕 → 로고 */
  short: (lang) => ({
    clips: [
      { shot: "open", at: 0, hit: [2415, 4] },
      { shot: "first", at: 11.75, hit: [882, 20], cam: [[0, 800, 530, 1.7], [95, 800, 545, 1.62], [150, 1000, 460, 1.5]], cursor: true },
      { shot: "spark", at: 28, hit: [2483, 31], cam: [[0, 1080, 530, 1.32], [100, 1060, 530, 1.22]] },
      { shot: "yoyo", at: 36, in: 1950, cam: [[0, 820, 500, 1.35]] },
      { shot: "wave", at: 39, hit: [2534, 40] },
      { shot: "king", at: 44, hit: [2329, 52], cam: [[0, 960, 540, 1], [40, 960, 540, 1], [98, 690, 520, 1.42], [146, 690, 520, 1.42], [172, 960, 540, 1]] },
      { shot: "ending", at: 60, in: 34 },
    ],
    end: 71,
    texts: [
      { kind: "line", text: T[lang].rule, x: 520, y: 930, size: 88, at: 15, to: 27.5 },
      { kind: "logo", img: T[lang].logo, w: 940, x: 960, y: 320, at: 62, to: 71, stay: true },
      { kind: "pill", text: T[lang].wish, x: 960, y: 610, size: 50, pad: "14px 50px", at: 64, to: 71, stay: true },
    ],
    music: {
      start: -4 * 0.21, gain: 0.46, end: 62,
      bars: ["r", "xBKctM", "h", "hr", "xBKctM", "BKctM2", "Kbtr", "-", "hpbm"],
      chords: [3, 0, 1, 3, 0, 1, 3, 0, 0],
      ducks: [[4, 0.35, 0.5], [52, 0.9, 0.9]],
    },
  }),
};
