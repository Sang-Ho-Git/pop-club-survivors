/**
 * 소리 재료 (WebAudio 없이 순수 계산). 물방울·나무·칼림바·종 같은 음색을 표본(Float32Array)으로 굽는다.
 * 소리가 날 때마다 발진기를 여럿 겹치면 노드가 늘고 질감도 얇다: 한 번 구워 두고 버퍼 하나를 트는 쪽이 싸고 풍부하다.
 * 두드린 물체는 배음 여럿이 저마다의 빠르기로 사그라드는 것(모달 합성)으로 흉내 낸다.
 */
export const RATE = 44100;

/** 굽는 판. 길이를 정해 만들고 재료를 얹은 뒤 bake로 마무리한다 */
export class Tape {
  readonly d: Float32Array;
  constructor(seconds: number) {
    this.d = new Float32Array(Math.ceil(seconds * RATE));
  }

  /** 사그라드는 음 하나. tau = 1/e로 줄 때까지의 초 */
  ring(at: number, freq: number, amp: number, tau: number, attack = 0.0015): this {
    if (freq > RATE * 0.45) return this;
    const { d } = this;
    const from = Math.floor(at * RATE);
    const w = (2 * Math.PI * freq) / RATE;
    const k = Math.exp(-1 / (tau * RATE));
    const c = Math.cos(w) * k;
    const s = Math.sin(w) * k;
    const rise = Math.max(1, attack * RATE);
    let x = amp;
    let y = 0;
    for (let i = from, n = 0; i < d.length; i++, n++) {
      d[i]! += n < rise ? y * (n / rise) : y;
      const nx = x * c - y * s;
      y = x * s + y * c;
      x = nx;
      if ((n & 255) === 0 && Math.abs(x) + Math.abs(y) < 1e-5) break;
    }
    return this;
  }

  /** 높이가 미끄러지는 둥근 음 (물방울, 북). glide = 높이가 옮겨 가는 빠르기 */
  slide(at: number, f0: number, f1: number, glide: number, tau: number, amp: number, attack = 0.0015): this {
    const { d } = this;
    const from = Math.floor(at * RATE);
    const g = Math.exp(-1 / (glide * RATE));
    const k = Math.exp(-1 / (tau * RATE));
    const rise = Math.max(1, attack * RATE);
    let gap = f0 - f1;
    let phase = 0;
    let a = amp;
    for (let i = from, n = 0; i < d.length; i++, n++) {
      phase += (2 * Math.PI * (f1 + gap)) / RATE;
      d[i]! += Math.sin(phase) * a * (n < rise ? n / rise : 1);
      gap *= g;
      a *= k;
      if (a < 1e-5) break;
    }
    return this;
  }

  /** 띠로 거른 잡음 (바람, 물보라, 두드리는 순간의 결). 앞머리 attack(0~1)까지 부풀었다가 사그라든다 */
  hiss(at: number, dur: number, amp: number, f0: number, f1 = f0, q = 1, attack = 0.02, curve = 2): this {
    const { d } = this;
    const from = Math.floor(at * RATE);
    const n = Math.floor(dur * RATE);
    let low = 0;
    let band = 0;
    const damp = 1 / q;
    for (let i = 0; i < n && from + i < d.length; i++) {
      const p = i / n;
      const f = 2 * Math.sin((Math.PI * Math.min(f0 * Math.pow(f1 / f0, p), RATE / 6.5)) / RATE);
      const high = Math.random() * 2 - 1 - low - damp * band;
      band += f * high;
      low += f * band;
      d[from + i]! += band * amp * (p < attack ? p / attack : Math.pow((1 - p) / (1 - attack), curve));
    }
    return this;
  }

  /** 뜯은 줄 (카플러스-스트롱). damp가 클수록 손바닥으로 누른 듯 둔하다 */
  pluck(at: number, freq: number, amp: number, tau: number, damp = 0.5): this {
    const { d } = this;
    const size = RATE / freq - 0.5;
    const n = Math.floor(size);
    const frac = size - n;
    const line = new Float32Array(n + 1);
    let last = 0;
    for (let i = 0; i <= n; i++) line[i] = last = last * damp + (Math.random() * 2 - 1) * (1 - damp);
    const k = Math.exp(-size / (tau * RATE));
    let p = 0;
    let prev = 0;
    for (let i = Math.floor(at * RATE); i < d.length; i++) {
      const a = line[p]!;
      const b = line[(p + 1) % (n + 1)]!;
      const v = a + (b - a) * frac;
      d[i]! += v * amp;
      line[p] = (v * 0.5 + prev * 0.5) * k;
      prev = v;
      p = (p + 1) % (n + 1);
    }
    return this;
  }

  /** 높은 소리를 깎아 부드럽게 */
  soften(freq: number): this {
    const { d } = this;
    const k = 1 - Math.exp((-2 * Math.PI * freq) / RATE);
    let y = 0;
    for (let i = 0; i < d.length; i++) d[i] = y += (d[i]! - y) * k;
    return this;
  }

  /** 마무리: 끝을 접고 가장 큰 값을 1로 */
  bake(): Float32Array {
    const { d } = this;
    const fade = Math.min(d.length, Math.floor(0.012 * RATE));
    for (let i = 0; i < fade; i++) d[d.length - 1 - i]! *= i / fade;
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    if (peak > 0) for (let i = 0; i < d.length; i++) d[i]! /= peak;
    return d;
  }
}

/** 높은 음일수록 빨리 사그라든다 (작은 막대·짧은 살) */
const short = (f: number): number => Math.pow(523 / Math.max(90, f), 0.45);

/** 마림바: 둥근 바탕음과 두 옥타브 위 배음, 말렛이 닿는 톡 */
export function marimba(t: Tape, at: number, f: number, amp: number): void {
  const k = short(f);
  t.ring(at, f, amp, 0.17 * k, 0.002).ring(at, f * 3.93, amp * 0.2, 0.045 * k).ring(at, f * 9.4, amp * 0.05, 0.015 * k);
  t.hiss(at, 0.012, amp * 0.18, 1900, 900, 0.8);
}
/** 칼림바: 살이 튕겨 오래 맴도는 맑은 음. 앞머리에 손톱 소리 */
export function kalimba(t: Tape, at: number, f: number, amp: number): void {
  const k = short(f);
  t.ring(at, f, amp, 0.34 * k, 0.003).ring(at, f * 2.003, amp * 0.13, 0.2 * k).ring(at, f * 5.42, amp * 0.1, 0.055 * k).ring(at, f * 8.9, amp * 0.035, 0.025 * k);
  t.hiss(at, 0.01, amp * 0.14, 2600, 1500, 1.2);
}
/** 유리: 배음이 정수배가 아닌 투명한 울림 */
export function glass(t: Tape, at: number, f: number, amp: number): void {
  const k = short(f);
  t.ring(at, f, amp, 0.42 * k, 0.003).ring(at, f * 2.76, amp * 0.24, 0.2 * k).ring(at, f * 5.4, amp * 0.09, 0.09 * k).ring(at, f * 1.004, amp * 0.3, 0.5 * k, 0.01);
}
/** 첼레스타: 네 배음이 살짝 얹힌 부드러운 종 */
export function celesta(t: Tape, at: number, f: number, amp: number): void {
  const k = short(f);
  t.ring(at, f, amp, 0.45 * k, 0.003).ring(at, f * 2, amp * 0.12, 0.22 * k).ring(at, f * 4, amp * 0.2, 0.11 * k).ring(at, f * 10.1, amp * 0.03, 0.03 * k);
}
/** 물방울: 짧게 솟는 둥근 음. rise > 1이면 "뽁", < 1이면 "퐁" */
export function drip(t: Tape, at: number, f: number, amp: number, rise = 1.6, tau = 0.03): void {
  t.slide(at, f, f * rise, 0.018, tau, amp, 0.003);
}
/** 나무토막 */
export function wood(t: Tape, at: number, f: number, amp: number): void {
  t.ring(at, f, amp, 0.028).ring(at, f * 2.57, amp * 0.4, 0.013).ring(at, f * 4.9, amp * 0.14, 0.007);
  t.hiss(at, 0.007, amp * 0.3, 3200, 1600, 0.8);
}
/** 부드러운 북 */
export function thump(t: Tape, at: number, f: number, amp: number, tau = 0.13): void {
  t.slide(at, f * 2.4, f, 0.022, tau, amp, 0.003);
  t.hiss(at, 0.03, amp * 0.16, 500, 220, 0.7);
}

/** 방 울림(임펄스): 벽 몇 번의 이른 반사 뒤에 어두워지며 사라지는 꼬리. 좌우가 다르다.
 * rate는 소리 장치의 빠르기여야 한다: 울림 칸은 다른 빠르기의 표본을 받지 않고 오류를 낸다 (48kHz 장치에서 소리가 통째로 안 났을 자리) */
export function room(seconds: number, rate: number): [Float32Array, Float32Array] {
  const side = (seed: number): Float32Array => {
    const n = Math.floor(seconds * rate);
    const d = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      // 뒤로 갈수록 높은 소리가 먼저 사라진다
      y += (Math.random() * 2 - 1 - y) * (0.55 - 0.42 * p) * (RATE / Math.max(RATE, rate));
      d[i] = y * Math.exp(-6.2 * p) * Math.min(1, i / (0.012 * rate));
    }
    for (const [ms, a] of [[11, 0.5], [17, -0.38], [26, 0.3], [37, -0.2]] as const) d[Math.floor(((ms + seed) / 1000) * rate)]! += a;
    let e = 0;
    for (const v of d) e += v * v;
    const k = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) d[i]! *= k;
    return d;
  };
  return [side(0), side(2.3)];
}
