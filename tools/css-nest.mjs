/**
 * PC 규칙(@media (min-width: 900px) …)에서 잇달아 나오는 규칙의 같은 앞부분을 한 번만 쓰게 묶는다 (CSS 중첩).
 * `.a .b > c{…}.a .b d{…}` → `.a .b{> c{…}& d{…}}`. 차례와 우선순위는 그대로다. 휴대폰이 쓰는 규칙은 옛 브라우저를 생각해 건드리지 않는다.
 * tools/build-web.mjs가 부른다. 같은 뜻인지는 node tools/css-nest-check.mjs가 브라우저가 읽은 규칙으로 대조한다.
 */
/** 맨 위 단계에서 쪼갠다: 괄호·따옴표 안은 건너뛴다 */
function split(t, at) {
  const out = [];
  let d = 0;
  let q = "";
  let from = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "[") d++;
    else if (c === ")" || c === "]") d--;
    else if (d === 0 && at(c)) { out.push(t.slice(from, i), c); from = i + 1; }
  }
  out.push(t.slice(from));
  return out;
}
/** 규칙 목록 [선택자, 몸] */
function rulesOf(t) {
  const out = [];
  let i = 0;
  while (i < t.length) {
    const o = t.indexOf("{", i);
    if (o < 0) break;
    let d = 1;
    let j = o + 1;
    for (let q = ""; d > 0; j++) {
      const c = t[j];
      if (q) { if (c === q) q = ""; }
      else if (c === '"' || c === "'") q = c;
      else if (c === "{") d++;
      else if (c === "}") d--;
    }
    out.push([t.slice(i, o).trim(), t.slice(o + 1, j - 1)]);
    i = j;
  }
  return out;
}
const list = (sel) => split(sel, (c) => c === ",").filter((x) => x !== ",");
/** 대조 도구가 브라우저 안에서 쓴다 */
export const listSource = `((split) => (sel) => split(sel, (c) => c === ",").filter((x) => x !== ","))(${split})`;
const PC = /^@media \(min-width: ?900px\)/;

function group(rules) {
  let out = "";
  for (let i = 0; i < rules.length; ) {
    const [sel, body] = rules[i];
    let best = null;
    if (!sel.startsWith("@")) {
      // 앞부분의 후보: 낱말 경계(띄어쓰기, >)마다
      const parts = split(list(sel)[0], (c) => c === " " || c === ">");
      let head = parts[0];
      for (let k = 1; k < parts.length; k += 2) {
        // 쉼표로 늘어놓은 것은 모두 같은 앞부분이어야 한다
        const next = (r) => !r.startsWith("@") && list(r).every((s) => s.startsWith(head) && (s[head.length] === " " || s[head.length] === ">"));
        let n = i;
        let times = 0;
        while (n < rules.length && next(rules[n][0])) times += list(rules[n++][0]).length;
        const gain = (times - 1) * head.length - 2 * times - 2;
        if (!best || gain > best.gain) best = { head, n, gain };
        head += parts[k] + parts[k + 1];
      }
    }
    if (best && best.gain > 0) {
      const inner = rules.slice(i, best.n).map(([s, b]) => {
        return [list(s).map((x) => x.slice(best.head.length).trim()).map((x) => (/^[a-zA-Z]/.test(x) ? `& ${x}` : x)).join(","), b];
      });
      out += `${best.head}{${inner.map(([s, b]) => `${s}{${b}}`).join("")}}`;
      i = best.n;
    } else {
      out += sel.startsWith("@") && /^@(media|supports)/.test(sel) ? `${sel}{${group(rulesOf(body))}}` : `${sel}{${body}}`;
      i++;
    }
  }
  return out;
}

/** 줄인 CSS를 받아 묶은 CSS를 돌려준다 */
export function nest(css) {
  // 맨 위 단계의 @import·@charset 같은 것은 쓰지 않는다 (있으면 그대로 둔다)
  if (/@(import|charset)/.test(css)) return css;
  return rulesOf(css).map(([s, b]) => (PC.test(s) ? `${s}{${group(rulesOf(b))}}` : `${s}{${b}}`)).join("");
}
