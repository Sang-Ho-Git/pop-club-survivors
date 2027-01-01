/**
 * 장면 찍기: 같은 판을 처음부터 그리지 않고 빨리 돌려 두었다가, 고른 프레임부터 한 장씩 찍는다.
 * shoot(browser, 장면, {lang, dir})은 dir에 f00000.jpg…와 log.json(소리·사건·마우스 자리)을 남긴다.
 *   훑어보기: node tools/promo/shoot.mjs --sheet 목록.json 폴더   (목록: [{name, cfg, from, to, step}])
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { go, launch, open } from "./open.mjs";

/** 찍기 전 그려 두는 프레임: 바닥·빛·글이 자리 잡게 */
const WARM = 150;

export async function shoot(browser, s, { lang = "ko", dir, step = 1, quality = 96 } = {}) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const p = await open(browser, { lang, dpr: s.dpr ?? 1, save: s.save });
  const cursor = [];
  let base = 0;
  if (s.cfg) {
    await p.evaluate((c) => window.__start(c), s.cfg);
    const f0 = await p.evaluate(() => window.__frame);
    base = Math.max(f0, s.from);
    for (let left = base - f0 - WARM; left > 0; left -= 120) await go(p, Math.min(120, left), true);
    const now = await p.evaluate(() => window.__frame);
    if (base - 1 > now) await go(p, base - 1 - now);
  } else {
    await s.prep(p, go);
    base = (await p.evaluate(() => window.__frame)) + 1;
  }
  const n = s.cfg ? s.to - base : s.frames;
  let k = 0;
  for (let i = 0; i < n; i++) {
    await s.during?.(p, i, go);
    await go(p, 1);
    cursor.push(await p.evaluate(() => window.__cursor ?? null));
    if (i % step) continue;
    await p.screenshot({ path: `${dir}/f${String(k++).padStart(5, "0")}.jpg`, type: "jpeg", quality });
  }
  const log = await p.evaluate((b) => ({ sounds: window.__sounds.map(([f, ...r]) => [f - b, ...r]), events: (window.__H?.log ?? []).map(([f, ...r]) => [f - b, ...r]) }), base);
  writeFileSync(`${dir}/log.json`, JSON.stringify({ name: s.name, frames: n, base, ...log, cursor }));
  const errors = p.errors;
  await p.context().close();
  if (errors.length) console.log(`  ${s.name}: 오류 ${errors[0]}`);
  return { n, errors };
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === "--sheet") {
  const [, , , listFile, out, n = "2"] = process.argv;
  const jobs = JSON.parse(readFileSync(listFile, "utf8"));
  mkdirSync(out, { recursive: true });
  const b = await launch();
  await Promise.all(Array.from({ length: +n }, async () => {
    for (let s; (s = jobs.shift()); ) {
      const dir = `${out}/${s.name}`;
      const step = s.step ?? 10;
      await shoot(b, s, { dir, step, quality: 85, lang: s.lang ?? "ko" });
      const cols = s.cols ?? 4;
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `${dir}/f%05d.jpg`, "-vf", `scale=${s.w ?? 640}:-1,tile=${cols}x${Math.ceil(Math.ceil((s.to - s.from) / step) / cols)}`, "-frames:v", "1", "-q:v", "4", `${out}/${s.name}.jpg`]);
      console.log(s.name);
    }
  }));
  await b.close();
}
