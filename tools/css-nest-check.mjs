/** css-nest.mjs로 묶은 CSS를 브라우저가 묶기 전과 똑같이 읽는지: 규칙을 펼쳐 차례·선택자·선언을 모두 견준다. node tools/css-nest-check.mjs */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { transform } from "esbuild";
import { listSource, nest } from "./css-nest.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const css = /<style>([\s\S]*?)<\/style>/.exec(readFileSync(new URL("../web/index.html", import.meta.url), "utf8"))[1];
const flat = (await transform(css, { loader: "css", minify: true, charset: "utf8", target: "esnext" })).code.trim();
const tied = nest(flat);
const b = await chromium.launch();
const p = await b.newPage();
const read = (t) =>
  p.evaluate(([t, src]) => {
    // 맨 위 단계의 쉼표에서만 나누는 함수도 도구의 것을 쓴다
    const list = new Function(`return ${src}`)();
    const s = new CSSStyleSheet();
    s.replaceSync(t);
    const out = [];
    const walk = (rules, ctx, up) => {
      for (const r of rules) {
        if (r instanceof CSSStyleRule) {
          const parts = list(r.selectorText).map((x) => x.trim());
          const sel = up ? parts.map((x) => (x.startsWith("&") ? up + x.slice(1) : `${up} ${x}`)).join(", ") : r.selectorText;
          if (r.style.length > 0) out.push(`${ctx}|${sel}|${r.style.cssText}`);
          walk(r.cssRules, ctx, sel);
        } else if (r.cssRules && !(r instanceof CSSKeyframesRule)) walk(r.cssRules, `${ctx}${r.conditionText}`, up);
        else out.push(`${ctx}|${r.cssText}`);
      }
    };
    walk(s.cssRules, "", "");
    return out;
  }, [t, listSource]);
const [x, y] = [await read(flat), await read(tied)];
await b.close();
const at = x.findIndex((r, i) => r !== y[i]);
const ok = x.length === y.length && at < 0;
console.log(ok ? `모두 같음 (규칙 ${x.length}개, ${flat.length} → ${tied.length}자)` : `✗ 다르다: ${x.length}/${y.length}개\n  전: ${x[at]?.slice(0, 200)}\n  후: ${y[at]?.slice(0, 200)}`);
process.exit(ok ? 0 : 1);
