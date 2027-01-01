/**
 * 홍보 영상용 게임 빌드: 게임 소스는 그대로 두고, 묶을 때만 촬영용 손잡이를 끼운다 (dist/promo/game.html).
 * 끼우는 것: 틱마다 입력 넣기·기록하기, 난 소리 적기, 건너뛸 때 그리기 끄기, 판 시작. 규칙·수치·그림은 건드리지 않는다.
 */
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const GAME = `${root}dist/promo/game.html`;

/** 꼭 한 군데(또는 all이면 모두) 바꾼다. 소스가 바뀌어 자리를 못 찾으면 바로 멈춘다 */
function put(src, from, to, all = false) {
  const n = src.split(from).length - 1;
  if (n === 0 || (!all && n !== 1)) throw new Error(`끼울 자리가 ${n}군데다: ${from}`);
  return src.replaceAll(from, () => to);
}

const TAIL = `
;(globalThis as any).__promo = {
  get g() { return g; }, get run() { return run; }, get screen() { return screen; }, get choice() { return choiceShown; },
  get hitStop() { return hitStop; }, get slowMo() { return slowMo; }, get banner() { return banner; }, get overlay() { return !overlay.hidden; },
  get texts() { return fx.filter((f) => f.kind === "text").length; },
  keys, binds, mouse: (x: number, y: number) => { mouse = { x, y }; }, click: () => { mouseTap = true; }, swap: () => { swapTap = true; },
  view: () => (g ? computeView(g, canvas.width, canvas.height) : null), px: () => canvas.width / Math.max(1, canvas.getBoundingClientRect().width),
  step, readyClusters, predictBallPath: promoPath, botInput, dodge: promoDodge, bankShots: promoBank, rebuildGrid, data: [WEAPONS, CHARACTERS, RULES, CAMPAIGN],
  begin: (ch: string, n: number) => { DEV_BUILDS = (globalThis as any).__popDevBuilds; devBegin(ch, n); }, freezeHint: () => { hint = null; hintQueue.length = 0; toasts.length = 0; }, noBanner: () => { banner = null; },
};
`;

export async function buildGame() {
  const plugin = {
    name: "promo",
    setup(b) {
      b.onLoad({ filter: /web\/main\.ts$/ }, () => {
        let s = readFileSync(`${root}web/main.ts`, "utf8");
        s = put(s, "        step(g, readInput());\n", "        (globalThis as any).__pm?.before(g);\n        step(g, readInput());\n        (globalThis as any).__pm?.after(g);\n");
        s = put(s, "    drawWorld(ctx, g, sv, dbg.bare === 2 ? [] : fx, clock, aimCache);", "    if (!(globalThis as any).__blind) drawWorld(ctx, g, sv, fx, clock, aimCache);");
        s = put(s, `    if (screen === "play") renderHud(g);`, `    if (screen === "play" && !(globalThis as any).__blind) renderHud(g);`);
        s = put(s, "const endless = auto?.endless === true;", "const endless = auto?.endless === true || (globalThis as any).__endless === true;");
        s = put(s, "hard: auto?.hard || undefined", "hard: auto?.hard || (globalThis as any).__hard || undefined");
        return { contents: `import { dodge as promoDodge } from "../src/sim/bot.ts";\nimport { bankShots as promoBank, predictBallPath as promoPath } from "../src/combat/ball.ts";\n${s}${TAIL}`, loader: "ts", resolveDir: `${root}web` };
      });
      // 끝 카드의 바탕(친구들이 모이는 완주 장면)에는 로고를 얹으므로, 원하면 그 장면의 글자만 뺀다
      b.onLoad({ filter: /web\/ending\.ts$/ }, () => {
        let s = readFileSync(`${root}web/ending.ts`, "utf8");
        s = put(s, "  const room = w - 48 * u;\n  ctx.textAlign", "  if ((globalThis as any).__noWords) return;\n  const room = w - 48 * u;\n  ctx.textAlign");
        return { contents: s, loader: "ts", resolveDir: `${root}web` };
      });
      b.onLoad({ filter: /web\/audio\.ts$/ }, () => {
        let s = readFileSync(`${root}web/audio.ts`, "utf8");
        s = put(s, "    if (gate(name)) make(...args);", "    if (gate(name)) {\n      (globalThis as any).__heard?.(name, args);\n      make(...args);\n    }");
        return { contents: s, loader: "ts", resolveDir: `${root}web` };
      });
    },
  };
  const out = await build({
    absWorkingDir: root, entryPoints: ["web/main.ts"], bundle: true, format: "iife", target: "es2022", write: false, charset: "utf8", legalComments: "none", minifySyntax: true,
    loader: { ".avif": "dataurl", ".txt": "text" }, plugins: [plugin],
    define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(`${root}package.json`, "utf8")).version) },
  });
  const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script");
  const builds = readFileSync(`${root}web/dev-builds.json`, "utf8").trim();
  const html = readFileSync(`${root}web/index.html`, "utf8")
    .replace("<!--FONTS-->", () => `<style>${readFileSync(`${root}web/fonts.css`, "utf8")}</style>`)
    .replace("<!--BUNDLE-->", () => `<script>window.__popDevBuilds=${builds};</script><script>${js}</script>`);
  mkdirSync(`${root}dist/promo`, { recursive: true });
  writeFileSync(GAME, html);
  return GAME;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await buildGame());
