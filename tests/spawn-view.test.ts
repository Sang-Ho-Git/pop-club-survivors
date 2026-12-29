/** 방울은 어느 화면에서도 보이는 곳에 나타나지 않는다 (카메라는 벽에서 멈춘다) */
import { describe, expect, it } from "vitest";
import { spawnGroup, spawnPoint } from "../src/combat/spawner.ts";
import { tickIncident } from "../src/combat/incidents.ts";
import { cameraCenter } from "../src/core/camera.ts";
import { startStage } from "../src/sim/campaign.ts";

const VIEWS = [[1102, 620], [1102, 689], [1102, 826], [1470, 620], [1488, 620], [620, 1340]] as const;
const SPOTS = [[960, 540], [500, 400], [30, 540], [1890, 540], [960, 30], [960, 1050], [30, 30], [1890, 1050]] as const;

describe("방울이 나오는 곳", () => {
  it("모든 화면 비율·자리에서 보이는 네모 밖", () => {
    for (const [vw, vh] of VIEWS) {
      const g = startStage(5, "olly", "stage01", null, undefined, true, true);
      g.view = { w: vw, h: vh };
      for (const [px, py] of SPOTS) {
        g.player.x = px;
        g.player.y = py;
        const c = cameraCenter(px, py, g.arena.w, g.arena.h, vw, vh);
        for (let i = 0; i < 500; i++) {
          const at = spawnPoint(g);
          expect(Math.abs(at.x - c.x) < vw / 2 + 14 && Math.abs(at.y - c.y) < vh / 2 + 14, `${vw}x${vh} (${px},${py}) → ${at.x},${at.y}`).toBe(false);
        }
      }
    }
  });

  it("물결의 짝까지 모두 보이는 네모 밖 (가로 화면)", () => {
    for (const [vw, vh] of VIEWS.filter(([w, h]) => w > h)) {
      const g = startStage(5, "olly", "stage09", null, undefined, true, true);
      g.view = { w: vw, h: vh };
      g.player.stats.rainbow = 0.3; // 무지개 잉크: 짝 바깥쪽에 하나 더
      for (const [px, py] of SPOTS) {
        g.player.x = px;
        g.player.y = py;
        const c = cameraCenter(px, py, g.arena.w, g.arena.h, vw, vh);
        for (let i = 0; i < 200; i++) {
          g.enemies.length = 0;
          spawnGroup(g, g.stage!);
          for (const e of g.enemies) expect(Math.min(vw / 2 - Math.abs(e.x - c.x), vh / 2 - Math.abs(e.y - c.y)), `${vw}x${vh} (${px},${py}) ${e.kind}`).toBeLessThan(20);
        }
      }
    }
  });

  it("무지개 소풍의 줄 끝까지 보이는 네모 밖", () => {
    for (const [vw, vh] of VIEWS.filter(([w, h]) => w > h)) {
      const g = startStage(5, "olly", "stage09", null, undefined, true, true);
      g.view = { w: vw, h: vh };
      for (const [px, py] of SPOTS) {
        g.player.x = px;
        g.player.y = py;
        const c = cameraCenter(px, py, g.arena.w, g.arena.h, vw, vh);
        for (let i = 0; i < 200; i++) {
          g.enemies.length = 0;
          g.incident = { kind: "parade", at: 0, x: 0, y: 0, left: 0, hold: 0, state: "wait" };
          tickIncident(g);
          expect(g.enemies.length).toBeGreaterThan(0);
          for (const e of g.enemies) expect(Math.min(vw / 2 - Math.abs(e.x - c.x), vh / 2 - Math.abs(e.y - c.y)), `${vw}x${vh} (${px},${py})`).toBeLessThan(20);
        }
      }
    }
  });

  it("가로 화면이면 창 크기가 달라도 같은 자리", () => {
    const at = (w: number, h: number) => {
      const g = startStage(5, "olly", "stage01", null, undefined, true, true);
      g.view = { w, h };
      g.player.x = 30;
      return Array.from({ length: 50 }, () => spawnPoint(g));
    };
    expect(at(1102, 620)).toEqual(at(1488, 620));
    expect(at(1102, 826)).toEqual(at(1280, 720));
  });
});
