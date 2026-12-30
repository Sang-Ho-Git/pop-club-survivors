/**
 * 포도 젤리 길 (맵 기믹 streams): 바닥에 두툼하게 깔린 끈적한 젤리. 안에서는 걸음이 느려진다 (규칙은 src/core/game.ts inStream).
 * 블록·꽃 범퍼와 같은 그림체: 먹선 + 평면 색 + 윤기. 보라는 방울 색(빨강·노랑·초록·파랑)도, 붉은 예고도 아니다.
 * 모양은 한 번만 구워 두고 매 프레임은 그대로 옮긴다. 움직이는 것은 출렁임과 발밑 눌림뿐이다.
 */
const INK = "#170f3a";
/** 띠 밖으로 나가는 여백 (흘러내린 끝과 두께, 그림자) */
const PAD = 40;
/** 옆면의 두께 */
const THICK = 6;
/** 울타리 안쪽에서 시작하는 자리 */
const SIDE = 9;

interface Band {
  y: number;
  h: number;
}
interface Baked {
  canvas: HTMLCanvasElement;
  id: string;
  k: number;
}
const baked: (Baked | null)[] = [];

/** 0~1 사이의 고른 듯 어긋난 수 (판마다 같은 모양) */
const frac = (n: number): number => n - Math.floor(n);
const rnd = (i: number, s: number): number => frac(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453);

/** 가장자리의 둥근 혀들: [가운데, 반폭, 길이]. 흘러 번진 자국이라 크기가 고르지 않다 */
function lobes(w: number, seed: number, reach: number, wide = 34): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let x = 50, i = 0; x < w - 60; i++) {
    const half = wide * (1 + rnd(i, seed) * 1.5);
    out.push([x + half, half, 3 + rnd(i, seed + 1) ** 1.6 * reach]);
    x += half * 2 + rnd(i, seed + 2) * 34;
  }
  return out;
}
/** x에서 혀가 나온 길이. 어깨가 둥글고 사이가 오목하다 */
function lobeAt(list: readonly [number, number, number][], x: number): number {
  for (const [cx, half, d] of list) if (Math.abs(x - cx) < half) return d * (1 - ((x - cx) / half) ** 4) ** 0.8;
  return 0;
}
/** 위 가장자리의 y (여백을 뺀 값) */
const topEdge = (list: readonly [number, number, number][], x: number): number => 3 - lobeAt(list, x) + 1.2 * Math.sin(x / 47);

/** 양 끝은 울타리 앞에서 둥글게 마감한다 */
const R = 40;
function endInset(x: number, w: number): number {
  const e = Math.min(x - SIDE, w - SIDE - x);
  return e >= R ? 0 : R - Math.sqrt(Math.max(0, R * R - (R - e) ** 2));
}

/** 젤리 한 덩이의 둘레 */
function outline(w: number, h: number, up: readonly [number, number, number][]): [number, number][] {
  const down = lobes(w, 4, 19, 22);
  const top = (x: number): number => topEdge(up, x);
  const bottom = (x: number): number => h - 3 + lobeAt(down, x);
  const p: [number, number][] = [];
  for (let x = SIDE; x < w - SIDE; x += x < SIDE + R || x > w - SIDE - R ? 2 : 5) p.push([x, PAD + top(x) + endInset(x, w)]);
  for (let x = w - SIDE; x > SIDE; x -= x < SIDE + R || x > w - SIDE - R ? 2 : 5) p.push([x, PAD + bottom(x) - endInset(x, w)]);
  return p;
}

function bake(w: number, b: Band, k: number, id: string): Baked | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * k);
  canvas.height = Math.ceil((b.h + PAD * 2) * k);
  const c = canvas.getContext("2d", { willReadFrequently: false });
  if (!c) return null;
  c.scale(k, k);
  c.lineJoin = c.lineCap = "round";
  const up = lobes(w, 21, 8);
  const pts = outline(w, b.h, up);
  const body = new Path2D();
  for (const [x, y] of pts) body.lineTo(x, y);
  body.closePath();
  const at = (dy: number, draw: () => void): void => {
    c.save();
    c.translate(0, dy);
    draw();
    c.restore();
  };
  // 바닥 그림자 → 먹선 → 옆면 → 윗면
  c.fillStyle = "rgba(6,4,26,0.34)";
  at(THICK + 6, () => c.fill(body));
  c.strokeStyle = INK;
  c.lineWidth = 7;
  at(THICK, () => c.stroke(body));
  c.stroke(body);
  c.fillStyle = "#2f1658";
  at(THICK, () => c.fill(body));
  const face = c.createLinearGradient(0, PAD, 0, PAD + b.h);
  face.addColorStop(0, "#66389f");
  face.addColorStop(1, "#4f2a84");
  c.fillStyle = face;
  c.fill(body);
  c.save();
  c.clip(body);
  // 속: 두께가 다른 자리의 옅은 얼룩
  for (let i = 0; i < w / 170; i++) {
    const x = (i + 0.2 + rnd(i, 5) * 0.6) * 170;
    const y = PAD + (0.4 + rnd(i, 6) * 0.3) * b.h;
    const q = 24 + rnd(i, 7) * 20;
    c.fillStyle = i % 2 ? "rgba(188,132,255,0.1)" : "rgba(30,10,72,0.16)";
    c.beginPath();
    for (let t = 0; t <= 40; t++) {
      const a = (t / 40) * Math.PI * 2;
      const d = q * (1 + 0.16 * Math.sin(a * 3 + i) + 0.1 * Math.sin(a * 5 - i * 2));
      c.lineTo(x + Math.cos(a) * d * 1.9, y + Math.sin(a) * d * 0.8);
    }
    c.fill();
  }
  // 갇힌 공기와 설탕 조각: 방울로 보이지 않게 작고 옅게
  for (let i = 0; i < w / 34; i++) {
    const x = ((i * 0.6180339) % 1) * w;
    const y = PAD + (0.24 + rnd(i, 11) * 0.62) * b.h;
    if (i % 9 === 4) {
      // 별 모양 젤리 조각
      c.fillStyle = "rgba(226,190,255,0.4)";
      c.beginPath();
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2 + rnd(i, 16) * 2;
        const d = q % 2 ? 4.6 : 9.4;
        c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      c.closePath();
      c.fill();
    } else if (i % 5 < 2) {
      const q = 2.4 + rnd(i, 12) * 3.2;
      c.strokeStyle = "rgba(236,214,255,0.5)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(x, y, q, 0, Math.PI * 2);
      c.stroke();
    } else {
      const a = rnd(i, 13) * Math.PI;
      c.strokeStyle = i % 2 ? "rgba(255,196,240,0.42)" : "rgba(255,244,214,0.38)";
      c.lineWidth = 3.6;
      c.beginPath();
      c.moveTo(x - Math.cos(a) * 4.5, y - Math.sin(a) * 4.5);
      c.lineTo(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5);
      c.stroke();
    }
  }
  // 가장자리 안쪽: 아래는 그늘, 위는 밝은 테
  c.strokeStyle = "rgba(24,8,60,0.4)";
  c.lineWidth = 16;
  at(-2, () => c.stroke(body));
  c.strokeStyle = "rgba(200,152,250,0.75)";
  c.lineWidth = 5;
  c.beginPath();
  for (let x = SIDE + 4; x < w - SIDE - 4; x += 4) c.lineTo(x, PAD + topEdge(up, x) + 6 + endInset(x, w));
  c.stroke();
  c.restore();
  // 윤기: 위쪽 혀마다 어깨를 따라 휜 짧은 줄과 점
  c.strokeStyle = "rgba(255,255,255,0.82)";
  up.forEach(([cx, half, d], i) => {
    if (d < 5 && i % 3 || cx < 70 || cx > w - 70) return;
    const from = cx - half * 0.66;
    const len = half * (0.4 + rnd(i, 14) * 0.5);
    c.lineWidth = 5.5;
    c.beginPath();
    for (let q = 0; q <= len; q += 4) c.lineTo(from + q, PAD + topEdge(up, from + q) + 17);
    c.stroke();
    c.beginPath();
    c.lineTo(from + len + 13, PAD + topEdge(up, from + len + 13) + 17);
    c.lineTo(from + len + 14, PAD + topEdge(up, from + len + 14) + 17);
    c.stroke();
  });
  return { canvas, id, k };
}

interface Foot {
  x: number;
  y: number;
  radius: number;
}

/** 젤리 길을 그린다. feet는 그 위에 있을 수 있는 몸(주인공이 처음). left·top은 경기장 왼쪽 위의 화면 자리 */
export function drawJelly(ctx: CanvasRenderingContext2D, bands: readonly Band[], arenaW: number, scale: number, left: number, top: number, time: number, still: boolean, feet: readonly Foot[]): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  bands.forEach((b, i) => {
    const y0 = top + (b.y - PAD) * scale;
    const fullH = (b.h + PAD * 2) * scale;
    if (y0 > ch || y0 + fullH < 0) return;
    // 아주 큰 화면에서는 조금 작게 구워 늘려 쓴다
    const k = Math.min(scale, Math.sqrt(2_600_000 / (arenaW * (b.h + PAD * 2))));
    const id = `${arenaW}x${b.h}`;
    let art = baked[i];
    if (!art || art.id !== id || art.k < k) art = baked[i] = bake(arenaW, b, k, id);
    if (!art) return;
    // 말랑한 출렁임: 아주 조금 부풀었다 가라앉는다
    const swell = still ? 0 : Math.sin(time * 1.9 + i) * 1.3 * scale;
    const x0 = Math.max(0, Math.floor(left));
    const x1 = Math.min(cw, Math.ceil(left + arenaW * scale));
    const q = art.k / scale;
    const sx = Math.max(0, (x0 - left) * q);
    const sw = Math.min(art.canvas.width - sx, (x1 - x0) * q);
    if (sw <= 0) return;
    ctx.drawImage(art.canvas, sx, 0, sw, art.canvas.height, x0, y0 - swell, sw / q, fullH + swell * 1.6);
    // 발밑이 눌린 자리: 어두운 웅덩이와 아래쪽의 밝은 테
    const inside = feet.filter((f) => f.y > b.y && f.y < b.y + b.h && f.x > -f.radius);
    if (inside.length === 0) return;
    const press = (grow: number, from: number, to: number): void => {
      ctx.beginPath();
      for (const f of inside) {
        const x = left + f.x * scale;
        const y = top + (f.y + f.radius * 0.72) * scale;
        const r = f.radius * scale;
        if (x < -r * 2 || x > cw + r * 2) continue;
        const rx = r * 1.4 * grow;
        const ry = r * 0.6 * grow;
        ctx.moveTo(x + Math.cos(from) * rx, y + Math.sin(from) * ry);
        ctx.ellipse(x, y, rx, ry, 0, from, to);
      }
    };
    ctx.fillStyle = "rgba(26,8,60,0.6)";
    press(1, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(206,164,250,0.8)";
    ctx.lineWidth = 2.4 * scale;
    press(1, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  });
}
