/** 이야기 영상의 화면: 컷을 차례로 잇고, 자막을 얹고, 프레임과 소리를 내준다 */
import { setLight, setAir, W, H, INK, E, kf, clamp, bakeAll } from "./kit.js";
import { SHOTS_A } from "./shots-a.js";
import { SHOTS_B } from "./shots-b.js";
import { setLogo, SHOTS_C } from "./shots-c.js";
import { mixdown } from "./score.js";

const FULL = [...SHOTS_A, ...SHOTS_B, ...SHOTS_C];
/** 컷을 이어 붙여 시각을 매긴다 */
function lay(list) {
  let at = 0;
  for (const s of list) {
    // skip: 컷의 앞을 잘라 낸 만큼. 컷 안의 시각 u는 잘라 내기 전 그대로다
    // warp: [[내보내는 시각, 컷 안의 시각], …] 컷의 일부를 빠르게 또는 머물게 한다
    s.warp ??= [[0, s.skip ?? 0], [s.end - (s.skip ?? 0), s.end]];
    s.dur = s.warp.at(-1)[0];
    s.inner = (o) => kf(o, s.warp.map(([a, b]) => [a, b, E.lin]));
    s.outer = (u) => kf(u, s.warp.map(([a, b]) => [b, a, E.lin]));
    [s.skip, s.end] = [s.warp[0][1], s.warp.at(-1)[1]];
    s.at = at;
    at += s.dur;
  }
  return { shots: list, secs: at };
}
/** 15초판: 모은다 → 휩쓸린다 → 모아 놓았다 → 팡 → 로고. [컷, 앞, 뒤, 자막] */
const part = (name, from, to, caps = [], warp = null) => ({ name, draw: FULL.find((s) => s.name === name).draw, cues: FULL.find((s) => s.name === name).cues, caps, day: FULL.find((s) => s.name === name).day, warp: warp ?? [[0, from], [to - from, to]] });
const brief = () => [
  part("1 밤 언덕", 3.18, 6.29, [[3.2, 6.1, { ko: ["짝꿍은 같은 색만 보면 모은다."], en: ["Buddy gathers matching colors."] }]]),
  part("3 떼", 0.95, 2.0, [[1.0, 2.0, { ko: ["떼가 와도."], en: ["Even in a stampede."] }]]),
  part("3 떼", 2.66, 4.3),
  part("8 무지개 대왕", 3.42, 4.12),
  part("8 무지개 대왕", 5.95, 6.95),
  part("8 무지개 대왕", 7.86, 9.7, [[8.55, 9.66, { ko: ["밤새 모았다."], en: ["All night long."] }]]),
  part("9 공 하나", 1.12, 3.95, [], [[0, 1.12], [0.55, 1.67], [0.85, 2.3], [2.5, 3.95]]),
  part("9 공 하나", 4.86, 5.3),
  part("11 팡", 0, 3.25, FULL.at(-1).caps, [[0, 0], [2.72, 3.25]]),
];
let { shots: SHOTS, secs: LENGTH } = lay(FULL);
export const setCut = (short) => {
  if (short) ({ shots: SHOTS, secs: LENGTH } = lay(brief()));
  return LENGTH;
};
let lang = "ko";
let cv;
let ctx;
let scale = 1;
/** 표지 그림을 뽑을 때는 자막을 뺀다 */
let bare = false;
export const setBare = () => (bare = true);
export async function init({ art, logo, lang: l, scale: k }) {
  lang = l;
  scale = k;
  await document.fonts.load("50px Jua", "가A");
  await document.fonts.load("50px Bagel", "가A");
  await document.fonts.ready;
  await bakeAll(art);
  const img = new Image();
  img.src = logo;
  await img.decode();
  setLogo(img, l);
  cv = document.getElementById("c");
  cv.width = W * k;
  cv.height = H * k;
  ctx = cv.getContext("2d", { alpha: false });
}
function caption(u, c) {
  const [from, to] = c;
  if (u < from || u > to) return;
  const parts = c[2][lang].map((p) => (Array.isArray(p) ? p : [0, p]));
  ctx.save();
  const px = c[4] ?? 74;
  ctx.font = `${px}px Jua`;
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  const widths = parts.map((p) => ctx.measureText(p[1]).width);
  let x = W / 2 - widths.reduce((a, b) => a + b, 0) / 2;
  const out = clamp((to - u) / 0.2);
  parts.forEach(([wait, text], i) => {
    const k = clamp((u - from - wait) / 0.26);
    if (k > 0) {
      ctx.globalAlpha = clamp(k * 2) * out;
      const y = c[3] ?? 1012;
      const dy = (1 - E.back(k)) * 22;
      ctx.strokeStyle = INK;
      ctx.lineWidth = px * 0.32;
      ctx.strokeText(text, x, y + dy);
      ctx.fillStyle = "#fff8e7";
      ctx.fillText(text, x, y + dy);
    }
    x += widths[i];
  });
  ctx.restore();
}
export function draw(t) {
  const s = SHOTS.findLast((q) => t >= q.at - 1e-6) ?? SHOTS[0];
  const u = s.inner(t - s.at);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  setLight(s.day ? "day" : "night");
  setAir(t, t - s.at);
  ctx.save();
  s.draw(ctx, u, t);
  ctx.restore();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  if (!bare) for (const c of s.caps ?? []) caption(u, c);
}
const b64 = (buf) => {
  const a = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
  return btoa(s);
};
export function frame(t, type, q) {
  draw(t);
  return cv.toDataURL(type, q).split(",")[1];
}
export function sheet(from, to, step, cols, w) {
  const n = Math.floor((Math.min(to, LENGTH - 1e-3) - from) / step + 1e-6) + 1;
  const h = Math.round((w * 9) / 16);
  const o = document.createElement("canvas");
  o.width = cols * w;
  o.height = Math.ceil(n / cols) * h;
  const x = o.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.font = "bold 18px sans-serif";
  for (let i = 0; i < n; i++) {
    const t = from + i * step;
    if (t >= LENGTH) break;
    draw(t);
    const [px, py] = [(i % cols) * w, Math.floor(i / cols) * h];
    x.drawImage(cv, px, py, w - 3, h - 3);
    const s = SHOTS.findLast((q) => t >= q.at - 1e-6);
    x.fillStyle = "#000";
    x.fillRect(px, py, 150, 22);
    x.fillStyle = "#fff";
    x.fillText(`${t.toFixed(2)} ${s.name} ${s.inner(t - s.at).toFixed(1)}`, px + 4, py + 17);
  }
  return o.toDataURL("image/jpeg", 0.88).split(",")[1];
}
export const table = () => SHOTS.map((s) => `${s.name}\t${s.at.toFixed(2)}\t${s.dur.toFixed(2)}`).join("\n") + `\n끝\t${LENGTH.toFixed(2)}`;
export const sound = async (game) => b64(await mixdown(SHOTS, LENGTH, game, SHOTS !== FULL));

/** 움직임 재기: 프레임마다 인물의 자리. 그리는 크기는 작아도 자리는 1080p 기준 */
export function motion(from, to, fps) {
  const out = [];
  for (let i = Math.round(from * fps); i < Math.round(to * fps); i++) {
    globalThis.__log = [];
    draw(i / fps);
    const s = SHOTS.findLast((q) => i / fps >= q.at - 1e-6);
    out.push([i, s.name, globalThis.__log.map((r) => [r[0], r[1] / scale, r[2] / scale, r[3], r[4], r[5]].map((v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)))]);
  }
  globalThis.__log = null;
  return out;
}

/** 새 소리(tools/story/sound)가 읽는 시각표: 컷과 warp, 효과음의 때와 인자 */
export const timing = () => {
  const cues = [];
  for (const s of SHOTS) for (const [u, name, ...args] of s.cues ?? []) if (u >= s.skip - 0.05 && u < s.end) cues.push([Math.max(0, s.at + s.outer(u)), name, args, s.name]);
  return JSON.stringify({ secs: LENGTH, short: SHOTS !== FULL, cuts: SHOTS.map((s) => ({ name: s.name, at: s.at, warp: s.warp })), cues });
};
/** 소리의 악보: 음표·효과음·컷 경계 (소리 그림과 화음 점검에 쓴다) */
export async function sheetmusic(game) {
  const log = { notes: [], tones: [], cues: [], at: "" };
  await mixdown(SHOTS, LENGTH, game, SHOTS !== FULL, log);
  return JSON.stringify({ ...log, cuts: SHOTS.map((s) => [s.at, s.name]), secs: LENGTH });
}
/** 소리 그림: 멜 스펙트로그램(png) 위에 컷 경계와 효과음, 아래에 음표 */
export async function soundmap(png, score, melTop) {
  await document.fonts.load("20px Jua", "가");
  const img = new Image();
  img.src = png;
  await img.decode();
  const [L, T, SW, SH] = [70, 190, 3000, 520];
  const c = document.createElement("canvas");
  c.width = L + SW + 30;
  c.height = T + SH + 420;
  const x = c.getContext("2d");
  x.fillStyle = "#120c30";
  x.fillRect(0, 0, c.width, c.height);
  const X = (t) => L + (t / score.secs) * SW;
  x.drawImage(img, L, T, SW, SH);
  x.font = "18px Jua";
  x.fillStyle = "#d9d2ff";
  x.textAlign = "right";
  const mel = (f) => 2595 * Math.log10(1 + f / 700);
  for (const f of [100, 250, 500, 1000, 2000, 4000, 8000]) x.fillText(f < 1000 ? `${f}` : `${f / 1000}k`, L - 8, T + SH - (mel(f) / mel(melTop)) * SH + 6);
  // 효과음: 이름을 비스듬히. 촘촘한 것은 점만
  x.textAlign = "left";
  let last = -99;
  for (const [t, name] of [...score.cues].sort((a, b) => a[0] - b[0])) {
    x.fillStyle = "#ffe14d";
    x.fillRect(X(t) - 1, T - 10, 2, 10);
    if (X(t) - last < 15) continue;
    last = X(t);
    x.save();
    x.translate(X(t), T - 14);
    x.rotate(-1.05);
    x.font = "15px Jua";
    x.fillText(name, 0, 0);
    x.restore();
  }
  for (const [t, name] of score.cuts) {
    x.fillStyle = "#7ee8ff";
    x.fillRect(X(t) - 1, 34, 2, c.height - 70);
    x.font = "20px Jua";
    x.fillText(name, X(t) + 5, 30);
  }
  // 음표: 피아노 롤
  const top = T + SH + 30;
  const [lo, hi] = [-27, 43];
  const Y = (s) => top + ((hi - s) / (hi - lo)) * 340;
  x.textAlign = "right";
  for (let s = -24; s <= 36; s += 12) {
    x.fillStyle = "#3a2f78";
    x.fillRect(L, Y(s), SW, 1);
    x.fillStyle = "#d9d2ff";
    x.font = "16px Jua";
    x.fillText(`C${4 + s / 12}`, L - 8, Y(s) + 5);
  }
  for (const [t, s, d, v] of score.notes) {
    if (t < 0 || t > score.secs) continue;
    x.globalAlpha = Math.min(1, 0.35 + v * 3);
    x.fillStyle = s < 0 ? "#42a5ff" : s >= 12 ? "#ff7ac3" : "#3ddc84";
    x.fillRect(X(t), Y(s) - 3, Math.max(3, Math.min(d, 0.8) * (SW / score.secs) * 0.6), 6);
  }
  x.globalAlpha = 1;
  x.textAlign = "center";
  x.fillStyle = "#d9d2ff";
  for (let t = 0; t <= score.secs; t += 5) {
    x.fillRect(X(t), top + 350, 1, 8);
    x.fillText(`${t}초`, X(t), top + 376);
  }
  return c.toDataURL("image/png").split(",")[1];
}
