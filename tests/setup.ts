/**
 * 시험 하나가 끝날 때마다 이벤트 루프에 차례를 넘긴다.
 * 시뮬 시험은 기다리는 곳 없이 계산만 해서, 한 파일의 시험이 이어 돌면 러너의 응답을 읽을 틈이 없다.
 * 바쁜 기계에서 그 시간이 60초를 넘으면 시험은 다 통과했는데 `Timeout calling "onTaskUpdate"`로 실패했다.
 */
import { setImmediate as macrotask } from "node:timers/promises";
import { afterEach } from "vitest";

// node:timers에서 가져온 것은 가짜 타이머(vi.useFakeTimers)에 걸리지 않는다
afterEach(() => macrotask());
