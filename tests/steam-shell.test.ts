/** 스팀 연결(desktop/steam.cjs): 스팀이 없으면 조용히 넘어가고, 있으면 업적을 한 번씩만 알린다 */
import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

type Steam = { on: boolean; achieve(id: unknown): void; stop(): void };
const { connectSteam, RETRY_TIMES } = createRequire(import.meta.url)("../desktop/steam.cjs") as {
  connectSteam: (o: { fs: unknown; idFile: string; load: () => unknown; log: (...a: unknown[]) => void; retryMs?: number }) => Steam;
  RETRY_TIMES: number;
};

const files = (text: string | null) => ({ existsSync: () => text !== null, readFileSync: () => text });
/** 흉내 낸 steamworks.js. ok가 false인 동안은 activate가 실패한다 */
function fake(state = { ok: true }) {
  const active = new Set<string>();
  const calls: string[] = [];
  const sw = {
    ids: [] as number[],
    overlay: 0,
    init(id: number) {
      sw.ids.push(id);
      return {
        achievement: {
          isActivated: (a: string) => active.has(a),
          activate: (a: string) => {
            calls.push(a);
            if (state.ok) active.add(a);
            return state.ok;
          },
        },
      };
    },
    electronEnableSteamOverlay() {
      sw.overlay++;
    },
  };
  return { sw, active, calls, state };
}

afterEach(() => vi.useRealTimers());

describe("스팀이 없을 때", () => {
  it("앱 ID 파일이 없으면 라이브러리를 부르지도, 무엇을 남기지도 않는다", () => {
    const log = vi.fn();
    const load = vi.fn();
    const s = connectSteam({ fs: files(null), idFile: "x", load, log });
    s.achieve("WIN_RUN");
    expect([s.on, load.mock.calls.length, log.mock.calls.length]).toEqual([false, 0, 0]);
  });

  it("라이브러리가 없거나 스팀이 꺼져 있거나 ID가 숫자가 아니면 한 줄만 남기고 논다", () => {
    const missing = () => {
      throw new Error("Cannot find module 'steamworks.js'");
    };
    const closed = () => ({
      init: () => {
        throw new Error("Steam is not running");
      },
    });
    for (const [text, load] of [["480", missing], ["480", closed], ["", () => fake().sw], ["앱 ID", () => fake().sw]] as const) {
      const log = vi.fn();
      const s = connectSteam({ fs: files(text), idFile: "x", load, log });
      expect(() => s.achieve("WIN_RUN")).not.toThrow();
      expect([s.on, log.mock.calls.length, log.mock.calls[0]?.[0]]).toEqual([false, 1, "스팀 없이 실행:"]);
    }
  });
});

describe("스팀이 있을 때", () => {
  it("앱 ID로 붙고 오버레이를 켜며, 업적은 한 번씩만 알린다", () => {
    const f = fake();
    const s = connectSteam({ fs: files("480\n"), idFile: "x", load: () => f.sw, log: vi.fn() });
    for (const id of ["WIN_RUN", "WIN_RUN", "CHAIN_6", "WIN_RUN"]) s.achieve(id);
    expect([s.on, f.sw.ids, f.sw.overlay, f.calls]).toEqual([true, [480], 1, ["WIN_RUN", "CHAIN_6"]]);
  });

  it("오버레이를 못 켜도 업적은 알린다", () => {
    const f = fake();
    f.sw.electronEnableSteamOverlay = () => {
      throw new Error("no electron");
    };
    const s = connectSteam({ fs: files("480"), idFile: "x", load: () => f.sw, log: vi.fn() });
    s.achieve("WIN_RUN");
    expect([...f.active]).toEqual(["WIN_RUN"]);
  });

  it("바로 안 되면 조금 뒤에 다시 하고, 끝까지 안 되면 그만두고 남긴다", () => {
    vi.useFakeTimers();
    const f = fake({ ok: false });
    const log = vi.fn();
    const s = connectSteam({ fs: files("480"), idFile: "x", load: () => f.sw, log, retryMs: 10 });
    s.achieve("WIN_RUN");
    vi.advanceTimersByTime(10);
    f.state.ok = true;
    vi.advanceTimersByTime(10);
    expect([...f.active]).toEqual(["WIN_RUN"]);
    expect(f.calls.length).toBe(3);

    f.state.ok = false;
    s.achieve("NOT_IN_STEAM");
    vi.advanceTimersByTime(10 * RETRY_TIMES * 2);
    expect(f.calls.filter((c) => c === "NOT_IN_STEAM").length).toBe(RETRY_TIMES);
    expect(log.mock.calls.filter((c) => c[1] === "NOT_IN_STEAM").length).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
