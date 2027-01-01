/**
 * 이야기 영상의 그림 재료: 게임의 벡터 원화(tools/build-art.mjs)를 부위별로 나눠 인형으로 만든다.
 * 새 그림 파일은 없다. 여기서 만든 SVG 글을 영상 화면(page)이 필요한 크기로 구워 쓴다.
 */
import { INK, rng, n1, spark, lin, rad, blur, svg, sceneKit, sceneDefs, moonArt, moonDefs, hero, HEROES, foe, bubbleFig, blockSvg, bumperSvg, kegSvg, charm } from "../build-art.mjs";

/** 몸 반지름 100인 그림을 담는 칸: 가로 -200~200, 세로 -260~140 */
const cell = (body, defs = "", box = [-200, -260, 400, 400]) => `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2]}" height="${box[3]}" viewBox="${box.join(" ")}">${defs}${body}</svg>`;
const cut = (s, from, to = s.length) => s.slice(from, to);
const at = (s, key, from = 0) => {
  const i = s.indexOf(key, from);
  if (i < 0) throw new Error(`원화에서 못 찾음: ${key}`);
  return i;
};
/** 앞손이 시작되는 곳 (그 앞은 모자) */
const HAND = { olly: 'cx="-88" cy="50" r="21"', fizzy: 'cx="-86" cy="54" r="21"', cue: 'cx="-90" cy="58" r="21"', boomer: 'cx="-88" cy="56" r="21"' };

/** 한 명을 겹겹이 나눈다. 얼굴은 비워 두고 화면에서 살아 있게 그린다 */
function puppet(id) {
  const s = hero(id, { w: 8.5, fine: true, key: "s" });
  const d1 = at(s, "</defs>") + 7;
  const defs = cut(s, 0, d1);
  const feet = at(s, '<ellipse cx="-40" cy="96"');
  const foot2 = at(s, '<ellipse cx="40" cy="96"');
  const body = at(s, '<path d="M0 -99C58 -99', feet);
  const top = at(s, "</g>\n    ", body) + 5;
  const out = { base: cell(cut(s, d1, top), defs), top: cell(cut(s, top), defs) };
  if (!HAND[id]) return out;
  const hand = s.lastIndexOf("<circle", at(s, HAND[id], top));
  const handEnd = at(s, "/>", hand) + 2;
  let hat = cut(s, top, hand);
  Object.assign(out, {
    back: cell(cut(s, d1, feet), defs),
    footL: cell(cut(s, feet, foot2), defs),
    footR: cell(cut(s, foot2, body), defs),
    body: cell(cut(s, body, top), defs),
    hand: cell(cut(s, hand, handEnd), defs),
    prop: cell(cut(s, handEnd), defs),
  });
  if (id === "olly") {
    // 머리 위 짝꿍은 떼어 낸다: 이 이야기의 또 다른 주인공이다
    const b = at(hat, '<g transform="translate(26 -127)">');
    let pal = cut(hat, b).replace('translate(26 -127)', "translate(0 0)");
    hat = cut(hat, 0, b);
    pal = pal.replace(/<circle cx="-11" cy="4"[^>]*\/>/, "").replace(/<circle cx="13" cy="4"[^>]*\/>/, "").replace(/<path d="M-4 14Q1 19 6 14"[^>]*\/>/, "");
    out.pal = cell(pal, defs, [-60, -70, 120, 120]);
  }
  out.hat = cell(hat, defs);
  return out;
}

/** 색 방울의 몸 (눈과 입은 화면에서 그린다) */
function bubbleBody(color) {
  const s = bubbleFig(color, `s${color}`, [0, 0], 9);
  return cell(cut(s, 0, at(s, '<ellipse cx="-34" cy="-8"')), "", [-115, -115, 230, 230]);
}
/** 대왕 둘: 눈을 떼어 낸 장식 */
function boss(id) {
  let s = foe(id, 6);
  if (id === "moon_bubble") {
    const a = at(s, '<g transform="scale(-1 1)">');
    const b = at(s, "</g>", at(s, '<g transform="scale(1 1)">')) + 4;
    s = cut(s, 0, a) + cut(s, b);
  } else {
    // 흰자 둘과 눈동자를 지운다 (눈썹과 콧수염은 남긴다)
    const a = at(s, '<ellipse cx="-34" cy="-10"');
    const b = at(s, "<path d=\"M-60 -40Q", a);
    s = cut(s, 0, a) + cut(s, b);
    // 왕관은 따로 난다
    const c0 = at(s, '<path d="M-74 -56L-94 -114');
    const c1 = at(s, '<path d="M-60 -40Q');
    return { crown: cell(cut(s, c0, c1), s.slice(0, s.indexOf("</defs>") + 7)), rest: cell(cut(s, 0, c0) + cut(s, c1)) };
  }
  return { rest: cell(s) };
}

/* ── 풍경: 겹마다 따로 구워 서로 다른 빠르기로 흐르게 한다 ── */
const PAL = {
  night: { sky: [[0, "#070820"], [0.3, "#10123f"], [0.58, "#241a63"], [0.8, "#4a2680"], [1, "#8a3f9c"]], back: ["#5a3fa8", "#50389f", "#4a3598"], mid: ["#3f2f96", "#4a3196", "#372a8c"], glow: "#ff8fcf" },
  dawn: { sky: [[0, "#5f8dff"], [0.36, "#b79bf0"], [0.6, "#ffa6cf"], [0.82, "#ffd0a8"], [1, "#ffe9a8"]], back: ["#c08ae8", "#b67ee0", "#cf8fe0"], mid: ["#9a74e0", "#a878e4", "#8f6cdc"], glow: "#fff0b0" },
  storm: { sky: [[0, "#0b0f1e"], [0.35, "#1c2438"], [0.7, "#384560"], [1, "#66788e"]], back: ["#4c5a76", "#42506c", "#51607c"], mid: ["#36435e", "#3b4966", "#323e58"], glow: "#a8c4dc" },
  // 4컷 포도 젤리 길, 6컷 핀볼 꽃밭: 게임의 그 스테이지 빛깔을 하늘과 언덕에 섞는다
  grape: { sky: [[0, "#12061f"], [0.3, "#2a0f45"], [0.58, "#521a68"], [0.8, "#8a2c86"], [1, "#c8569c"]], back: ["#7e3a9c", "#70328e", "#8842a4"], mid: ["#5c2880", "#66308a", "#542276"], glow: "#ff7ad0" },
  meadow: { sky: [[0, "#04121f"], [0.3, "#0a2a3c"], [0.58, "#125056"], [0.8, "#2a8070"], [1, "#6fb890"]], back: ["#2c8076", "#24706a", "#338a7c"], mid: ["#1c5e5c", "#226862", "#185452"], glow: "#8ff5c0" },
  palace: { sky: [[0, "#0a0626"], [0.4, "#22104e"], [0.75, "#561f74"], [1, "#94357e"]], back: ["#4a2482", "#431f78", "#52288a"], mid: ["#341a6a", "#3a1d72", "#2f1762"], glow: "#ff6fb5" },
};
function sky(name, stars) {
  const [W, H] = [2300, 1700];
  const r = rng(41);
  const p = PAL[name];
  let s = "";
  if (stars)
    for (let i = 0; i < 620; i++) s += `<circle cx="${n1(r() * W)}" cy="${n1(r() * H * 0.8)}" r="${n1(0.6 + r() * r() * 2.1)}" fill="${["#ffffff", "#ffffff", "#ffd9ef", "#bdefff", "#fff0b8"][Math.floor(r() * 5)]}" fill-opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`;
  return svg(W, H, `<defs>${lin("sky", p.sky)}${blur("neb", 90)}
    <filter id="mist" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0022 0.0042" numOctaves="4" seed="23"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.6 0 0 0 -1.05"/></filter>
    <mask id="mw"><g filter="url(#neb)"><path d="M-100 1300L2400 420" stroke="#fff" stroke-width="420"/></g></mask></defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <g filter="url(#neb)"><ellipse cx="380" cy="900" rx="520" ry="260" fill="${p.glow}" fill-opacity="0.2"/><ellipse cx="1800" cy="1100" rx="560" ry="230" fill="${p.glow}" fill-opacity="0.22"/><ellipse cx="1500" cy="420" rx="620" ry="330" fill="#42a5ff" fill-opacity="${name === "dawn" ? 0.1 : 0.2}"/></g>
    <g mask="url(#mw)"><rect width="${W}" height="${H}" filter="url(#mist)" fill="#fff" opacity="${name === "dawn" ? 0.4 : 0.15}"/></g>${s}`);
}
/** 먼 언덕(성·막대사탕이 서 있다)과 가까운 언덕. 폭 3200, 높이 760. 땅선은 y 500쯤 */
function hills(name, layer, castle = 0) {
  const [W, H] = [3200, 760];
  const p = PAL[name];
  const kit = sceneKit(rng(layer === "back" ? 7 : 19), W, H);
  const { dome, lolly, tower } = kit;
  let s = "";
  if (LANDFORM[name]) s = LANDFORM[name](kit, p, layer);
  else if (layer === "back") {
    if (castle) s += `<g transform="translate(${castle - 300 * 1.25} ${420 - 850 * 1.25}) scale(1.25)">${tower(214, 850, 20, 130, "#c25fae")}${tower(394, 850, 20, 118, "#6a70dc")}${tower(256, 850, 25, 186, "#6a70dc")}${tower(352, 850, 24, 170, "#c25fae")}${tower(304, 850, 33, 232, "#e86ab2")}</g>`;
    s += [[100, 470, 330, 200, 0, ""], [660, 480, 380, 150, 1, "dot"], [1240, 490, 420, 170, 2, ""], [1840, 480, 380, 210, 0, "stripe"], [2420, 490, 420, 150, 1, "dot"], [3010, 470, 360, 220, 2, ""]].map(([x, b, w, h, c, d]) => dome(x, b, w, h, p.back[c], d)).join("");
    s = `${lolly(420, 250, 40, "#42a5ff", -6)}${lolly(930, 300, 34, "#ffd43b", 5)}${lolly(1590, 240, 46, "#ff6fb5", -4)}${lolly(2180, 280, 38, "#3ddc84", 6)}${lolly(2760, 250, 44, "#42a5ff", -5)}${s}`;
  } else {
    s = `${lolly(250, 250, 58, "#ff6fb5", 6)}${lolly(1120, 330, 48, "#3ddc84", -7)}${lolly(1990, 260, 56, "#ffd43b", 5)}${lolly(2890, 300, 60, "#ff6fb5", -6)}`;
    s += [[320, 560, 430, 200, 0, "stripe"], [980, 580, 420, 150, 1, "dot"], [1640, 570, 440, 190, 2, "cream"], [2280, 580, 430, 150, 0, "dot"], [2920, 560, 430, 210, 1, "stripe"]].map(([x, b, w, h, c, d]) => dome(x, b, w, h, p.mid[c], d)).join("");
  }
  return svg(W, H, `<defs>${lin("wall", [[0, "#48379a"], [0.55, "#6450b8"], [1, "#8a74da"]], 0, 0, 1, 0)}${kit.defs()}</defs>${s}`);
}
/** 컷마다 다른 땅의 생김새: 젤리 길은 낮고 넓게, 폭풍은 깎아지른 바위, 꽃밭은 둥근 덤불 */
const LANDFORM = {
  grape({ dome, lolly }, p, layer) {
    if (layer === "back")
      return `${lolly(560, 330, 38, "#ffd43b", 5)}${lolly(2330, 320, 42, "#ff6fb5", -5)}` + [[420, 520, 760, 120, 0, "stripe"], [1560, 530, 700, 92, 1, ""], [2700, 520, 760, 134, 2, "stripe"]].map(([x, b, w, h, c, d]) => dome(x, b, w, h, p.back[c], d)).join("");
    return `${lolly(1190, 350, 54, "#7ee8ff", 6)}` + [[700, 600, 800, 128, 0, "cream"], [1900, 606, 640, 96, 1, "dot"], [2900, 600, 620, 132, 2, "cream"]].map(([x, b, w, h, c, d]) => dome(x, b, w, h, p.mid[c], d)).join("");
  },
  storm(_, p, layer) {
    // 봉우리마다 밝은 면과 그늘진 면: 게임의 블록처럼 각지게
    const rock = (x, w, top, tilt, col) => {
      const l = x - w;
      const r = x + w;
      const a = [[l, 780], [l + w * 0.22, top + 150], [l + w * 0.5, top + 96], [x + tilt - w * 0.24, top], [x + tilt + w * 0.2, top + 14], [x + w * 0.52, top + 128], [r - w * 0.16, top + 176], [r, 780]];
      const d = (q) => `M${q.map(([u, v]) => `${n1(u)} ${n1(v)}`).join("L")}Z`;
      const lit = [a[1], a[2], a[3], [x + tilt - w * 0.04, top + 78], [x - w * 0.3, top + 214], [l + w * 0.34, 780], [l, 780]];
      const face = [a[3], a[4], [x + w * 0.24, top + 118], [x + tilt - w * 0.04, top + 78]];
      return `<path d="${d(a)}" fill="${col}"/><path d="${d(lit)}" fill="#fff" fill-opacity="0.075"/><path d="${d(face)}" fill="#fff" fill-opacity="0.16"/><path d="M${a.slice(1, 7).map(([u, v]) => `${n1(u)} ${n1(v)}`).join("L")}" fill="none" stroke="#dbe8f4" stroke-opacity="0.32" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    };
    if (layer === "back") return [[180, 210, 190, 20, 0], [620, 170, 300, -26, 1], [960, 240, 120, 34, 2], [1400, 180, 270, -10, 0], [1790, 250, 80, -30, 1], [2240, 190, 250, 26, 2], [2620, 230, 150, 10, 0], [3040, 200, 230, -20, 1]].map(([x, w, t, k, c]) => rock(x, w, t, k, p.back[c])).join("");
    return [[60, 240, 400, 20, 0], [520, 190, 470, -20, 1], [1010, 260, 380, 30, 2], [1500, 170, 490, 0, 0], [1960, 250, 390, -36, 1], [2440, 200, 470, 20, 2], [2960, 270, 370, 0, 0]].map(([x, w, t, k, c]) => rock(x, w, t, k, p.mid[c])).join("");
  },
  meadow(_, p, layer) {
    // 덤불: 겹친 동그라미. 군데군데 게임의 꽃 범퍼를 닮은 작은 꽃
    const r = rng(layer === "back" ? 31 : 57);
    const back = layer === "back";
    let out = "";
    for (let k = 0; k < (back ? 9 : 8); k++) {
      const x = 120 + k * (back ? 370 : 420) + r() * 90;
      const base = back ? 520 : 610;
      const q = (back ? 118 : 104) + r() * 44;
      const col = p[layer][k % 3];
      const puffs = [[-1.25, 0.28, 0.72], [-0.62, -0.3, 0.86], [0.12, -0.62, 1], [0.86, -0.22, 0.82], [1.4, 0.34, 0.66], [0, 0.4, 1.3]].map(([a, b, c]) => [x + a * q, base - q * 0.3 + b * q, q * c]);
      out += `<g fill="${col}">${puffs.map(([a, b, c]) => `<circle cx="${n1(a)}" cy="${n1(b)}" r="${n1(c)}"/>`).join("")}<rect x="${n1(x - q * 1.9)}" y="${n1(base)}" width="${n1(q * 3.8)}" height="400"/></g>`;
      out += puffs.slice(0, 5).map(([a, b, c]) => `<path d="M${n1(a - c * 0.7)} ${n1(b - c * 0.42)}Q${n1(a - c * 0.36)} ${n1(b - c * 0.9)} ${n1(a + c * 0.12)} ${n1(b - c * 0.84)}" fill="none" stroke="#dcffe9" stroke-opacity="0.3" stroke-width="7" stroke-linecap="round"/>`).join("");
      for (let i = 0; i < 4; i++) {
        const [fx, fy, s] = [x + (r() * 2 - 1) * q * 1.3, base - q * (0.05 + r() * 0.6), (back ? 7 : 10) + r() * 4];
        const petals = Array.from({ length: 6 }, (_, j) => `<circle cx="${n1(fx + Math.cos((j * Math.PI) / 3) * s)}" cy="${n1(fy + Math.sin((j * Math.PI) / 3) * s)}" r="${n1(s * 0.66)}"/>`).join("");
        out += `<g fill="${["#ff92cf", "#ffd9f0", "#ffe14d", "#ff92cf"][i]}" opacity="${back ? 0.55 : 0.8}">${petals}</g><circle cx="${n1(fx)}" cy="${n1(fy)}" r="${n1(s * 0.6)}" fill="#ffcf2e" opacity="${back ? 0.6 : 0.9}"/>`;
      }
    }
    // 덤불 사이가 비지 않게
    return `<rect x="0" y="${back ? 540 : 630}" width="3200" height="300" fill="${p[layer][1]}"/>${out}`;
  },
};
function cloudSvg(kind) {
  const kit = sceneKit(rng(3), 400, 200);
  return svg(400, 160, `<defs>${sceneDefs()}</defs>${kit.cloud(200, 110, 1.05, kind, 1)}`);
}
/** 무지개 궁전의 뜰: 가까운 탑들 */
function palace() {
  const kit = sceneKit(rng(5), 2600, 1200);
  const { tower } = kit;
  const t = (x, k, h, c) => `<g transform="translate(${x} 1160) scale(${k})">${tower(0, 0, 34, h, c)}</g>`;
  return svg(2600, 1200, `<defs>${lin("wall", [[0, "#3a2472"], [0.55, "#583c9c"], [1, "#7c5cc4"]], 0, 0, 1, 0)}</defs>
    ${t(330, 3, 250, "#8a3a96")}${t(90, 2.6, 330, "#4a4aa8")}${t(620, 2.3, 210, "#4a4aa8")}${t(2270, 3, 250, "#8a3a96")}${t(2510, 2.6, 330, "#4a4aa8")}${t(1980, 2.3, 210, "#4a4aa8")}${t(880, 1.7, 180, "#a8448e")}${t(1720, 1.7, 180, "#a8448e")}`);
}
const moon = () => svg(900, 900, `<defs>${sceneDefs().replace(/<linearGradient id="sky"[\s\S]*?<\/linearGradient>/, "")}${blur("b46", 46)}${moonDefs(450, 450, 156)}</defs>${moonArt(450, 450, 156)}`);

/** 화면에 보낼 모든 원화 { 이름: svg } */
export function artwork() {
  const out = {};
  for (const id of Object.keys(HEROES)) for (const [k, v] of Object.entries(puppet(id))) out[`${id}.${k}`] = v;
  for (const c of ["red", "blue", "yellow", "green"]) out[`bubble.${c}`] = bubbleBody(c);
  out["charm.stone"] = cell(charm("stone"), "", [-170, -210, 340, 340]);
  for (const [k, v] of Object.entries(boss("moon_bubble"))) out[`moonking.${k}`] = v;
  for (const [k, v] of Object.entries(boss("rainbow_king"))) out[`king.${k}`] = v;
  out.block = blockSvg();
  out.bumper = bumperSvg();
  out.keg = kegSvg();
  out.moon = moon();
  for (const n of ["night", "dawn", "storm", "palace", "grape", "meadow"]) {
    out[`sky.${n}`] = sky(n, n !== "dawn");
    out[`back.${n}`] = hills(n, "back", n === "night" || n === "dawn" ? 640 : 0);
    out[`mid.${n}`] = hills(n, "mid");
  }
  out["cloud.pink"] = cloudSvg("cl1");
  out["cloud.blue"] = cloudSvg("cl2");
  out.palace = palace();
  // 카메라 바로 앞의 흐린 것들: 언덕 등과 막대사탕 (깊이)
  for (const [n, c, l] of [["night", "#1c1258", "#6a3f9c"], ["grape", "#3a0f5c", "#b0489c"], ["storm", "#0c1220", "#4a5a74"], ["meadow", "#07303c", "#1f7a70"], ["palace", "#1c0a40", "#7a2f74"], ["dawn", "#7a55c4", "#ffb0d8"]])
    out[`fore.${n}`] = svg(700, 520, `<defs>${blur("f", 9)}</defs><g filter="url(#f)"><path d="M500 560V240" stroke="${l}" stroke-width="16" stroke-linecap="round"/><circle cx="500" cy="170" r="84" fill="${l}"/><path d="M500 110A60 60 0 0 1 560 170" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="16" stroke-linecap="round"/><path d="M-60 560V430C-60 330 60 290 200 290S470 340 480 440V560Z" fill="${c}"/><path d="M330 560V470C340 410 420 390 500 390S640 420 650 480V560Z" fill="${c}"/></g>`);
  // 떼가 덮는 작은 집 (메뉴 배경의 성과 같은 탑 셋)
  const { tower } = sceneKit(rng(5), 400, 460);
  const wall = `<defs>${lin("wall", [[0, "#48379a"], [0.55, "#6450b8"], [1, "#8a74da"]], 0, 0, 1, 0)}</defs>`;
  const home = `${tower(110, 400, 34, 120, "#6a70dc")}${tower(292, 400, 34, 142, "#c25fae")}${tower(200, 400, 48, 200, "#e86ab2")}`;
  out.house = svg(400, 460, wall + home);
  out.housedark = svg(400, 460, wall + home.replaceAll("#ffe08a", "#1c1450"));
  return out;
}
export { INK, spark, rad };
if (process.argv[1]?.endsWith("story/art.mjs")) for (const [k, v] of Object.entries(artwork())) console.log(k, v.length);
