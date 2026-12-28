import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const web = read("web/main.ts") + read("web/dex.ts");
/** 게임이 단추에 다는 이름표: button(글, 동작, 모양, "이름표") */
const given = new Set([...web.matchAll(/, "([a-z-]+)"\)/g)].map((m) => m[1]!));

describe("단추 이름표 (data-act)", () => {
  it("점검 도구가 찾는 이름표가 모두 게임에 있다", () => {
    const files = [...readdirSync(new URL("../tools", import.meta.url)).filter((f) => /\.(mjs|ts)$/.test(f)).map((f) => `tools/${f}`), "desktop/main.cjs", "desktop/smoke-screens.cjs", "web/main.ts"];
    for (const f of files) {
      const text = read(f);
      const used = [...text.matchAll(/data-act=\\?"([a-z-]+)\\?"|dataset\??\.act === "([a-z-]+)"|(?:\b(?:press|btn|click|button)\(p, |\bpress\(|\bclick\(|\bact\(|byAct\()"([a-z-]{3,})"/g)].map((m) => (m[1] ?? m[2] ?? m[3])!);
      for (const act of used) expect(given.has(act), `${f}: ${act}`).toBe(true);
    }
  });

  it("점검 도구는 단추를 한국어 글로 찾지 않는다 (글을 고치면 조용히 어긋난다)", () => {
    for (const f of readdirSync(new URL("../tools", import.meta.url)).filter((x) => /\.(mjs|ts)$/.test(x)))
      expect(read(`tools/${f}`), f).not.toMatch(/button[^\n]*hasText: *[/"][^\n]*[가-힣]/);
  });
});
