// 웹 빌드: web/main.ts를 하나의 스크립트로 묶어 web/index.html에 넣는다 → dist/pop-club-survivors.html
//   npm run build:web
import { build, transform } from "esbuild";
import { nest } from "./css-nest.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = await build({
  entryPoints: ["web/main.ts"],
  bundle: true,
  format: "iife",
  minify: true,
  target: "es2022",
  write: false,
  charset: "utf8",
  legalComments: "none",
  // 그림 파일(web/art/*.avif)은 한 파일 안에 같이 넣는다
  loader: { ".avif": "dataurl", ".txt": "text" },
  // 설정의 '정보' 화면에 보이는 버전 (설치 파일의 버전과 같은지 시험이 본다)
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync("package.json", "utf8")).version) },
});
const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script");
// 글꼴 내장 (오프라인에서도 같은 글꼴): tools/subset-fonts.py가 만든 web/fonts.css를 넣는다
const fonts = readFileSync("web/fonts.css", "utf8");
const known = new Set(readFileSync("web/fonts.chars.txt", "utf8"));
// 화면 모양(CSS)도 스크립트처럼 빈칸과 주석을 뺀다
const page = readFileSync("web/index.html", "utf8");
const css = /<style>([\s\S]*?)<\/style>/.exec(page)[1];
const small = nest((await transform(css, { loader: "css", minify: true, charset: "utf8", target: "esnext" })).code.trim());
// 실제로 내보내는 글만 본다 (주석은 빠진다)
const missing = [...new Set(js + page.replace(css, () => small))].filter((c) => c >= "가" && c <= "힣" && !known.has(c));
if (missing.length > 0) console.warn(`글꼴에 없는 한글 ${missing.length}자: ${missing.join("")} → python3 tools/subset-fonts.py 를 돌리고 다시 빌드할 것 (pip install fonttools brotli)`);
const html = page
  .replace(css, () => small)
  .replace("<!--FONTS-->", () => `<style>${fonts}</style>`)
  .replace("<!--BUNDLE-->", () => `<script>${js}</script>`);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/pop-club-survivors.html", html);
// 시험 진입 빌드는 게임 파일에 넣지 않는다 (-sN·스테이지 시험 때만 읽는다)
writeFileSync("dist/dev-builds.js", `window.__popDevBuilds=${readFileSync("web/dev-builds.json", "utf8").trim()};`);
console.log(`dist/pop-club-survivors.html ${(Buffer.byteLength(html) / 1024).toFixed(0)}KB`);
