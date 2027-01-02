/** 결과 창의 '받은 코인' 알약은 다 센 순간에 사라졌다 나타나지 않는다 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("다 센 알약의 움직임은 투명하거나 작은 데서 시작하지 않는다", () => {
  const css = readFileSync(new URL("../web/index.html", import.meta.url), "utf8");
  const name = /\.coins-done \{ animation: ([\w-]+) /.exec(css)?.[1];
  const frames = css.split("\n").find((l) => l.includes(`@keyframes ${name} `));
  expect(frames).toContain("0% { transform: scale(1);");
  expect(frames).not.toContain("opacity");
});
