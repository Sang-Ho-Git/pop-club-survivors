/**
 * 느린 PC를 위한 화질 단계 (화면 전용, 시뮬에는 영향 없음).
 * 1) 판 중 프레임 간격 중앙값이 20ms를 넘으면 그리기 해상도를 낮춘다.
 * 2) 설정이 '자동'이고 해상도 바닥에서도 22.2ms(45fps)를 넘으면 효과를 줄인다.
 * 3) 17.5ms 안(60fps)이고 늦은 프레임이 열에 하나 이하인 상태가 5초 넘게 이어지면 한 단계씩 되돌린다 (효과 먼저, 그다음 해상도).
 *    같은 단계에서 두 번 느렸으면 그 판에서는 다시 올리지 않는다 (오르내림 반복 방지).
 * 새 판을 시작하면 처음 단계부터 다시 잰다.
 * 설정 '효과 줄이기': 자동(기본) · 켜짐 · 꺼짐. 꺼짐이면 효과를 줄이지 않고 해상도도 1 아래로 내리지 않는다.
 */
export type FxMode = "auto" | "on" | "off";
export const FX_MODES: FxMode[] = ["auto", "on", "off"];
export const FX_LABEL: Record<FxMode, string> = { auto: "자동", on: "켜짐", off: "꺼짐" };

/** 느린 PC에서 내려갈 수 있는 가장 낮은 해상도 (1920×1080이면 1152×648) */
export const MIN_SCALE = 0.6;
const SLOW_MS = 20;
/** 해상도 바닥에서도 45fps에 못 미치면 효과를 줄인다 */
const VERY_SLOW_MS = 22.2;
const FAST_MS = 17.5;
const WINDOW = 60;
/** 되돌리려면 늦은 프레임이 이 비율을 넘지 않아야 한다 */
const LATE_FRAC = 0.1;
/** 되돌리기 전에 빨라야 하는 시간 (ms) */
export const RECOVER_MS = 5000;
/** 이보다 긴 간격은 튄 값 (창 전환·불러오기)이라 재지 않는다 */
export const SPIKE_MS = 250;
/** 창으로 돌아온 직후는 재지 않는다 (ms) */
export const SETTLE_MS = 1000;

export interface Quality {
  scale: number;
  /** 자동 단계가 효과를 줄였는가 */
  autoLow: boolean;
  gaps: number[];
  /** 빠른 상태가 이어진 시간 (ms) */
  good: number;
  /** 단계마다 느렸던 횟수 (키: 해상도 값 또는 "fx") */
  fails: Record<string, number>;
}

export function newQuality(scale: number): Quality {
  return { scale, autoLow: false, gaps: [], good: 0, fails: {} };
}

export function floorScale(mode: FxMode): number {
  return mode === "off" ? 1 : MIN_SCALE;
}

export function lowEffects(q: Quality, mode: FxMode): boolean {
  return mode === "on" || (mode === "auto" && q.autoLow);
}

/**
 * 이 프레임 간격을 느림 판정에 넣을지. 판이 실제로 돌고(일시정지·카드·메뉴 아님), 창에 초점이 있고,
 * 돌아온 지 1초가 지났고, 튄 값이 아닐 때만. (초점 없는 창은 30fps로 묶일 수 있어 느림이 아니다)
 */
export function measurable(s: { gap: number; playing: boolean; focused: boolean; sinceReturn: number }): boolean {
  return s.playing && s.focused && s.sinceReturn >= SETTLE_MS && s.gap <= SPIKE_MS;
}

const round = (x: number): number => Math.round(x * 100) / 100;
const down = (scale: number, floor: number): number => round(Math.max(floor, scale - (scale > 1 ? 0.25 : 0.2)));
const up = (scale: number, max: number): number => round(Math.min(max, scale + (scale < 1 ? 0.2 : 0.25)));

/**
 * 화면의 갱신 간격. 절전 모드의 30Hz나 50Hz 화면은 아무리 빨라도 간격이 33·20ms라, 그대로 재면 늘 '느림'이 된다.
 * 메뉴까지 모든 프레임에서 1초마다 가장 짧은 간격을 모아, 최근 1분의 최솟값을 화면 간격으로 본다.
 */
export interface Refresh {
  mins: number[];
  cur: number;
  t: number;
}
export const newRefresh = (): Refresh => ({ mins: [], cur: Infinity, t: 0 });
export function observeGap(r: Refresh, gap: number): void {
  if (gap < 3 || gap > SPIKE_MS) return;
  r.cur = Math.min(r.cur, gap);
  r.t += gap;
  if (r.t < 1000) return;
  r.mins.push(r.cur);
  if (r.mins.length > 60) r.mins.shift();
  r.cur = Infinity;
  r.t = 0;
}
export const refreshMs = (r: Refresh): number => (r.mins.length ? Math.min(...r.mins, r.cur) : 1000 / 60);

/** 화면 간격이 55Hz~28Hz 사이로 묶여 있으면 문턱을 그 간격에 맞춰 올린다. 그 밖(60Hz 이상, 아주 느린 기기)은 그대로 */
function limits(base: number): { slow: number; verySlow: number; fast: number } {
  if (base <= 18 || base > 36) return { slow: SLOW_MS, verySlow: VERY_SLOW_MS, fast: FAST_MS };
  return { slow: base * 1.2, verySlow: base * 1.25, fast: base * 1.05 };
}

/** 프레임 간격 하나를 넣는다. 해상도나 효과 단계가 바뀌었으면 true. base는 화면 갱신 간격 (refreshMs) */
export function adapt(q: Quality, gap: number, mode: FxMode, maxScale: number, base = 1000 / 60): boolean {
  if (gap > SPIKE_MS) return false;
  q.gaps.push(gap);
  const sum = q.gaps.reduce((a, b) => a + b, 0);
  // 아주 느린 기기는 60프레임이 몇 초라 1.5초치가 차면 바로 판단한다
  if (q.gaps.length < WINDOW && !(q.gaps.length >= 15 && sum > 1500)) return false;
  const median = [...q.gaps].sort((a, b) => a - b)[q.gaps.length >> 1]!;
  const limit = limits(base);
  // 중앙값은 60fps여도 열에 하나 넘게 프레임을 놓치면 빠른 게 아니다 (평균 45fps인데 되돌렸다가 다시 느려지던 것)
  const smooth = q.gaps.filter((g) => g > limit.fast * 1.4).length <= q.gaps.length * LATE_FRAC;
  q.gaps = [];
  const floor = Math.min(floorScale(mode), maxScale);
  const failed = (k: string | number): void => {
    q.fails[k] = (q.fails[k] ?? 0) + 1;
  };
  if (median > limit.slow && q.scale > floor) {
    failed(q.scale);
    q.scale = down(q.scale, floor);
    q.good = 0;
    return true;
  }
  if (median > limit.verySlow && mode === "auto" && !q.autoLow) {
    failed("fx");
    q.autoLow = true;
    q.good = 0;
    return true;
  }
  if (median > limit.fast || !smooth) {
    q.good = 0;
    return false;
  }
  q.good += sum;
  if (q.good < RECOVER_MS) return false;
  q.good = 0;
  if (q.autoLow && (q.fails.fx ?? 0) < 2) {
    q.autoLow = false;
    return true;
  }
  const next = up(q.scale, maxScale);
  if (next > q.scale && (q.fails[next] ?? 0) < 2) {
    q.scale = next;
    return true;
  }
  return false;
}

/** 한 프레임에 흘려보내는 시간(초)의 상한: 가려졌던 창이 돌아온 첫 프레임에 게임이 건너뛰지 않게 */
export const MAX_FRAME_DT = 0.1;
export const frameDt = (now: number, last: number): number => Math.min(MAX_FRAME_DT, Math.max(0, (now - last) / 1000));

/* ── 그리기 값 (시험할 수 있게 여기에 둔다) ── */

/**
 * 미리 그려 두는 바닥의 배율. 650만 픽셀까지는 화면 배율 그대로(1:1 복사는 늘려 붙이기보다 세 배쯤 싸고 더 또렷하다.
 * 1920×1080은 629만이라 600만 상한에 걸려 매 프레임 0.976배로 늘리고 있었다), 그보다 크면 600만 픽셀로.
 */
export const backdropScale = (aw: number, ah: number, scale: number): number => (aw * ah * scale * scale <= 6_500_000 ? scale : Math.sqrt(6_000_000 / (aw * ah)));

/** 바닥에서 옮겨 올 자리. 1:1이면 원본 좌표도 정수로 맞춘다 (소수면 픽셀마다 섞어 다시 느려진다) */
export function floorBlit(ax: number, ay: number, dx: number, dy: number, dw: number, dh: number, k: number, sw = Infinity, sh = Infinity): [number, number, number, number] {
  // 반올림이 겹치면 원본 끝을 1px 넘을 수 있다: 넘친 만큼 브라우저가 목적지를 잘라 틈이 생기므로 안으로 민다
  if (Math.abs(k - 1) < 1e-6) return [Math.max(0, Math.min(sw - dw, Math.round(dx - ax))), Math.max(0, Math.min(sh - dh, Math.round(dy - ay))), dw, dh];
  return [(dx - ax) * k, (dy - ay) * k, dw * k, dh * k];
}

export type Rect = [x: number, y: number, w: number, h: number];

/**
 * 안개를 나눠 칠하기: 원 바깥 네모 밖은 단색, 네모 안은 그러데이션, 한가운데(안쪽 원에 들어가는 네모)는 아예 칠하지 않는다.
 * 전체를 그러데이션으로 칠한 것과 같은 그림이다. 경계는 정수라 이음매가 없다.
 */
export function fogRects(px: number, py: number, outer: number, inner: number, cw: number, ch: number): { solid: Rect[]; shade: Rect[] } {
  const cx = (v: number): number => Math.min(cw, Math.max(0, v));
  const cy = (v: number): number => Math.min(ch, Math.max(0, v));
  const x0 = cx(Math.floor(px - outer));
  const x1 = cx(Math.ceil(px + outer));
  const y0 = cy(Math.floor(py - outer));
  const y1 = cy(Math.ceil(py + outer));
  const half = Math.floor(inner / Math.SQRT2);
  const l = Math.min(x1, Math.max(x0, Math.ceil(px - half)));
  const r = Math.min(x1, Math.max(l, Math.floor(px + half)));
  const u = Math.min(y1, Math.max(y0, Math.ceil(py - half)));
  const d = Math.min(y1, Math.max(u, Math.floor(py + half)));
  const some = (list: Rect[]): Rect[] => list.filter(([, , w, h]) => w > 0 && h > 0);
  return {
    solid: some([[0, 0, cw, y0], [0, y1, cw, ch - y1], [0, y0, x0, y1 - y0], [x1, y0, cw - x1, y1 - y0]]),
    shade: some([[x0, y0, x1 - x0, u - y0], [x0, d, x1 - x0, y1 - d], [x0, u, l - x0, d - u], [r, u, x1 - r, d - u]]),
  };
}

/**
 * 반투명 단색을 차례로 덮은 것과 같은 한 번의 칠. 안개의 솜구름 테 바깥은 겹이 모두 고른 색이라,
 * 화면 크기로 세 번 섞던 것을 한 번으로 줄인다 (소프트웨어 그리기에서 안개 스테이지가 가장 느렸다).
 */
export function flatten(layers: readonly (readonly [number, number, number, number])[]): [number, number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let through = 1;
  for (const [lr, lg, lb, a] of layers) {
    r = lr * a + r * (1 - a);
    g = lg * a + g * (1 - a);
    b = lb * a + b * (1 - a);
    through *= 1 - a;
  }
  const a = 1 - through;
  return a > 0 ? [r / a, g / a, b / a, a] : [0, 0, 0, 0];
}
