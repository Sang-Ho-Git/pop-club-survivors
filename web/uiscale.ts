/** 메뉴·HUD의 자동 배율 (설정 '글자·메뉴 크기: 자동'). 1280×720에서 1이고 화면이 크면 키운다 */
export const UI_BASE = { w: 1280, h: 720 };
/** PC의 작은 창에서 내려가는 바닥: 데스크톱 최소 창(안쪽 960×540)에서 720p 배치가 그대로 들고, 12px 글이 9px로 남는다 */
export const UI_MIN = 0.75;

/**
 * 마우스를 쓰는 가로 화면(폭 900·높이 480 이상)은 창이 작으면 1보다 줄인다: 줄이지 않으면 최소 창과 4:3에서
 * 제목·설정·일시정지가 넘치고 영어 글이 잘렸다. 손가락 화면(휴대폰·태블릿)과 좁은 창은 1 아래로 내리지 않는다 (글이 너무 작아진다).
 */
export function autoUiScale(w: number, h: number, coarse: boolean): number {
  const fit = Math.min(h / UI_BASE.h, w / UI_BASE.w);
  const floor = !coarse && w >= 900 && h >= 480 && w > h ? UI_MIN : 1;
  return Math.max(floor, Math.min(3, fit));
}

/** 설정 창의 한 줄(그림·이름·단추)이 옆으로 잘리지 않는 가장 좁은 안쪽 폭 (배율을 나눈 뒤의 px) */
export const UI_NARROW = 768;

/**
 * 손으로 고른 배율. PC의 가로 창에서는 옆으로 잘리지 않는 데까지만 키운다: 1280×720에서 200%를 고르면
 * 설정의 오른쪽 단추가 모두 화면 밖으로 나가, 마우스로는 크기를 되돌릴 수도 없었다.
 */
export function chosenUiScale(pref: number, w: number, h: number, coarse: boolean): number {
  if (coarse || w < 900 || w <= h) return pref;
  return Math.min(pref, Math.max(autoUiScale(w, h, coarse), w / UI_NARROW));
}
