/**
 * 홍보 영상 음악의 악기. 녹음한 소리는 쓰지 않고, 두드리고 뜯는 물건의 울림을 계산해 만든다.
 *  - 마림바·칼림바·첼레스타: 나무·쇠 막대의 울림 모드(배음이 정수배가 아니다)를 따로 스러지게 하고, 채가 닿는 소리를 얹는다
 *  - 피치카토·콘트라베이스: 카플러스-스트롱 (뜯은 줄을 한 바퀴씩 돌리며 무뎌지게)
 *  - 건반: 부드러운 전기 피아노 (FM 두 짝), 패드: 조금씩 어긋난 현 여럿
 *  - 북·손가락 튕기기·셰이커·물방울·바람
 * 모두 세기에 따라 밝기까지 달라지고, 같은 음도 칠 때마다 조금 다르다.
 */
window.promoInstruments = (rate, rnd) => {
  const TAU = Math.PI * 2;
  const buf = (sec) => new Float32Array(Math.ceil(sec * rate));
  const hz = (semi) => 261.626 * 2 ** (semi / 12);
  /** 한 극 저역 통과 */
  const lp = (x, f) => { const a = 1 - Math.exp((-TAU * f) / rate); let y = 0; for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y); return x; };
  const hp = (x, f) => { const a = 1 - Math.exp((-TAU * f) / rate); let y = 0; for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] -= y; } return x; };
  /** 울림통 하나 (두 극 공명) */
  const ring = (x, f, q, g) => { const w = (TAU * f) / rate, r = Math.exp(-w / (2 * q)), b1 = 2 * r * Math.cos(w), b2 = -r * r, k = (1 - r) * g; let y1 = 0, y2 = 0; const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const y = k * x[i] + b1 * y1 + b2 * y2; y2 = y1; y1 = y; o[i] = y; } return o; };
  const add = (a, b, k = 1, at = 0) => { for (let i = 0; i < b.length && i + at < a.length; i++) a[i + at] += b[i] * k; return a; };
  const noise = (sec) => { const x = buf(sec); for (let i = 0; i < x.length; i++) x[i] = rnd() * 2 - 1; return x; };
  /** 모드 합성: [배율, 크기, 스러지는 시간(60dB)] */
  const modes = (out, f, list, bend = 0) => {
    for (const [r, a, t60] of list) {
      const w = (TAU * f * r) / rate;
      if (f * r > rate * 0.42) continue;
      const d = Math.exp(-6.91 / (t60 * rate));
      let env = a, ph = rnd() * 0.4;
      for (let i = 0; i < out.length; i++) { out[i] += env * Math.sin(ph); env *= d; ph += w * (1 + bend * Math.exp(-i / (rate * 0.02))); }
    }
    // 첫 1.5ms는 부드럽게 연다 (딱 소리가 튀지 않게)
    const n = Math.round(rate * 0.0015);
    for (let i = 0; i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
    return out;
  };
  /** 봉우리를 0.9로 (악기끼리 크기를 맞춘다) */
  const level = (x) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.9 / m; return x; };
  const I = {
    /** 마림바: 로즈우드 막대(1 : 4 : 10)와 공명관, 말랑한 채 */
    marimba(semi, v) {
      const f = hz(semi), L = Math.min(1.9, 1.5 * (262 / f) ** 0.45), o = buf(L);
      modes(o, f, [[1, 0.8, L * 0.95], [1.004, 0.16, L * 0.8], [3.98, 0.42 * v, L * 0.24], [9.7, 0.2 * v * v, L * 0.09], [15.9, 0.07 * v * v, L * 0.045]]);
      const m = lp(noise(0.02), 900 + 1800 * v); for (let i = 0; i < m.length; i++) m[i] *= (1 - i / m.length) ** 2;
      // 채가 나무에 닿는 '톡'
      add(o, m, 0.4 * v); return level(add(o, ring(m, 880, 5, 3), 0.5 * v));
    },
    /** 칼림바: 쇠 혀(1 : 6.27 : 17.5)와 나무통, 손톱이 놓는 소리 */
    kalimba(semi, v) {
      const f = hz(semi), L = Math.min(2.4, 2.1 * (523 / f) ** 0.4), o = buf(L);
      modes(o, f, [[1, 0.72, L * 0.9], [1.0025, 0.2, L], [2.0, 0.07, L * 0.4], [2.98, 0.05 * v, L * 0.25], [5.9, 0.13 * v, L * 0.17], [6.27, 0.12 * v, L * 0.13], [16.8, 0.05 * v * v, L * 0.04]], 0.004);
      const m = lp(noise(0.012), 2600); for (let i = 0; i < m.length; i++) m[i] *= (1 - i / m.length) ** 3;
      add(o, m, 0.3 * v);
      // 나무통이 함께 운다 (두드린 소리만 받아서: 음 전체를 받으면 낮은 음이 부푼다)
      return level(add(o, ring(m, 310, 6, 6), 0.8 * v));
    },
    /** 첼레스타: 반짝임 한 톨. 크게 쓰지 않는다 */
    celesta(semi, v) {
      const o = buf(1.6);
      return modes(o, hz(semi), [[1, 0.6, 1.5], [2.0, 0.12, 0.7], [2.76, 0.12 * v, 0.5], [5.4, 0.05 * v, 0.22], [8.9, 0.015 * v, 0.1]]);
    },
    /** 뜯은 줄. dull이 클수록 빨리 무뎌진다 */
    string(semi, v, sec, dull, body) {
      // 되먹임 한 바퀴의 길이에서 무뎌지게 하는 거르개가 늦추는 만큼(dull/(1-dull))을 뺀다: 음이 정확히 맞는다
      const f = hz(semi), n = buf(sec), P = rate / f - dull / (1 - dull), N = Math.floor(P), frac = P - N, M = N + 2;
      const line = new Float32Array(M);
      const ex = lp(lp(noise(M / rate + 0.001), 700 + 3800 * v * v), 5200);
      // 줄의 5분의 1쯤을 뜯은 모양
      const pick = Math.max(1, Math.floor(N * 0.21));
      for (let i = 0; i < M; i++) line[i] = ex[i] - 0.75 * ex[(i + M - pick) % M];
      let mean = 0; for (const x of line) mean += x / M; for (let i = 0; i < M; i++) line[i] -= mean;
      const loss = Math.exp(-6.91 / (sec * 0.85 * f));
      let w = 0, z = 0;
      for (let i = 0; i < n.length; i++) {
        const y = line[(w + M - N) % M] * (1 - frac) + line[(w + M - N - 1) % M] * frac;
        z = y * (1 - dull) + z * dull;
        n[i] = y; line[w] = z * loss;
        w = (w + 1) % M;
      }
      const o = new Float32Array(n.length);
      for (const [bf, q, g] of body) add(o, ring(n, bf, q, g));
      add(o, n, 0.55);
      let m = 1e-6; for (const x of o) m = Math.max(m, Math.abs(x));
      const tail = Math.round(rate * 0.05);
      for (let i = 0; i < o.length; i++) o[i] *= (0.8 / m) * Math.min(1, (o.length - i) / tail) * Math.min(1, (i + 1) / 40);
      return o;
    },
    pizz: (semi, v) => I.string(semi, v, 0.62, 0.42, [[290, 5, 2.4], [470, 6, 1.6], [1150, 5, 0.6]]),
    /** 콘트라베이스: 뜯은 줄 + 몸통의 낮은 울림 */
    bass(semi, v, sec) {
      const L = Math.min(1.5, sec + 0.25), o = I.string(semi, 0.35 + 0.35 * v, L, 0.5, [[98, 5, 3], [190, 4, 1.4]]);
      const f = hz(semi), d = Math.exp(-1 / (rate * L * 0.3)); let env = 0.62, ph = 0;
      for (let i = 0; i < o.length; i++) { o[i] = o[i] * 0.62 + env * Math.sin(ph) * Math.min(1, i / 160); ph += (TAU * f) / rate; env *= d; }
      const off = Math.round(sec * rate), rel = Math.round(rate * 0.07);
      for (let i = off; i < o.length; i++) o[i] *= Math.max(0, 1 - (i - off) / rel) ** 2;
      return o;
    },
    /** 부드러운 건반 */
    keys(semi, v, sec) {
      const L = sec + 0.5, o = buf(L), f = hz(semi); let a = 0, b = 0, c = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / rate, env = Math.min(1, t / 0.004) * Math.exp(-t * (1.1 + f / 900));
        const tine = Math.sin(b) * 0.16 * v * Math.exp(-t * 14), warm = Math.sin(c) * (0.35 + 0.8 * v) * Math.exp(-t * 3.2);
        o[i] = env * 0.6 * Math.sin(a + warm) + env * tine;
        a += (TAU * f) / rate; c += (TAU * f * 1.0008) / rate; b += (TAU * f * 7) / rate;
        if (t > sec) o[i] *= Math.max(0, 1 - (t - sec) / 0.45) ** 2;
      }
      return o;
    },
    /** 패드 한 줄: 어긋난 현 넷, 천천히 열리는 밝기. side로 좌우가 다른 소리가 된다 */
    pad(semi, sec, swell = 0.5) {
      const L = sec + 0.9, o = buf(L), f = hz(semi);
      for (let k = 0; k < 4; k++) {
        const det = 2 ** ((rnd() * 14 - 7) / 1200), vib = 4.2 + rnd() * 1.2, vp = rnd() * TAU;
        const ph = Array.from({ length: 7 }, () => rnd() * TAU);
        for (let h = 1; h <= 7; h++) {
          if (f * h > 5200) break;
          const w = (TAU * f * h * det) / rate, amp = 0.2 / h ** 1.75; let p = ph[h - 1];
          for (let i = 0; i < o.length; i++) { const t = i / rate; o[i] += amp * Math.sin(p) * (h === 1 ? 1 : Math.min(1, t / (swell * (1 + h * 0.22)))); p += w * (1 + 0.0016 * Math.sin(TAU * vib * t + vp)); }
        }
      }
      for (let i = 0; i < o.length; i++) { const t = i / rate; o[i] *= Math.sin((Math.PI / 2) * Math.min(1, t / swell)) ** 2 * (t > sec ? Math.cos((Math.PI / 2) * Math.min(1, (t - sec) / 0.9)) ** 2 : 1); }
      return o;
    },
    /** 큰 북: 말랑한 채로 친 낮은 가죽. 막의 모드(1 : 1.59 : 2.14)가 섞인다 */
    kick(v) {
      const o = buf(0.42); let p = 0;
      for (let i = 0; i < o.length; i++) { const t = i / rate; p += (TAU * (50 + 62 * Math.exp(-t * 34))) / rate; o[i] = Math.sin(p) * Math.exp(-t * 11) * Math.min(1, t / 0.002); }
      modes(o, 78, [[1.59, 0.14, 0.16], [2.14, 0.09, 0.1], [2.9, 0.05, 0.07]].map((m) => [m[0], m[1] * v, m[2]]));
      const m = lp(noise(0.014), 1300); for (let i = 0; i < m.length; i++) m[i] *= (1 - i / m.length) ** 2;
      return level(add(o, m, 0.3 * v));
    },
    /** 톰: 손으로 두드린 통. 낮게 갈수록 길고 묵직하다 */
    tom(semi, v) {
      const f = hz(semi), o = buf(0.7); let p = 0;
      for (let i = 0; i < o.length; i++) { const t = i / rate; p += (TAU * f * (1 + 0.35 * Math.exp(-t * 30))) / rate; o[i] = Math.sin(p) * Math.exp(-t * 7) * Math.min(1, t / 0.002); }
      modes(o, f, [[1.59, 0.22 * v, 0.2], [2.14, 0.13 * v, 0.13], [2.65, 0.07 * v, 0.09]]);
      const m = lp(noise(0.02), 2200); for (let i = 0; i < m.length; i++) m[i] *= (1 - i / m.length) ** 2;
      return level(add(o, m, 0.35 * v));
    },
    /** 손가락 튕기기 + 손뼉 여럿 (조금씩 어긋나게) */
    snap(v) {
      const o = buf(0.3);
      for (let k = 0; k < 4; k++) {
        const n = noise(0.09), at = Math.round((k ? 0.004 + rnd() * 0.013 : 0) * rate); const f = 1150 + rnd() * 900;
        for (let i = 0; i < n.length; i++) n[i] *= Math.exp(-i / (rate * (0.009 + rnd() * 0.0002)));
        add(o, ring(n, f, 2.6, 5), 0.5, at); add(o, ring(n, f * 1.9, 3, 3), 0.18 * v, at);
      }
      const r = lp(hp(noise(0.24), 500), 2600); for (let i = 0; i < r.length; i++) r[i] *= Math.exp(-i / (rate * 0.05)) * 0.08;
      return level(add(o, r));
    },
    /** 셰이커: 알갱이가 앞뒤로 쓸린다 */
    shaker(v) {
      const n = lp(lp(hp(noise(0.085), 3200), 6400), 9000), L = n.length;
      for (let i = 0; i < L; i++) { const u = i / L; n[i] *= Math.sin(Math.PI * u ** 0.6) ** 2 * (0.7 + 0.3 * rnd()) * v; }
      return n;
    },
    /** 물방울 '폭': 물속 공기방울이 오그라들며 음이 오른다. 뒤에 잔방울 둘 */
    plop(semi, v) {
      const o = buf(0.5);
      const one = (f, at, a, d) => { let p = 0; const s = Math.round(at * rate); for (let i = 0; i + s < o.length; i++) { const t = i / rate; p += (TAU * f * (1 + 0.05 * t / d + 0.34 * (1 - Math.exp(-t * 24)))) / rate; o[i + s] += a * Math.sin(p) * Math.exp(-t / d) * Math.min(1, t / 0.0025); } };
      const f = hz(semi);
      one(f, 0, 0.8 * v, 0.055); one(f * 0.5, 0, 0.35 * v, 0.07); one(f * 1.68, 0.052 + rnd() * 0.02, 0.2 * v, 0.03); one(f * 2.2, 0.1 + rnd() * 0.03, 0.11 * v, 0.022);
      const m = lp(noise(0.03), 1800); for (let i = 0; i < m.length; i++) m[i] *= (1 - i / m.length) ** 2;
      return add(o, m, 0.12 * v);
    },
    /** 휘익: 바람이 가까워졌다 지나간다. peak는 가장 센 때(0~1) */
    whoosh(sec, peak, lo, hi) {
      const x = noise(sec), o = buf(sec); let a = 0, b = 0, c = 0;
      for (let i = 0; i < x.length; i++) {
        const u = i / x.length, e = u < peak ? (u / peak) ** 2.2 : ((1 - u) / (1 - peak)) ** 1.6;
        const f = lo * (hi / lo) ** (u < peak ? u / peak : 1 - 0.45 * (u - peak) / (1 - peak)), k = 1 - Math.exp((-TAU * f) / rate), k2 = 1 - Math.exp((-TAU * f * 0.35) / rate);
        a += k * (x[i] - a); b += k * (a - b); c += k2 * (b - c); o[i] = (b - c) * e * 2.4;
      }
      return o;
    },
    /** 낮은 울림: 문이 닫히듯 부드러운 '쿵' */
    boom(v) {
      const o = buf(1.5); let p = 0;
      for (let i = 0; i < o.length; i++) { const t = i / rate; p += (TAU * (41 + 34 * Math.exp(-t * 9))) / rate; o[i] = v * Math.sin(p) * Math.exp(-t * 2.9) * Math.min(1, t / 0.006); }
      const m = lp(lp(noise(0.5), 380), 380); for (let i = 0; i < m.length; i++) m[i] *= Math.exp(-i / (rate * 0.11));
      return add(o, m, 1.4 * v);
    },
    /** 작은 방의 울림: 첫 되울림 몇 개 뒤에, 높은 소리부터 스러지는 꼬리. 좌우가 다르다 */
    room(sec = 1.7, pre = 0.016) {
      return [0, 1].map(() => {
        const o = buf(sec + pre);
        for (let k = 0; k < 9; k++) o[Math.round((pre * 0.4 + 0.006 + k * k * 0.0011 + rnd() * 0.004) * rate)] += (rnd() < 0.5 ? -1 : 1) * 0.42 * 0.8 ** k;
        for (const [f0, f1, t60, g] of [[90, 500, 1, 0.8], [500, 1800, 0.86, 0.75], [1800, 4500, 0.58, 0.5], [4500, 9000, 0.34, 0.26]]) {
          const n = lp(hp(noise(sec), f0), f1);
          for (let i = 0; i < n.length; i++) n[i] *= g * 0.24 * Math.exp((-6.91 * i) / (t60 * sec * rate)) * Math.min(1, i / (rate * 0.012));
          add(o, n, 1, Math.round(pre * rate));
        }
        return o;
      });
    },
  };
  return I;
};
