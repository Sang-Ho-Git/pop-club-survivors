// 소동(src/combat/commotion.ts)의 화면: 이름과 색, 예고·진행 중의 가장자리 빛, 종류마다 다른 바닥 효과.
// 모두 그림일 뿐이고 시뮬은 건드리지 않는다. 바닥 효과는 방울 아래에 그려 색과 표식을 가리지 않는다.
import type { Commotion, CommotionId } from "../src/combat/commotion.ts";
import { RULES } from "../src/core/rules.ts";
import type { Color, Game, MatchColor } from "../src/core/types.ts";
import { PALETTE } from "./render.ts";
import type { View } from "./render.ts";
import { uiIconUrl, type UiIcon } from "./ui-icons.ts";

/** 이름과 예고 글 */
export const COMMOTION_TEXT: Record<CommotionId, [string, string]> = {
  mono: ["한 색 소나기", "잠깐 한 가지 색만 몰려온다"],
  rainbow: ["무지개 손님", "어느 색과도 이어지는 방울이 섞여 온다"],
  march: ["줄 행진", "양옆에서 한 색 줄이 걸어온다"],
  cherry: ["체리 비", "둘레에 체리가 떨어진다"],
  dark: ["깜깜 시간", "불이 꺼지고 방울만 빛난다"],
  ring: ["둘러싸기", "방울이 원을 그린다. 한 곳을 뚫자"],
};
export const COMMOTION_ICON: Record<CommotionId, UiIcon> = { mono: "c_mono", rainbow: "c_rainbow", march: "c_march", cherry: "c_cherry", dark: "c_dark", ring: "c_ring" };

/** 종류의 색. 한 색 소나기는 그 색을 옅게 (빨강이면 체력 경고의 붉은 가장자리와 헷갈린다) */
const TINT: Record<Exclude<CommotionId, "mono">, string> = { rainbow: "#ff9de6", march: "#ffb14a", cherry: "#ff9db5", dark: "#a99aff", ring: "#5ff0c0" };
const pale = (hex: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55 + 255 * 0.45).toString(16).padStart(2, "0")).join("")}`;
export const commotionTint = (c: { id: CommotionId; color: MatchColor }): string => (c.id === "mono" ? pale(PALETTE[c.color]) : TINT[c.id]);

/** 예고(0→1)와 진행(남은 비율 1→0). 벌어지지 않으면 null */
export function commotionStage(g: Game): { c: Commotion; warn: number; left: number; age: number } | null {
  const c = g.commotion;
  if (!c || (c.state !== "warn" && c.state !== "on")) return null;
  const age = g.time - c.at;
  return { c, age, warn: Math.min(1, Math.max(0, 1 + age / RULES.commotion.warn)), left: Math.min(1, Math.max(0, 1 - age / RULES.commotion.duration)) };
}

/** 배너에 얹을 그림 (처음 쓸 때 만든다) */
const pics = new Map<CommotionId, HTMLImageElement>();
export function commotionPic(id: CommotionId): HTMLImageElement | null {
  let im = pics.get(id);
  if (!im) {
    im = new Image();
    im.src = uiIconUrl(COMMOTION_ICON[id]);
    pics.set(id, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

const still = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** 0~1의 고른 값 (자리가 프레임마다 튀지 않게 번호로 정한다) */
const spot = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** 번진 동그라미 빛 (색마다 한 번 만들어 두고 찍는다: 방울이 많아도 가볍다) */
const glows = new Map<string, HTMLCanvasElement>();
function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 96;
    const x = c.getContext("2d")!;
    const gr = x.createRadialGradient(48, 48, 10, 48, 48, 48);
    gr.addColorStop(0, `${color}d0`);
    gr.addColorStop(0.45, `${color}70`);
    gr.addColorStop(1, `${color}00`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 96, 96);
    glows.set(color, c);
  }
  return c;
}
/** 무지개 고리 (무지개 손님의 둘레) */
let halo: HTMLCanvasElement | null = null;
function rainbowHalo(): HTMLCanvasElement {
  if (halo) return halo;
  halo = document.createElement("canvas");
  halo.width = halo.height = 128;
  const x = halo.getContext("2d")!;
  const gr = x.createConicGradient(0, 64, 64);
  RAINBOW.concat(RAINBOW[0]!).forEach((c, i, l) => gr.addColorStop(i / (l.length - 1), c));
  x.strokeStyle = gr;
  for (const [w, a] of [[26, 0.3], [16, 0.5], [8, 1]] as const) {
    x.globalAlpha = a;
    x.lineWidth = w;
    x.beginPath();
    x.arc(64, 64, 48, 0, Math.PI * 2);
    x.stroke();
  }
  return halo;
}
const RAINBOW = ["#ff7a9c", "#ffd34a", "#7df0a0", "#6fd4ff", "#c39bff"];

/** 바닥 (방울 아래). box는 경기장의 화면 네모 [왼쪽, 위, 오른쪽, 아래], at은 월드 → 화면 */
export function drawCommotionFloor(ctx: CanvasRenderingContext2D, g: Game, v: View, time: number, low: boolean, box: [number, number, number, number], at: (x: number, y: number) => [number, number]): void {
  const s = commotionStage(g);
  if (!s) return;
  const { c, warn, age } = s;
  const u = v.scale;
  const [ax, ay, bx, by] = box;
  const [px, py] = at(g.player.x, g.player.y);
  // 들고 날 때 1초에 걸쳐
  const on = c.state === "on" ? Math.max(0, Math.min(1, age, RULES.commotion.duration - age)) : 0;
  const calm = low || still();
  const tint = commotionTint(c);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ax, ay, bx - ax, by - ay);
  ctx.clip();
  if (c.id === "dark" && on > 0) {
    // 바닥과 지형만 어두워진다 (공격 예고와 방울은 이 위에 그린다). 주인공 둘레는 등불처럼 덜 어둡다
    const deep = (low ? 0.45 : 0.76) * on;
    if (low) ctx.fillStyle = `rgba(3,4,20,${deep})`;
    else {
      const lamp = ctx.createRadialGradient(px, py, 40 * u, px, py, 260 * u);
      lamp.addColorStop(0, `rgba(10,8,40,${deep * 0.45})`);
      lamp.addColorStop(1, `rgba(3,4,20,${deep})`);
      ctx.fillStyle = lamp;
    }
    ctx.fillRect(ax, ay, bx - ax, by - ay);
    if (!low) {
      ctx.globalAlpha = 0.8 * on;
      for (const e of g.enemies) {
        if (e.dead) continue;
        const [x, y] = at(e.x, e.y);
        const r = e.radius * 2.3 * u;
        if (x < -r || y < -r || x > ctx.canvas.width + r || y > ctx.canvas.height + r) continue;
        ctx.drawImage(glow(e.color === "rainbow" ? "#ffffff" : hexOf(e.color)), x - r, y - r, r * 2, r * 2);
      }
    }
  } else if (c.id === "rainbow" && on > 0) {
    ctx.globalAlpha = on;
    for (const e of g.enemies) {
      if (e.dead || e.color !== "rainbow" || e.rank !== "normal") continue;
      const [x, y] = at(e.x, e.y);
      const r = (e.radius + 13) * u * (calm ? 1 : 1 + 0.05 * Math.sin(time * 4 + e.id));
      ctx.save();
      ctx.translate(x, y);
      if (!calm) ctx.rotate(time * 1.6 + e.id);
      ctx.drawImage(rainbowHalo(), -r, -r, r * 2, r * 2);
      ctx.restore();
    }
  } else if (c.id === "mono" || c.id === "cherry") {
    // 바닥에 그 색이 옅게 배고, 소나기(빗줄기)나 꽃잎이 내린다
    const k = Math.max(on, c.state === "warn" ? warn * 0.7 : 0);
    // 체리 비의 분홍은 청록 바닥과 섞이면 잿빛이 된다: 꽃잎과 체리가 알려 주니 아주 옅게
    ctx.globalAlpha = k * (c.id === "cherry" ? 0.04 : 0.13);
    ctx.fillStyle = tint;
    ctx.fillRect(ax, ay, bx - ax, by - ay);
    if (!calm) {
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const rain = c.id === "mono";
      ctx.fillStyle = ctx.strokeStyle = tint;
      ctx.lineCap = "round";
      for (let i = 0; i < (rain ? 46 : 26); i++) {
        const far = 0.6 + 0.4 * spot(i, 3);
        const fall = (spot(i, 2) + time * (rain ? 1.15 : 0.13) * far) % 1;
        ctx.globalAlpha = k * (rain ? 0.62 : 0.7) * far;
        if (rain) {
          const x = spot(i, 1) * w * 1.1 - fall * 0.05 * w;
          const y = fall * (h + 80 * u) - 40 * u;
          ctx.lineWidth = 3.4 * far * u;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 5 * u, y - 34 * far * u);
          ctx.stroke();
        } else {
          const x = spot(i, 1) * w + Math.sin(time * 1.3 + i) * 22 * u;
          const y = fall * (h + 40 * u) - 20 * u;
          ctx.beginPath();
          ctx.ellipse(x, y, 7 * far * u, 3.8 * far * u, time * 1.1 + i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (c.id === "cherry" && c.state === "on") {
      // 떨어진 체리를 놓치지 않게: 아래에 옅은 빛과 고리
      for (const m of g.milks) {
        const [x, y] = at(m.x, m.y);
        const r = 26 * u;
        ctx.globalAlpha = 0.75 * on;
        ctx.drawImage(glow("#fff0b0"), x - r, y - r + 4 * u, r * 2, r * 2);
        const land = age - CHERRY_FALL;
        if (!calm && land > 0 && land < 0.5) {
          ctx.globalAlpha = 1 - land * 2;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3 * u;
          ctx.beginPath();
          ctx.ellipse(x, y + 8 * u, (12 + land * 70) * u, (5 + land * 28) * u, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  } else if (c.id === "march") {
    // 양옆에서 안쪽을 가리키는 갈매기 무늬 (줄이 나타날 자리)
    const k = c.state === "warn" ? warn : Math.max(0, 1 - age / 2);
    if (k > 0) {
      ctx.lineCap = ctx.lineJoin = "round";
      // 좁은 화면(폰 세로)에서는 보이는 폭 안으로 당긴다
      const gap = Math.min(330, ctx.canvas.width / u / 2 - 115);
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++)
          for (const row of [-1, 0, 1]) {
            // 안쪽으로 차례차례 밝아진다
            const lit = calm ? 0.8 : 0.35 + 0.65 * Math.max(0, Math.cos((time * 1.1 + i / 3) * Math.PI * 2));
            const [cx, cy] = at(Math.min(g.arena.w - 30, Math.max(30, g.player.x + side * (gap + i * 46))), g.player.y + row * 105);
            ctx.globalAlpha = k * lit;
            for (const [col, w] of [["#170f3a", 15], [tint, 8]] as const) {
              ctx.strokeStyle = col;
              ctx.lineWidth = w * u;
              ctx.beginPath();
              ctx.moveTo(cx + side * 10 * u, cy - 20 * u);
              ctx.lineTo(cx - side * 10 * u, cy);
              ctx.lineTo(cx + side * 10 * u, cy + 20 * u);
              ctx.stroke();
            }
          }
    }
  } else if (c.id === "ring") {
    // 방울이 설 자리: 주인공을 두른 점선 원이 조여 온다
    const k = c.state === "warn" ? warn : Math.max(0, 1 - age / 1.5);
    if (k > 0) {
      const R = 380 * (calm || c.state === "on" ? 1 : 1.3 - 0.3 * warn);
      const turn = calm ? 0 : time * 0.35;
      ctx.globalAlpha = k;
      // 방울로 보이지 않게 점이 아니라 원을 따라 도는 짧은 줄
      const n = RULES.commotion.ring * 2;
      const put = (a: number): [number, number] => at(Math.min(g.arena.w - 20, Math.max(20, g.player.x + Math.cos(a) * R)), Math.min(g.arena.h - 20, Math.max(20, g.player.y + Math.sin(a) * R)));
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + turn;
        ctx.moveTo(...put(a));
        ctx.lineTo(...put(a + 0.06));
        ctx.lineTo(...put(a + 0.12));
      }
      for (const [col, w] of [["#170f3a", 13], [tint, 7]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w * u;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
const hexOf = (c: Color): string => (PALETTE[c].startsWith("#") && PALETTE[c].length === 7 ? PALETTE[c] : "#ffffff");

/** 체리 비: 하늘에서 떨어지는 시간과 지금 높이 (월드 단위). 그림만 늦게 내려오고 줍는 것은 그대로 */
const CHERRY_FALL = 0.45;
export function cherryHeight(g: Game, low: boolean): number {
  const c = g.commotion;
  if (low || !c || c.state !== "on" || c.id !== "cherry") return 0;
  const k = (g.time - c.at) / CHERRY_FALL;
  return k >= 1 ? 0 : 420 * (1 - k * k);
}

/** 화면 가장자리: 예고 2초는 짙은 빛과 굵은 테, 진행 중에는 가는 테만. 체력이 낮으면 체력 경고에 자리를 내준다 */
export function drawCommotionEdge(ctx: CanvasRenderingContext2D, g: Game, u: number, low: boolean, time: number): void {
  const s = commotionStage(g);
  if (!s || g.player.dead || g.player.hp < g.player.maxHp * 0.3) return;
  const { c, warn, age } = s;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const tint = commotionTint(c);
  const calm = low || still();
  // 시작하고 0.8초에 걸쳐 옅어진다
  const loud = c.state === "warn" ? Math.min(1, warn * 4) : Math.max(0, 1 - age / 0.8);
  const quiet = c.state === "on" ? Math.min(1, age, (RULES.commotion.duration - age) / 1.5) : 0;
  ctx.save();
  if (!low) {
    // 1초에 한 번 부드럽게 숨 쉰다 (깜빡임이 아니다)
    ctx.globalAlpha = loud * (calm ? 0.55 : 0.5 + 0.14 * Math.sin(time * Math.PI * 2)) + quiet * 0.2 * (1 - loud);
    const d = Math.min(w, h) * 0.13;
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
      [0, 0, 0, d, 0, 0, w, d],
      [0, h, 0, h - d, 0, h - d, w, d],
      [0, 0, d, 0, 0, 0, d, h],
      [w, 0, w - d, 0, w - d, 0, d, h],
    ] as const) {
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, tint);
      gr.addColorStop(1, `${tint}00`);
      ctx.fillStyle = gr;
      ctx.fillRect(rx, ry, rw, rh);
    }
  }
  const line = (3 + 5 * loud) * u;
  ctx.globalAlpha = Math.max(loud, quiet * 0.8);
  if (c.id === "rainbow") {
    const gr = ctx.createLinearGradient(0, 0, w, h);
    RAINBOW.concat(RAINBOW).forEach((col, i, l) => gr.addColorStop(i / (l.length - 1), col));
    ctx.strokeStyle = gr;
  } else ctx.strokeStyle = tint;
  ctx.lineWidth = line;
  ctx.strokeRect(line / 2, line / 2, w - line, h - line);
  ctx.restore();
}
