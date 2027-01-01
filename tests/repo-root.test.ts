import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/** 임시 퍼즈 스크립트(_w.ts)가 `git add -A`로 루트에 커밋된 적이 있다. 커밋한 파일만 본다 (작업 중인 임시 파일은 괜찮다) */
it("저장소 루트에는 정해 둔 파일만 커밋한다", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => f && !f.includes("/"));
  expect(files.filter((f) => ![".gitignore", "CLAUDE.md", "README.md", "package.json", "package-lock.json", "tsconfig.json", "vitest.config.ts"].includes(f))).toEqual([]);
});
