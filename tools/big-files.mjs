/**
 * 저장소에 20MB 넘는 파일이 담겨 있으면 알려 준다. 막지는 않는다(늘 종료 코드 0). check:all이 경고로 보여 준다.
 *   node tools/big-files.mjs [--top]     --top이면 큰 파일 20개와 역사를 많이 차지하는 경로도
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const git = (args, input) => execFileSync("git", ["-c", "core.quotepath=off", ...args], { cwd: root, input, encoding: "utf8", maxBuffer: 1 << 28 });
const LIMIT = 20e6;
/** GitHub가 경고하는 크기: 허용 목록의 영상도 이보다 크면 알린다 */
const HOST_WARN = 50 * 1024 * 1024;
/** 저장소에 두기로 한 최종 영상 */
const ALLOW = /^assets\/store\/trailer\/[^/]+\.(mp4|webm)$/;
const mb = (n) => `${(n / 1e6).toFixed(1)}MB`;

const files = git(["ls-files", "-s", "-z"]).split("\0").filter(Boolean).map((l) => {
  const [meta, path] = l.split("\t");
  return { id: meta.split(" ")[1], path };
});
const sizes = git(["cat-file", "--batch-check=%(objectsize)"], files.map((f) => f.id).join("\n")).split("\n");
files.forEach((f, i) => (f.size = Number(sizes[i]) || 0));
files.sort((a, b) => b.size - a.size);

if (process.argv.includes("--top")) {
  console.log("| 크기 | 파일 |\n| --- | --- |");
  for (const f of files.slice(0, 20)) console.log(`| ${mb(f.size)} | ${f.path} |`);
  // 다시 구울 때마다 역사에 통째로 쌓인다: 지금 있는 가지들의 모든 판을 더한다
  const seen = git(["rev-list", "--objects", "--all"]).split("\n").filter((l) => l.includes(" "));
  const info = git(["cat-file", "--batch-check=%(objecttype) %(objectsize:disk) %(rest)"], seen.join("\n")).split("\n");
  const by = new Map();
  for (const l of info) {
    const [type, size, ...rest] = l.split(" ");
    if (type !== "blob") continue;
    const path = rest.join(" ");
    const x = by.get(path) ?? { n: 0, size: 0 };
    by.set(path, { n: x.n + 1, size: x.size + Number(size) });
  }
  console.log("\n| 역사에서 차지 | 판 | 파일 |\n| --- | --- | --- |");
  for (const [path, x] of [...by].sort((a, b) => b[1].size - a[1].size).slice(0, 20)) console.log(`| ${mb(x.size)} | ${x.n} | ${path} |`);
  console.log("");
}

const big = files.filter((f) => f.size > LIMIT);
const warn = big.filter((f) => !ALLOW.test(f.path) || f.size > HOST_WARN);
for (const f of big) console.log(`${warn.includes(f) ? "!" : "·"} ${mb(f.size)} ${f.path}${ALLOW.test(f.path) ? " (최종 영상)" : ""}`);
console.log(warn.length ? `큰 파일 경고 ${warn.length}개: ${warn.map((f) => f.path).join(", ")}` : `20MB 넘는 파일 ${big.length}개, 모두 허용 목록`);
