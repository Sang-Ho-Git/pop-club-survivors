/**
 * 촬영 페이지에 먼저 넣는 것 (addInitScript):
 *  1) 손으로 넘기는 시계: performance.now·Date·타이머·requestAnimationFrame이 모두 __go(ms)로만 흐른다. CSS 움직임도 같은 시계에 맞춘다
 *  2) 난수 고정
 *  3) 소리 적기: 게임이 낸 효과음의 이름·인자·시각 (소리는 나중에 tools/promo/sound.mjs가 게임의 합성기로 굽는다)
 *  4) 사람 손: 사람처럼 늦고, 살짝 빗나갔다 고치고, 멈칫하는 마우스와 키보드를 게임의 실제 입력(마우스 자리·키)으로 넣는다
 * 같은 설정이면 언어·그리기와 상관없이 같은 판이 나온다 (사람 손은 제 난수만 쓴다).
 */
(() => {
  /* ── 난수 ── */
  const mulberry = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Math.random = mulberry(1);
  window.__seed = (n) => { Math.random = mulberry(n); };

  /* ── 시계 ── */
  const BASE = Date.parse("2026-12-26T12:00:00Z");
  let T = 1000;
  let ids = 1;
  let rafs = [];
  const timers = new Map();
  performance.now = () => T;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...a) { a.length ? super(...a) : super(BASE + T); }
    static now() { return BASE + T; }
  };
  window.requestAnimationFrame = (f) => { rafs.push([ids, f]); return ids++; };
  window.cancelAnimationFrame = (id) => { rafs = rafs.filter((r) => r[0] !== id); };
  window.setTimeout = (f, ms = 0, ...a) => { timers.set(ids, { at: T + Math.max(0, +ms || 0), f, a }); return ids++; };
  window.setInterval = (f, ms = 0, ...a) => { const every = Math.max(1, +ms || 0); timers.set(ids, { at: T + every, every, f, a }); return ids++; };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  const born = new WeakMap();
  /** CSS 움직임을 가짜 시계에 맞춘다: 처음 본 때를 0으로 */
  const syncCss = () => {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) { born.set(a, T); a.pause(); }
      const t = T - born.get(a);
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (t >= end) { try { a.finish(); } catch { a.currentTime = t; } } else a.currentTime = t;
    }
  };
  window.__frame = 0;
  window.__go = (ms = 1000 / 60, css = true) => {
    const to = T + ms;
    for (let guard = 0; guard < 10000; guard++) {
      let due = null;
      for (const [id, t] of timers) if (t.at <= to && (!due || t.at < due[1].at)) due = [id, t];
      if (!due) break;
      T = Math.max(T, due[1].at);
      if (due[1].every) due[1].at += due[1].every; else timers.delete(due[0]);
      due[1].f(...due[1].a);
    }
    T = to;
    const now = rafs;
    rafs = [];
    window.__frame++;
    window.__hand?.();
    for (const [, f] of now) f(T);
    if (css) syncCss();
  };

  // 여러 판을 함께 돌리면 창 초점이 오가며 게임이 멈추거나 키가 풀린다: 초점 소식을 막는다 (막지 않으니 같은 판이 가끔 갈라졌다)
  window.__blurs = 0;
  for (const kind of ["blur", "focus", "visibilitychange", "pagehide"]) for (const at of [window, document]) at.addEventListener(kind, (e) => { if (e.target === window || e.target === document) { window.__blurs++; e.stopImmediatePropagation(); } }, true);
  document.hasFocus = () => true;

  /* ── 소리 ── */
  window.AudioContext = class { constructor() { throw new Error("촬영 중에는 소리를 내지 않고 적기만 한다"); } };
  window.__sounds = [];
  window.__heard = (name, args) => window.__sounds.push([window.__frame, name, args]);

  /* ── 게임 상태 베끼기 (앞을 내다볼 때) ── */
  let known = null;
  const isData = (o) => {
    if (!known) {
      known = new Set();
      const walk = (v) => {
        if (!v || typeof v !== "object" || known.has(v)) return;
        known.add(v);
        for (const c of Object.values(v)) walk(c);
      };
      window.__promo.data.forEach(walk);
    }
    return known.has(o);
  };
  const copy = (g) => {
    const seen = new Map();
    const c = (v) => {
      if (v === null || typeof v !== "object" || isData(v)) return v;
      const k = seen.get(v);
      if (k) return k;
      let o;
      if (Array.isArray(v)) { o = new Array(v.length); seen.set(v, o); for (let i = 0; i < v.length; i++) o[i] = c(v[i]); return o; }
      if (v instanceof Map) { o = new Map(); seen.set(v, o); for (const [a, b] of v) o.set(c(a), c(b)); return o; }
      if (v instanceof Set) { o = new Set(); seen.set(v, o); for (const a of v) o.add(c(a)); return o; }
      o = Object.create(Object.getPrototypeOf(v)); seen.set(v, o);
      for (const a in v) o[a] = v[a] === g.stage || a === "enemyDefs" ? v[a] : c(v[a]);
      return o;
    };
    return c(g);
  };

  /* ── 사람 손 ── */
  const P = () => window.__promo;
  /** 화면 자리는 늘 1920×1080으로 센다 (2배 해상도로 찍어도 같은 판이 나오게) */
  const V = () => { const v = P().view(), k = P().px(); return { camX: v.camX, camY: v.camY, scale: v.scale / k }; };
  let H = null;
  const rnd = (a, b) => a + (b - a) * H.r();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - H.r())) * Math.cos(2 * Math.PI * H.r());
  const minJerk = (t) => t * t * t * (10 - 15 * t + 6 * t * t);
  const DIRS = [[0, 0], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];

  /** 노리는 무리의 지금 가운데 (살아 있는 것만) */
  const spot = (g, ids) => {
    let x = 0, y = 0, n = 0;
    for (const e of g.enemies) if (!e.dead && ids.has(e.id)) { x += e.x; y += e.y; n++; }
    return n ? { x: x / n, y: y / n } : null;
  };
  /** 겨눌 자리 (월드). bank면 던지는 각도 쪽 */
  const aimAt = (g, s) => {
    if (s.ang !== undefined) return { x: g.player.x + Math.cos(s.ang) * s.len + s.ex, y: g.player.y + Math.sin(s.ang) * s.len + s.ey };
    const c = spot(g, s.ids);
    if (c) s.last = c;
    return { x: s.last.x + s.ex, y: s.last.y + s.ey };
  };
  const moveVec = () => DIRS[H.dir];

  /** 던졌다고 치고 앞을 돌려 본다. 돌려주는 값: 그 공이 부른 팡들 */
  const foresee = (g, s, wait, more = 100) => {
    const c = copy(g);
    const p = P();
    const [mx, my] = s.still ? [0, 0] : moveVec();
    const out = { pops: 0, depth: 0, first: 0, cushions: 0, size: 0, score: 0, hurt: 0 };
    let root = false;
    const chief = c.enemies.find((e) => !e.dead && e.rank === "boss");
    const hp0 = chief?.hp ?? 0;
    for (let i = 0; i < wait + more; i++) {
      const hit = i === wait;
      let a;
      if (hit) a = aimAt(c, { ...s });
      p.step(c, { moveX: mx, moveY: my, whistle: false, aimX: a?.x, aimY: a?.y, throwBall: hit, swapBall: i === 0 && s.swap });
      if (c.choices.length) c.choiceWait = true;
      if (i < wait) continue;
      for (const e of c.events) {
        if (e.type === "player-hit") out.hurt++;
        if (e.type !== "pop") continue;
        if (!root && e.by === "ball") { root = true; out.first = i - wait; out.cushions = e.cushions; out.size = e.size; }
        out.pops += e.size;
        out.depth = Math.max(out.depth, e.chainDepth + 1);
      }
      if (c.phase !== "play" || c.player.dead) break;
    }
    out.score = (root ? 6 : 0) + out.pops + (out.depth > 1 ? out.depth * out.depth * 1.4 : 0) + (root ? [0, 5, 12, 26][Math.min(3, out.cushions)] * H.cfg.cushion : 0) - out.hurt * 3;
    // 대장: 많이 깎을수록, 쓰러뜨리면 크게
    if (chief) out.score += Math.min(40, ((hp0 - Math.max(0, chief.hp)) / chief.maxHp) * 400) + (chief.dead || chief.hp <= 0 ? 60 : 0);
    return out;
  };

  /** 어디로 던질지 고른다. 늘 가장 좋은 것을 고르지는 않는다 */
  const plan = (g) => {
    const p = g.player;
    const v = V();
    const b = g.ball;
    if (!b) return null;
    const list = [];
    let twin = null;
    const hw = 960 / v.scale, hh = 540 / v.scale;
    const seen = (x, y) => Math.abs(x - v.camX) < hw * 0.92 && Math.abs(y - v.camY) < hh * 0.86;
    for (const [color, swap] of b.current === b.next ? [[b.current, false]] : [[b.current, false], [b.next, true]]) {
      const near = [];
      for (const c of P().readyClusters(g, color, 1)) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d > 620 || d < 40 || !seen(c.x, c.y)) continue;
        near.push({ ids: new Set(c.ids), last: { x: c.x, y: c.y }, swap, d, w: (Math.min(c.ids.length, 6) + (c.ids.length > 1 ? 3 : 0)) / (200 + d) });
      }
      near.sort((x, y) => y.w - x.w);
      list.push(...near.slice(0, swap ? 3 : 5));
      if (H.cfg.cushion > 0) {
        // 칸 나눔(grid)은 지난 틱 것이라 베낀 판에서 다시 나눈 뒤 묻는다
        if (!twin) P().rebuildGrid(twin = copy(g));
        const bank = P().bankShots(twin, 1, 3).filter((x) => x.color === color).sort((x, y) => y.cushions * 2 + y.size - x.cushions * 2 - x.size).slice(0, H.cfg.cushion > 1 ? 8 : 3);
        for (const k of bank) list.push({ ang: k.ang, len: rnd(170, 290), swap, still: true, d: 240, bank: k.cushions });
      }
    }
    // 대장의 약점 색 공이 손에 있으면 (비틀거릴 때는 아무 색이나) 몸을 노린다
    for (const e of g.enemies) {
      if (e.dead || e.rank !== "boss" || !e.boss || e.boss.shield > 0 || !seen(e.x, e.y)) continue;
      for (const [color, swap] of [[b.current, false], [b.next, true]]) if (e.boss.groggy > 0 || e.boss.weak === color) list.push({ ids: new Set([e.id]), last: { x: e.x, y: e.y }, swap, d: Math.hypot(e.x - p.x, e.y - p.y) });
    }
    if (!list.length) return null;
    const m = H.at;
    for (const s of list) {
      // 손의 빠르기: 멀수록 오래 (피츠의 법칙), 도착하면 살짝 어긋나 있고 한 번 고친 뒤 누른다
      const q = aimAt(g, { ...s, ex: 0, ey: 0 });
      const far = Math.hypot((q.x - v.camX) * v.scale + 960 - m.x, (q.y - v.camY) * v.scale + 540 - m.y);
      s.t1 = Math.round((0.1 + 0.075 * Math.log2(far / 40 + 1)) * 60 * rnd(0.85, 1.3) * H.cfg.slow);
      s.t2 = H.r() < 0.6 ? Math.round(rnd(5, 11)) : 0;
      s.t3 = Math.round(rnd(3, 9) * H.cfg.slow);
      s.wait = Math.max(s.t1 + s.t2 + s.t3, Math.ceil(b.cd * 60) + 1);
      const miss = (H.cfg.wobble * (6 + far * 0.03)) / v.scale;
      s.ox = gauss() * miss * 1.5; s.oy = gauss() * miss * 1.5;
      if (s.t2 === 0) { s.ox *= 0.45; s.oy *= 0.45; }
      s.ex = s.t2 ? s.ox * 0.22 : s.ox; s.ey = s.t2 ? s.oy * 0.22 : s.oy;
      if (s.ang !== undefined) { s.ex *= 0.35; s.ey *= 0.35; }
    }
    const blunt = H.r() < H.cfg.blunt;
    if (blunt) return list[0];
    for (const s of list) s.see = foresee(g, s, s.wait);
    list.sort((x, y) => y.see.score - x.see.score);
    return list[0];
  };

  /** 어느 쪽으로 걸을지: 0.6초 뒤가 덜 붐비는 쪽. 하던 쪽을 더 좋아한다 */
  const steer = (g) => {
    const p = g.player;
    const sp = 160 * (p.stats.move_speed || 1);
    let best = 0, bv = -Infinity;
    const boss = g.enemies.find((e) => !e.dead && e.rank === "boss");
    const loot = [...g.bombs, ...g.golds, ...g.chests].filter((b) => Math.hypot(b.x - p.x, b.y - p.y) < 260);
    const dodge = P().dodge(g);
    // roam: 한가해도 가만히 서 있지 않고 마음 가는 쪽으로 어슬렁거린다
    if (H.cfg.roam && H.t >= (H.roamAt ?? 0)) { H.head = H.r() * Math.PI * 2; H.roamAt = H.t + Math.round(rnd(60, 190)); }
    for (let i = 0; i < DIRS.length; i++) {
      const [dx, dy] = DIRS[i];
      let s = 0;
      if (H.cfg.roam) s += i === 0 ? -0.35 * H.cfg.roam : (dx * Math.cos(H.head) + dy * Math.sin(H.head)) * 0.7 * H.cfg.roam;
      for (const t of [0.35, 0.75]) {
        const x = p.x + dx * sp * t, y = p.y + dy * sp * t;
        for (const e of g.enemies) {
          if (e.dead || e.state !== "walk") continue;
          const ex = e.x + (p.x - e.x) * 0.12, ey = e.y + (p.y - e.y) * 0.12;
          const d = Math.hypot(ex - x, ey - y) - e.radius - p.radius;
          if (d < 150) s -= (1 - Math.max(0, d) / 150) ** 2 * (d < 14 ? 5 : 1.5);
        }
        const mx = Math.min(x, g.arena.w - x), my = Math.min(y, g.arena.h - y);
        if (mx < H.cfg.wall) s -= ((H.cfg.wall - mx) / H.cfg.wall) ** 2 * 5;
        if (my < H.cfg.wall * 0.7) s -= ((H.cfg.wall * 0.7 - my) / (H.cfg.wall * 0.7)) ** 2 * 5;
        for (const r of g.stage?.rocks ?? []) { const d = Math.hypot(r.x - x, r.y - y) - r.r - p.radius; if (d < 24) s -= 2; }
        for (const b of loot) s += 0.5 * (1 - Math.hypot(b.x - x, b.y - y) / 300);
        if (boss) { const d = Math.hypot(boss.x - x, boss.y - y); s -= Math.abs(d - 250) / 160; }
      }
      if (dodge) s += (dx * dodge.x + dy * dodge.y) * 8 / (Math.hypot(dodge.x, dodge.y) || 1);
      if (i === H.dir) s += H.cfg.keep;
      if (i === 0) s += H.cfg.rest;
      s += rnd(-0.35, 0.35);
      if (s > bv) { bv = s; best = i; }
    }
    return best;
  };
  const setKeys = () => {
    const [dx, dy] = moveVec();
    const want = { left: dx < -0.1, right: dx > 0.1, up: dy < -0.1, down: dy > 0.1 };
    const { keys, binds } = P();
    for (const [k, on] of Object.entries(want)) on ? keys.add(binds[k]) : keys.delete(binds[k]);
  };

  window.__pm = {
    before(g) {
      if (!H) return;
      const f = H.t++;
      const c = H.cfg;
      if (f === 0 && c.weapons) g.weapons = g.weapons.filter((w) => c.weapons.includes(w.def.id));
      if (c.commotion && g.commotion) g.commotion.id = c.commotion;
      if (c.seek && f === 0) { g.tick = Math.round(c.seek * 60); g.time = c.seek; }
      for (const [at, js] of c.cue ?? []) if (at === f) new Function("g", "P", js)(g, P());
      // 몸이 버텨야 장면이 난다: 바닥나기 전에 채운다. 채운 때는 적어 두고, 그 앞뒤는 영상에 쓰지 않는다
      if (!c.mortal && g.player.hp < g.player.maxHp * 0.3) { g.player.hp = g.player.maxHp * 0.85; H.log.push([window.__frame, "heal"]); }
      const s = H.shot;
      // 걷기: 겨누는 동안은 하던 대로 (다만 위험하면 몸부터)
      if (f >= H.stepAt && (!s || (!s.lock && P().dodge(g)))) {
        H.dir = f < (c.quietFrom ?? Infinity) ? steer(g) : 0;
        H.stepAt = f + Math.round(rnd(13, 34));
        setKeys();
      }
      if (!s && f >= H.planAt && f < (c.quietFrom ?? Infinity)) {
        const n = plan(g);
        if (n) {
          H.shot = { ...n, at: f, from: { ...H.at } };
          H.shot.lock = true;
          if (n.still && H.dir) { H.dir = 0; setKeys(); }
          if (n.swap) P().swap();
          H.log.push([window.__frame, "plan", n.see ? [n.see.pops, n.see.depth, n.see.cushions, n.see.size] : null]);
        } else H.planAt = f + 12;
      }
      const v = V();
      const k = H.shot;
      if (k) {
        const u = f - k.at;
        const to = aimAt(g, k);
        const X = (to.x - v.camX) * v.scale + 960, Y = (to.y - v.camY) * v.scale + 540;
        const OX = X + (k.ox - k.ex) * v.scale, OY = Y + (k.oy - k.ey) * v.scale;
        if (u < k.t1) {
          const m = minJerk((u + 1) / k.t1);
          // 손목은 곧은 줄이 아니라 살짝 휜 길로 간다
          const bow = Math.sin(m * Math.PI) * (k.bow ??= rnd(-0.09, 0.09));
          H.at = { x: k.from.x + (OX - k.from.x) * m - (OY - k.from.y) * bow, y: k.from.y + (OY - k.from.y) * m + (OX - k.from.x) * bow };
        } else {
          const m = k.t2 ? Math.min(1, minJerk(Math.min(1, (u - k.t1 + 1) / k.t2))) : 1;
          H.at = { x: OX + (X - OX) * m, y: OY + (Y - OY) * m };
        }
        if (u === k.wait) {
          H.at = { x: X, y: Y };
          P().click();
          H.log.push([window.__frame, "throw", [Math.round(X), Math.round(Y), k.bank ?? 0]]);
          H.shot = null;
          // 던지고 나서 지켜본다. 크게 터질 것 같으면 더 오래
          const see = k.see?.depth ?? 1;
          H.planAt = f + Math.round(rnd(9, 22) * c.slow) + (see >= 4 ? Math.round(rnd(20, 55)) : 0) + (H.r() < 0.12 ? Math.round(rnd(20, 45)) : 0);
        }
      } else {
        // 쉬는 손의 잔떨림
        H.vx = (H.vx ?? 0) * 0.9 + gauss() * 0.12; H.vy = (H.vy ?? 0) * 0.9 + gauss() * 0.12;
        H.at.x += H.vx; H.at.y += H.vy;
      }
      H.at.x = Math.min(1900, Math.max(20, H.at.x)); H.at.y = Math.min(1060, Math.max(20, H.at.y));
      const z = innerWidth / 1920;
      P().mouse(H.at.x * z, H.at.y * z);
      window.__cursor = [H.at.x, H.at.y];
    },
    after(g) {
      if (!H) return;
      const F = window.__frame;
      const v = V();
      for (const e of g.events) {
        if (e.type === "pop") H.log.push([F, "pop", [e.chainDepth, e.size, e.cushions, e.by ?? "", Math.round((e.x - v.camX) * v.scale + 960), Math.round((e.y - v.camY) * v.scale + 540)]]);
        else if (e.type === "ball-cushion") H.log.push([F, "cushion", [e.n, Math.round((e.x - v.camX) * v.scale + 960), Math.round((e.y - v.camY) * v.scale + 540)]]);
        else if (!["bounce", "stick", "kill", "fire", "chain-miss", "chain-bounce", "special-hit", "ball-stick", "ball-miss"].includes(e.type)) H.log.push([F, e.type, [e.kind ?? e.act ?? e.n ?? e.who ?? e.what ?? e.reward ?? 0]]);
      }
      if (H.t % 15 === 0) {
        let on = 0;
        for (const e of g.enemies) if (!e.dead && Math.abs(e.x - v.camX) < 960 / v.scale && Math.abs(e.y - v.camY) < 540 / v.scale) on++;
        H.log.push([F, "on", [on, Math.round((g.player.x - v.camX) * v.scale + 960), Math.round((g.player.y - v.camY) * v.scale + 540), Math.round((g.player.hp / g.player.maxHp) * 100), +g.time.toFixed(2), P().banner && !P().banner.small ? 1 : 0]]);
      }
    },
  };
  /** 카드 창이 뜨면 사람처럼 조금 보다가 하나를 누른다 */
  window.__hand = () => {
    if (!H || H.cfg.noPick) return;
    const box = document.querySelector("#overlay");
    if (!box || box.hidden) { H.card = 0; return; }
    if (++H.card === 1) H.log.push([window.__frame, "card"]);
    if (H.card >= 40 && H.card % 20 === 0) {
      const cards = [...box.querySelectorAll("button.card:not(:disabled), button[data-act=branch], button[data-fork=pass], button[data-prep=lunch], button[data-act^=chest], button[data-act=next-stage]")];
      cards[H.card === 40 ? Math.floor(H.r() * cards.length) : 0]?.click();
    }
  };
  /** 판을 시작한다. cfg: ch, stage, seed, weapons(남길 무기), hard, endless, slow·wobble·blunt(손의 버릇), cushion(쿠션을 노리는 정도), cue([틱, 코드]) */
  window.__start = (cfg) => {
    window.__seed(cfg.seed * 7919 + 13);
    window.__hard = !!cfg.hard;
    window.__endless = !!cfg.endless;
    H = { cfg: { slow: 1, wobble: 1, blunt: 0.12, cushion: 1, keep: 0.5, rest: 0.25, wall: 300, ...cfg }, r: mulberry(cfg.seed * 104729 + (cfg.hand ?? 0) + 7), t: 0, dir: 0, stepAt: 10, planAt: cfg.planAt ?? 45, shot: null, at: { x: 1180, y: 430 }, log: [], card: 0 };
    window.__H = H;
    // attach: 이미 단추로 시작한 진짜 판에 손만 얹는다
    if (!cfg.attach) P().begin(cfg.ch, cfg.stage);
  };
})();
