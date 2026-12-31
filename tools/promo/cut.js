/** 편집기 화면: 찍어 둔 그림을 잘라 놓고(당겨 보기) 글자를 얹는다. __draw(프레임)이 한 장을 그린다 */
(() => {
  const ctx = document.querySelector("canvas").getContext("2d");
  const ui = document.querySelector("#ui");
  ctx.imageSmoothingQuality = "high";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  /** 살짝 넘쳤다 자리 잡는 움직임 (게임 띠의 얼굴과 같은 곡선) */
  const back = (t) => { const s = clamp(t, 0, 1) - 1; return 1 + 2.7 * s ** 3 + 1.7 * s ** 2; };
  let E = null;
  const els = [];
  window.__load = async (edl) => {
    E = edl;
    for (const t of E.texts) {
      const el = t.img ? Object.assign(new Image(), { src: t.img }) : document.createElement("div");
      el.className = t.kind;
      if (t.text) el.textContent = t.text;
      if (t.size) el.style.fontSize = `${t.size}px`;
      if (t.color) el.style.color = t.color;
      if (t.w) el.style.width = `${t.w}px`;
      if (t.pad) el.style.padding = t.pad;
      if (t.stroke) el.style.webkitTextStrokeWidth = `${t.stroke}px`;
      ui.append(el);
      if (t.img) await el.decode();
      els.push(el);
    }
    await document.fonts.load('60px "Bagel"', "팡클럽 Pop"); await document.fonts.load('60px "JuaFull"', "팡클럽 Pop");
    await document.fonts.ready;
  };
  const cam = (keys, f) => {
    if (!keys?.length) return [960, 540, 1];
    let a = keys[0], b = keys[0];
    for (const k of keys) { if (k[0] <= f) a = k; if (k[0] >= f) { b = k; break; } b = k; }
    if (a === b || f >= b[0]) return a[0] <= f && f >= keys.at(-1)[0] ? keys.at(-1).slice(1) : a.slice(1);
    const u = ease((f - a[0]) / (b[0] - a[0]));
    return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * u);
  };
  window.__draw = async (f) => {
    const c = E.clips.find((c) => f >= c.at && f < c.at + c.len);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#0d0a2c";
    ctx.fillRect(0, 0, 1920, 1080);
    if (c) {
      const i = f - c.at;
      const n = c.in + Math.floor(i * (c.speed ?? 1));
      const im = new Image();
      im.src = `${c.dir}/f${String(n).padStart(5, "0")}.jpg`;
      await im.decode();
      const [x, y, z] = cam(c.cam, i);
      const k = im.naturalWidth / 1920;
      const w = 1920 / z, h = 1080 / z;
      const sx = clamp(x - w / 2, 0, 1920 - w), sy = clamp(y - h / 2, 0, 1080 - h);
      ctx.drawImage(im, sx * k, sy * k, w * k, h * k, 0, 0, 1920, 1080);
      // 게임 마우스 모양(crosshair)은 화면을 찍을 때 안 담겨서, 고른 장면에만 그 자리에 되살린다
      if (c.cursor?.[n]) {
        const [mx, my] = c.cursor[n];
        const X = Math.round((mx - sx) * z) + 0.5, Y = Math.round((my - sy) * z) + 0.5, R = 11 * Math.min(1.5, z);
        for (const [lw, col] of [[6, "rgba(23,15,58,.85)"], [2.5, "#fff8e7"]]) { ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X - R, Y); ctx.lineTo(X + R, Y); ctx.moveTo(X, Y - R); ctx.lineTo(X, Y + R); ctx.stroke(); }
      }
    }
    for (const s of E.shades ?? []) {
      if (f < s.at || f >= s.at + s.len) continue;
      const u = Math.min(1, (f - s.at) / (s.fade ?? 12), s.out ? (s.at + s.len - f) / s.out : 1);
      ctx.globalAlpha = s.alpha * u;
      ctx.fillStyle = s.color ?? "#0d0a2c";
      // foot: 자막 밑에만 까는 어둠 (아래에서 위로 옅어진다)
      if (s.foot) { const g = ctx.createLinearGradient(0, s.foot, 0, s.foot + 110); g.addColorStop(0, "rgba(20,17,72,0)"); g.addColorStop(1, "rgba(20,17,72,1)"); ctx.fillStyle = g; ctx.fillRect(0, s.foot, 1920, 1080 - s.foot); }
      else ctx.fillRect(0, 0, 1920, 1080);
      ctx.globalAlpha = 1;
    }
    E.texts.forEach((t, i) => {
      const el = els[i];
      const u = f - t.at;
      if (u < 0 || u >= t.len) return void (el.style.display = "none");
      el.style.display = "block";
      const inn = back((u + 1) / (t.pop ?? 14));
      const left = t.len - u;
      const out = t.stay ? 1 : clamp(left / 7, 0, 1);
      const sc = (0.55 + 0.45 * inn) * (t.breathe ? 1 + 0.012 * Math.sin(u / 17) : 1) * (0.94 + 0.06 * out);
      el.style.opacity = String(Math.min(1, (u + 1) / 4) * out);
      const w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = `${t.x - w / 2}px`;
      el.style.top = `${t.y - h / 2}px`;
      el.style.transform = `rotate(${t.tilt ?? 0}deg) scale(${sc})`;
    });
  };
})();
