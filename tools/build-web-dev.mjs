// 압축하지 않은 웹 빌드 (성능 프로파일에서 함수 이름이 보이게): node tools/build-web-dev.mjs <출력 파일>
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const outFile = process.argv[2] ?? "dist/pop-club-survivors-dev.html";
const r = await build({ entryPoints: ["web/main.ts"], bundle: true, format: "iife", minify: false, target: "es2022", write: false, charset: "utf8",
  // 그림·글 파일과 버전은 배포 빌드(build-web.mjs)와 같게
  loader: { ".avif": "dataurl", ".txt": "text" }, define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync("package.json", "utf8")).version) } });
const js = r.outputFiles[0].text.replaceAll("</script", "<\\/script");
writeFileSync(outFile, readFileSync("web/index.html", "utf8").replace("<!--BUNDLE-->", () => `<script>${js}</script>`));
writeFileSync(join(dirname(outFile), "dev-builds.js"), `window.__popDevBuilds=${readFileSync("web/dev-builds.json", "utf8").trim()};`);
console.log(outFile);
