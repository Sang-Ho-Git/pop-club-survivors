/**
 * 쿨다운 끝 무렵에 쥔 던지기 톡(web/tapbuffer.ts)이 엉뚱한 때 나가지 않는지: 일시정지·창 벗어남·레벨업·스테이지 넘김을 지나서,
 * 자동 조준·패드 RT·터치에서도. 누른 적 없는 때에 공이 나가면 실패.
 *   npm run build:web && node tools/tap-check.mjs
 * 깜깜 시간은 그림만 어둡게 하므로(web/commotion.ts) 입력에는 따로 볼 것이 없다.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const html = fileURLToPath(new URL("../dist/pop-club-survivors.html", import.meta.url));
const browser = await chromium.launch();
let bad = 0;
const check = (ok, name, more = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name}${more ? ` (${more})` : ""}`);
};

/** 새 판을 열고 시나리오 하나: 먼저 한 번 던지고, 쿨다운이 0.1초쯤 남았을 때 톡, 한 틱 뒤 끼어들기 → 돌아온 뒤 0.5초에 나간 공 수 */
async function after({ how = "mouse", cut = "none", aim = "off", wait = 0.45 }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" });
  await context.addInitScript((aim) => {
    localStorage.setItem("pop-club-survivors-hints-seen", "3");
    localStorage.setItem("pop-club-survivors-aim", aim);
    window.__pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  }, aim);
  const p = await context.newPage();
  p.on("pageerror", (e) => check(false, "화면 오류", e.message));
  await p.goto(`file://${html}#stage1`);
  await p.waitForFunction(() => window.__pop?.peek().screen === "play", null, { timeout: 20000 });
  const n = await p.evaluate(async ({ how, cut, wait }) => {
    const peek = () => window.__pop.peek();
    let fired = 0;
    let last = 0;
    const watch = () => { const b = peek().balls; fired += Math.max(0, b - last); last = b; };
    // 어느 프레임에서 나가도 놓치지 않게 프레임마다 센다
    const frame = () => new Promise((r) => requestAnimationFrame(() => (watch(), r())));
    const frames = async (k) => { for (let i = 0; i < k; i++) await frame(); };
    const canvas = document.getElementById("game");
    const pointer = (type, target) => target.dispatchEvent(new PointerEvent(type, { pointerType: how === "touch" ? "touch" : "mouse", pointerId: 1, button: 0, clientX: 900, clientY: 300, bubbles: true }));
    const press = async (i, k) => { window.__pad.buttons[i] = { pressed: true, value: 1 }; await frames(k); window.__pad.buttons[i] = { pressed: false, value: 0 }; };
    const key = (code, key = code) => dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true }));
    const tap = async () => {
      if (how === "rt") return press(7, 2);
      canvas.setPointerCapture = () => {};
      pointer("pointerdown", canvas);
      pointer("pointerup", how === "touch" ? canvas : window);
    };
    const until = async (sec) => { const t = peek().time + sec; while (peek().time < t) { window.__pop.heal(); await frame(); } };
    await until(1);
    fired = 0;
    await tap();
    const t0 = peek().time;
    while (fired === 0 && peek().time < t0 + 1) { await frame(); }
    if (fired !== 1) return `첫 던지기 ${fired}번`;
    await until(wait - (how === "rt" ? 2 / 60 : 0));
    fired = 0;
    await tap();
    if (cut !== "none") {
      await frame();
      if (fired) return "끼어들기 전에 나감";
    }
    if (cut === "pause") { key("Escape"); await frames(40); key("Escape"); }
    if (cut === "blur") { dispatchEvent(new Event("blur")); await frames(40); dispatchEvent(new Event("focus")); key("Escape"); }
    if (cut === "level" || cut === "level-pad") {
      window.__pop.xp(900);
      for (let i = 0; i < 300 && !peek().choice; i++) await frame();
      if (!peek().choice) return "카드가 안 뜸";
      // 카드가 뜨기 전에 나간 것은 제때 나간 것이다. 뜬 뒤부터 센다
      fired = 0;
      await frames(60);
      for (let i = 0; i < 60 && peek().choice; i++) {
        if (cut === "level-pad") await press(0, 3);
        else key("Digit1", "1");
        await frames(40);
      }
      if (peek().choice) return "카드가 안 닫힘";
    }
    if (cut === "stage") {
      window.__pop.win(true);
      let left = false;
      for (let i = 0; i < 1800; i++) {
        await frame();
        const at = peek().screen;
<<<<<<< HEAD
        if (at !== "play") {
          // 판을 처음 벗어난 때부터 센다. 상점에 머무는 동안은 단추를 누를 때까지 돈다
          if (!left) { left = true; fired = 0; }
        } else if (left) break;
=======
        if (at !== "play" && !left) { left = true; fired = 0; }
        // 다음 스테이지에 들어설 때까지 기다린다 (전에는 상점에 들어간 바로 다음 프레임에 그만두어, 아래의 누르는 때가 우연히 맞아야 통과했다)
        else if (left && at === "play") break;
>>>>>>> origin/claude/keen-fermi-kozt4p
        if (i % 30 === 29) {
          const list = [...document.querySelectorAll("#overlay:not([hidden]) button")].filter((b) => !b.disabled && !b.classList.contains("later"));
          (list.find((b) => b.dataset.act === "next-stage") ?? list[0])?.click();
        }
      }
      if (!left || peek().screen !== "play") return `다음 스테이지로 못 감: ${peek().screen} left=${left} ${[...document.querySelectorAll("#overlay:not([hidden]) button")].map((b) => b.dataset.act || b.textContent.slice(0, 8)).join()}`;
    }
    if (cut !== "none" && (peek().screen !== "play" || !document.getElementById("overlay").hidden)) return "판으로 못 돌아옴";
    await until(0.5);
    return fired;
  }, { how, cut, wait });
  await context.close();
  return n;
}

const CUTS = { pause: "일시정지", blur: "창 벗어남", level: "레벨업 카드", stage: "스테이지 넘김" };
for (const [how, label, aim] of [["mouse", "마우스", "off"], ["mouse", "자동 조준", "auto"], ["rt", "패드 RT", "off"], ["touch", "터치", "off"]]) {
  const got = await after({ how, aim });
  check(got === 1, `${label}: 쿨다운 끝 무렵의 톡은 나간다`, `${got}`);
  for (const [cut, name] of Object.entries(how === "mouse" && aim === "off" ? CUTS : { pause: CUTS.pause })) {
    const n = await after({ how, aim, cut });
    check(n === 0, `${label}: ${name} 뒤에는 안 나간다`, `${n}`);
  }
}
const early = await after({ wait: 0.1 });
check(early === 0, "너무 이른 톡은 버린다", `${early}`);
const pad = await after({ cut: "level-pad" });
check(pad === 0, "패드 A로 카드를 고른 것이 던지기가 되지 않는다", `${pad}`);

await browser.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
