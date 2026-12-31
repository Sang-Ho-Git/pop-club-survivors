/** 악기 점검: 음높이(센트 어긋남)·봉우리·길이·밝기를 숫자로. node tools/promo/instruments-check.mjs */
import { readFileSync } from "node:fs";
const w = {};
new Function("window", readFileSync(new URL("./instruments.js", import.meta.url), "utf8"))(w);
const rate = 48000;
let a = 7;
const I = w.promoInstruments(rate, () => { a = (a * 16807) % 2147483647; return a / 2147483647; });
const list = { marimba: [[-5, 0.8], [7, 0.8], [19, 0.8]], kalimba: [[0, 0.8], [12, 0.8], [24, 0.8]], celesta: [[24, 0.8], [36, 0.8]], pizz: [[7, 0.6], [16, 0.6], [24, 0.6]], bass: [[-24, 0.9, 0.5], [-19, 0.9, 0.5], [-12, 0.9, 0.5]], keys: [[0, 0.7, 0.4], [12, 0.7, 0.4]], pad: [[0, 1.6], [12, 1.6]], kick: [[1]], tom: [[-27, 1], [-20, 1], [-15, 1]], snap: [[1]], shaker: [[1]], plop: [[0, 1]], boom: [[1]] };
const mag = (x, f) => { let c = 0, s = 0; const n = Math.min(x.length, rate * 0.5); for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); c += h * x[i] * Math.cos((2 * Math.PI * f * i) / rate); s += h * x[i] * Math.sin((2 * Math.PI * f * i) / rate); } return Math.hypot(c, s); };
for (const [name, args] of Object.entries(list)) for (const g of args) {
  const x = I[name](...g);
  let peak = 0, e = 0, last = 0, num = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  x.forEach((v, i) => { e += v * v; if (Math.abs(v) > peak * 0.03) last = i; if (i) num += (v - x[i - 1]) ** 2; });
  let cents = "";
  if (!["kick", "tom", "snap", "shaker", "plop", "boom"].includes(name)) { const f = 261.626 * 2 ** (g[0] / 12); let best = [0, 0]; for (let c = -60; c <= 60; c += 1) { const m = mag(x, f * 2 ** (c / 1200)); if (m > best[1]) best = [c, m]; } cents = `${best[0]}센트`; }
  console.log(name.padEnd(8), JSON.stringify(g).padEnd(16), `봉우리 ${peak.toFixed(2)}`, `길이 ${(last / rate).toFixed(2)}초`, `밝기 ${Math.round((Math.sqrt(num / e) * rate) / (2 * Math.PI))}Hz`, cents);
}
