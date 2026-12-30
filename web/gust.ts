/**
 * 돌풍과 잔물결 그림. 모양은 한 번만 구워 두고 매 프레임은 옮기고 돌리기만 한다.
 * 돌풍: 앞이 통통하고 뒤가 가늘어지는 바람 가닥(끝이 말린 것도 있다)과 함께 날리는 꽃잎·사탕 껍질.
 * 잔물결: 가장자리에 거품이 보글보글한 웅덩이와 안에서 퍼지는 도톰한 물결 (겹치면 하나로 이어진다).
 */
const INK = "#170f3a";
const cache = new Map<string, HTMLCanvasElement>();
/** w×h(경기장 단위)를 k배로 한 번 굽는다. 원점은 한가운데 */
function baked(id: string, w: number, h: number, k: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  // 해상도가 조금 바뀔 때마다 새로 굽지 않게 배율을 0.5 단위로 올려 잡는다
  const q = Math.min(3, Math.max(1, Math.ceil(k * 2) / 2));
  const key = `${id}@${q}`;
  let s = cache.get(key);
  if (!s) {
    s = document.createElement("canvas");
    s.width = Math.ceil(w * q);
    s.height = Math.ceil(h * q);
    const c = s.getContext("2d");
    if (c) {
      c.translate(s.width / 2, s.height / 2);
      c.scale(q, q);
      c.lineCap = c.lineJoin = "round";
      paint(c);
    }
    if (cache.size > 24) cache.clear();
    cache.set(key, s);
  }
  return s;
}

/** 바람 가닥의 가운데 선. 꼬리(0)에서 머리(1)로 */
type Spine = (t: number) => [x: number, y: number];
/** w·h는 굽는 칸의 크기: 빈 자리를 옮기는 데 시간이 들지 않게 모양에 맞춘다 */
const SPINES: readonly { spine: Spine; fat: number; w: number; h: number }[] = [
  // 완만한 물결
  { spine: (t) => [-78 + 156 * t, Math.sin(t * Math.PI * 1.6) * 7], fat: 4.6, w: 172, h: 30 },
  // 끝이 말린 것
  {
    spine: (t) => {
      if (t < 0.6) return [-78 + 190 * t, 10 + Math.sin((t / 0.6) * Math.PI) * 5];
      const a = Math.PI / 2 - ((t - 0.6) / 0.4) * Math.PI * 1.75;
      const r = 17 - ((t - 0.6) / 0.4) * 8;
      return [36 + Math.cos(a) * r, -7 + Math.sin(a) * r];
    },
    fat: 5,
    w: 172,
    h: 62,
  },
  // 짧은 것
  { spine: (t) => [-40 + 80 * t, Math.sin(t * Math.PI) * -5], fat: 3.8, w: 94, h: 26 },
];
function streak(i: number, k: number): HTMLCanvasElement {
  const { spine, fat, w, h } = SPINES[i]!;
  return baked(`gust${i}`, w, h, k, (c) => {
    const body = (grow: number): void => {
      const N = 44;
      const up: [number, number][] = [];
      const down: [number, number][] = [];
      for (let q = 0; q <= N; q++) {
        const t = q / N;
        const [x, y] = spine(t);
        const [x2, y2] = spine(Math.min(1, t + 0.01));
        const [x1, y1] = spine(Math.max(0, t - 0.01));
        const l = Math.hypot(x2 - x1, y2 - y1) || 1;
        // 꼬리는 뾰족하고 머리는 둥글다
        const half = fat * Math.min(1, t * 1.5) ** 0.8 * (t > 0.92 ? Math.sqrt(Math.max(0, 1 - ((t - 0.92) / 0.08) ** 2)) : 1) + grow;
        up.push([x - ((y2 - y1) / l) * half, y + ((x2 - x1) / l) * half]);
        down.push([x + ((y2 - y1) / l) * half, y - ((x2 - x1) / l) * half]);
      }
      c.beginPath();
      for (const p of [...up, ...down.reverse()]) c.lineTo(...p);
      c.closePath();
      c.fill();
    };
    c.fillStyle = "rgba(23,15,58,0.4)";
    body(2);
    const g = c.createLinearGradient(-78, 0, 60, 0);
    g.addColorStop(0, "rgba(206,228,255,0.35)");
    g.addColorStop(1, "rgba(240,248,255,0.95)");
    c.fillStyle = g;
    body(0);
  });
}

/** 바람에 날리는 것: 0 꽃잎, 1 사탕 껍질 */
function flyer(i: number, k: number): HTMLCanvasElement {
  return baked(`fly${i}`, 36, 26, k, (c) => {
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    if (i === 0) {
      c.beginPath();
      c.moveTo(-10, 2);
      c.bezierCurveTo(-6, -9, 7, -9, 10, -1);
      c.bezierCurveTo(5, 7, -5, 8, -10, 2);
      c.stroke();
      c.fillStyle = "#ff9ed0";
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.85)";
      c.lineWidth = 1.7;
      c.beginPath();
      c.moveTo(-3.5, -2.6);
      c.quadraticCurveTo(0.5, -4.6, 4.5, -2.8);
      c.stroke();
      return;
    }
    const wrap = new Path2D("M-6 0L-14 -6L-12 0L-14 6ZM6 0L14 -6L12 0L14 6Z");
    const ball = new Path2D("M-7 0A7 6 0 1 0 7 0A7 6 0 1 0 -7 0Z");
    c.stroke(wrap);
    c.stroke(ball);
    c.fillStyle = "#c9b2ff";
    c.fill(wrap);
    c.fillStyle = "#fff3d6";
    c.fill(ball);
    c.save();
    c.clip(ball);
    c.strokeStyle = "#a97dff";
    c.lineWidth = 2.6;
    for (const x of [-4, 1.5, 7]) {
      c.beginPath();
      c.moveTo(x + 3, -8);
      c.lineTo(x - 3, 8);
      c.stroke();
    }
    c.restore();
  });
}

/** 돌풍. (dx, dy)는 바람의 방향(단위 벡터), left는 남은 초 */
export function drawGust(ctx: CanvasRenderingContext2D, dx: number, dy: number, left: number, scale: number, time: number, still: boolean): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const span = 110 * scale;
  const wrap = (v: number, size: number): number => ((v % size) + size) % size;
  ctx.save();
  // 멎을 때는 스르르 옅어진다
  const calm = Math.min(1, left / 0.4);
  // 넓은 화면에서도 성글지 않게 경기장 넓이에 맞춘다
  const n = Math.min(30, Math.max(12, Math.round((cw * ch) / (scale * scale) / 48_000)));
  for (let k = 0; k < n; k++) {
    const speed = (430 + (k % 5) * 75) * scale;
    const x = wrap(k * 0.618034 * (cw + span * 2) + time * speed * dx, cw + span * 2) - span;
    const y = wrap(k * 0.754878 * (ch + span * 2) + time * speed * dy, ch + span * 2) - span;
    const size = (0.78 + (k % 4) * 0.13) * scale;
    // 왼쪽으로 부는 바람에서 말린 끝이 거꾸로 서지 않게 뒤집는다
    ctx.setTransform(dx * size, dy * size, -dy * size * (dx < 0 ? -1 : 1), dx * size * (dx < 0 ? -1 : 1), x, y);
    ctx.globalAlpha = calm * (0.36 + (k % 3) * 0.08);
    const { w, h } = SPINES[k % 3]!;
    ctx.drawImage(streak(k % 3, scale), -w / 2, -h / 2, w, h);
    if (still || k % 3 !== 1) continue;
    const a = time * (3 + (k % 2)) + k;
    const s = scale * (0.8 + (k % 2) * 0.2);
    ctx.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, wrap(x + 160 * scale, cw + span * 2) - span / 2, y + Math.sin(time * 4 + k) * 12 * scale);
    ctx.globalAlpha = calm * 0.9;
    ctx.drawImage(flyer(k % 6 === 1 ? 0 : 1, scale), -18, -13, 36, 26);
  }
  ctx.restore();
}

/** 퍼지는 물결: 군데군데 끊긴 도톰한 고리 [시작 각도, 길이] */
const SWELL = [[0.1, 1.5], [1.95, 0.5], [2.8, 1.7], [4.85, 1.0]] as const;

export interface Pool {
  x: number;
  y: number;
  /** 생긴 뒤 초, 남은 초 */
  age: number;
  left: number;
}
/** 거품 알의 크기 차례 (반지름 120짜리 웅덩이에서). 웅덩이가 크면 알도 조금 커져 개수가 덜 늘어난다 */
const BEADS = [4.8, 3.2, 4, 2.9, 4.4, 3.4, 5.4, 3.1] as const;

/** 거품 테의 세 겹: 먹선, 거품, 밝은 겹 */
const FOAM_GROW = [1.4, 0, -0.8] as const;
const FOAM_COLOR = ["rgba(20,28,92,0.5)", "rgba(98,166,214,0.8)", "rgba(150,212,240,0.75)"] as const;
/** 거품을 다시 셈하는 간격(초)과 도형 하나에 담는 알의 수 */
const FOAM_STEP = 1 / 12;
const FOAM_GROUP = 16;
/** 알의 둘레: 반지름이 4~8픽셀이라 곡선 대신 짧은 직선으로 충분하고 훨씬 싸다 */
const ROUND = Array.from({ length: 9 }, (_, k): [number, number] => [Math.cos(((k + 1) / 10) * Math.PI * 2), Math.sin(((k + 1) / 10) * Math.PI * 2)]);
interface Foam {
  key: string;
  at: number;
  /** 묶음마다 세 겹의 도형. 경기장 (0, 0)이 원점인 화면 픽셀 */
  groups: Path2D[][];
}
let foam: Foam | null = null;

/**
 * 잔물결들. 자리는 화면 좌표, R은 화면에서의 판정 반지름.
 * (ox, oy)는 경기장 (0, 0)의 화면 자리.
 * 겹친 웅덩이는 하나로 이어진다: 물은 한 번에 칠하고, 거품은 다른 웅덩이 안에 든 것을 빼 바깥 둘레에만 남긴다.
 */
export function drawPools(ctx: CanvasRenderingContext2D, pools: readonly Pool[], R: number, scale: number, time: number, still: boolean, ox: number, oy: number): void {
  if (pools.length === 0) return;
  // 처음 0.15초는 톡 퍼지며 나오고, 마지막 0.7초는 옅어지며 거품이 잦아든다
  const size = (p: Pool): number => (still ? R : R * Math.min(1, 0.7 + (p.age / 0.15) * 0.3));
  const fade = (p: Pool): number => Math.min(1, p.left / 0.7);
  ctx.save();
  const water = (list: readonly Pool[], alpha: number): void => {
    ctx.beginPath();
    for (const p of list) {
      const r = size(p) - 3 * scale;
      ctx.moveTo(p.x + r, p.y);
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = `rgba(92,200,255,${alpha})`;
    ctx.fill();
  };
  water(pools.filter((p) => fade(p) >= 1), 0.17);
  for (const p of pools) if (fade(p) < 1) water([p], 0.17 * fade(p));
  if (!still) {
    // 큰 그림을 겹쳐 옮기면 느려서 선으로 긋는다. 웅덩이가 여럿이면 고리는 하나씩만
    ctx.strokeStyle = "#cef6ff";
    ctx.lineCap = "round";
    ctx.lineWidth = 4.5 * scale;
    for (const p of pools) {
      for (const o of pools.length > 4 ? [0] : [0, 0.5]) {
        const k = (p.age * 0.55 + o) % 1;
        const r = R * (0.14 + 0.72 * k);
        ctx.globalAlpha = 0.24 * fade(p) * Math.sin(k * Math.PI);
        ctx.beginPath();
        for (const [from, len] of SWELL) {
          ctx.moveTo(p.x + Math.cos(from) * r, p.y + Math.sin(from) * r);
          ctx.arc(p.x, p.y, r, from, from + len);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  // 거품 테: 먹선을 모두 깔고 거품을 얹어 한 줄로 이어 보인다. 알 자리는 1초에 12번만 셈해 작은 묶음 도형으로 들고 있는다
  // (매 프레임 수백 알을 셈해 큰 도형 하나로 칠하니 12스테이지가 57fps였다. 움직임은 1픽셀도 안 돼 티가 안 난다)
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const key = `${scale}/${R}/${still}` + pools.map((p) => `|${((p.x - ox) / scale).toFixed(0)},${((p.y - oy) / scale).toFixed(0)}`).join("");
  const settling = pools.some((p) => p.age < 0.17);
  if (!foam || foam.key !== key || settling || time < foam.at || time - foam.at >= FOAM_STEP) {
    const groups: Foam["groups"] = [];
    let now: Foam["groups"][number] | null = null;
    const big = Math.min(1.35, Math.max(0.8, R / scale / 120));
    for (const p of pools) {
      const near = pools.filter((o) => o !== p && fade(o) > 0.4 && Math.hypot(o.x - p.x, o.y - p.y) < R * 2);
      const out = size(p);
      const live = Math.sqrt(fade(p));
      let held = 0;
      let last = -9;
      now = null;
      for (let a = 0, i = 0; a < Math.PI * 2 - 0.04; i++) {
        const base = BEADS[i % BEADS.length]! * big * scale;
        a += (base * 0.8) / out;
        const r = base * live * (still ? 1 : 1 + 0.12 * Math.sin(time * 3 + i * 1.7));
        const x = p.x + Math.cos(a) * (out - r);
        const y = p.y + Math.sin(a) * (out - r);
        a += (base * 0.8) / out;
        // 다음에 다시 셈할 때까지 카메라가 움직일 몫만큼 화면 밖도 담는다
        if (x < -80 || y < -80 || x > cw + 80 || y > ch + 80) continue;
        if (near.some((o) => Math.hypot(o.x - x, o.y - y) < size(o) - r * 1.6)) continue;
        const joined = now !== null && held < FOAM_GROUP && i === last + 1;
        last = i;
        if (!now || held >= FOAM_GROUP) {
          now = [new Path2D(), new Path2D(), new Path2D()];
          groups.push(now);
          held = 0;
        }
        held++;
        for (const [q, grow] of FOAM_GROW.entries()) {
          // 맨 위 겹은 왼쪽 위로 조금 밀어 알마다 아래쪽에 그늘이 남는다
          const d = grow < 0 ? r * 0.16 : 0;
          const w = r + grow * scale - d;
          if (w <= 0) continue;
          const X = x - ox - d;
          const Y = y - oy - d;
          const s = now[q]!;
          if (q === 0) {
            // 먹선은 알마다 두르지 않고 알의 가운데를 잇는 굵은 선 하나로
            if (joined) s.lineTo(X, Y);
            else s.moveTo(X, Y);
            continue;
          }
          s.moveTo(X + w, Y);
          for (const [cx, cy] of ROUND) s.lineTo(X + cx * w, Y + cy * w);
          s.closePath();
        }
      }
    }
    foam = { key, at: time, groups };
  }
  ctx.translate(ox, oy);
  for (const [q, col] of FOAM_COLOR.entries()) {
    ctx.fillStyle = ctx.strokeStyle = col;
    ctx.lineWidth = 11 * Math.min(1.35, Math.max(0.8, R / scale / 120)) * scale;
    ctx.lineCap = ctx.lineJoin = "round";
    for (const s of foam.groups) q === 0 ? ctx.stroke(s[q]!) : ctx.fill(s[q]!);
  }
  ctx.restore();
}
