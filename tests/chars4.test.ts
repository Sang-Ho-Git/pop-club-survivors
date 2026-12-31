import { describe, expect, it } from "vitest";
import { createGame } from "../src/core/game.ts";
import { character, CHARACTERS, ENEMIES, weapon, weaponAllowed, WEAPONS } from "../src/data/index.ts";
import { nodesFor } from "../src/progression/meta.ts";
import { newSave } from "../src/progression/save.ts";
import { earnedUnlocks } from "../src/progression/unlocks.ts";
import { makeWeapon } from "../src/weapons/weapons.ts";
import { NO_INPUT } from "../src/core/types.ts";
import { put, run } from "./helpers.ts";

function game(charId: string, lv: number | "evo" = 1, branch: string | null = null) {
  const w = makeWeapon(weapon(CHARACTERS[charId]!.startWeapon), lv, branch);
  const g = createGame({ seed: 1, character: character(charId), enemyDefs: ENEMIES, stage: null, weapons: [w], ballMode: true });
  g.player.hp = g.player.maxHp = 1e9;
  return { g, w };
}

describe("후룩·야호", () => {
  it.each([["gulp", "cheek_pouch"], ["echo", "echo_horn"]])("%s: 전용 무기, 풀 6종, 전용 강화 3개, 다른 캐릭터는 못 얻는다", (ch, wid) => {
    expect(CHARACTERS[ch]!.startWeapon).toBe(wid);
    expect(CHARACTERS[ch]!.weaponPool).toHaveLength(6);
    for (const other of Object.keys(CHARACTERS)) expect(weaponAllowed(other, weapon(wid))).toBe(other === ch);
    expect(WEAPONS[wid]!.chars).toEqual([ch]);
    expect(nodesFor(ch).filter((n) => n.chars)).toHaveLength(3);
  });

  it("볼주머니: 가까운 빨강을 삼켜 먼 빨강 무리 쪽으로 뿜고, 무리에 붙기만 한다", () => {
    const { g, w } = game("gulp");
    const { x, y } = g.player;
    const near = put(g, "red", x - 90, y);
    put(g, "red", x + 320, y);
    put(g, "red", x + 348, y);
    const events = run(g, 1);
    w.cd = 999;
    expect(events.filter((e) => e.type === "gulp")).toHaveLength(1);
    expect(near.x).toBeGreaterThan(x); // 입 앞(겨눈 쪽)으로 옮겨졌다
    expect(near.state).toBe("launched");
    const after = run(g, 90);
    expect(after.filter((e) => e.type === "pop")).toHaveLength(0); // 터뜨리는 것은 내 공
    expect(near.x).toBeGreaterThan(x + 200);
  });

  it("볼주머니: 뱉은 곳에 같은 색이 다섯 이상 모이면 터진다", () => {
    const { g, w } = game("gulp");
    const { x, y } = g.player;
    put(g, "red", x - 90, y);
    for (const [dx, dy] of [[320, 0], [346, 0], [333, 23], [333, -23]]) put(g, "red", x + dx!, y + dy!);
    const events = run(g, 1);
    w.cd = 999;
    events.push(...run(g, 120));
    expect(events.some((e) => e.type === "pop" && e.by === "cheek_pouch" && e.size >= 5)).toBe(true);
  });

  it("실타래: 다섯 이상 뭉친 곳을 묶으면 바로 터지고, 넷이면 실에 건다", () => {
    for (const n of [4, 5]) {
      const { g, w } = game("string");
      const { x, y } = g.player;
      for (const [dx, dy] of [[100, 0], [126, 0], [113, 23], [113, -23], [139, 23]].slice(0, n)) put(g, "red", x + dx!, y + dy!);
      const events = run(g, 1);
      expect(events.some((e) => e.type === "pop" && e.by === "thread_spool")).toBe(n === 5);
      expect(w.strand?.length ?? 0).toBe(n === 5 ? 0 : 1);
    }
  });

  it("볼주머니: 삼킬 것이 없으면 쿨다운을 쓰지 않는다", () => {
    const { g, w } = game("gulp");
    put(g, "red", g.player.x + 320, g.player.y);
    run(g, 2);
    expect(w.fires).toBe(0);
    expect(w.cd).toBe(0);
  });

  it("메아리 나팔: 던진 뒤에 같은 색 공이 한 번 더 나가고, 갈래 A는 더 많이 나간다", () => {
    for (const [lv, branch, echoes] of [[1, null, 1], [7, "A", 4]] as const) {
      const { g } = game("echo", lv, branch);
      run(g, 1);
      const color = g.ball!.current;
      const events = run(g, 1, { ...NO_INPUT, aimX: g.player.x + 100, aimY: g.player.y, throwBall: true });
      events.push(...run(g, 70));
      const throws = events.filter((e) => e.type === "ball-throw");
      expect(throws).toHaveLength(1 + echoes);
      for (const t of throws) expect(t.type === "ball-throw" && t.color).toBe(color);
      expect(events.filter((e) => e.type === "echo")).toHaveLength(echoes);
    }
  });

  it("메아리 나팔: 안 던지면 아무것도 안 나간다", () => {
    const { g, w } = game("echo");
    run(g, 120);
    expect(w.fires).toBe(0);
    expect(g.balls).toHaveLength(0);
  });

  it("해금: 체리 600개, 3쿠션 팝 50번(또는 쿠션 팝 2500번)", () => {
    const s = newSave();
    s.totals.cherries = 600;
    s.totals.threeCushions = 49;
    expect(earnedUnlocks(s)).toContain("gulp");
    expect(earnedUnlocks(s)).not.toContain("echo");
    s.totals.threeCushions = 50;
    expect(earnedUnlocks(s)).toContain("echo");
    // 3쿠션이 안 쌓이는 판만 해도 쿠션 팝으로 열린다
    const t = newSave();
    t.totals.cushionPops = 2500;
    expect(earnedUnlocks(t)).toContain("echo");
  });
});
