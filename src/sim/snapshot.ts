/**
 * 스테이지 도중의 게임 상태를 적고 되살린다 (새로고침·갱신·강제 종료 뒤 그 자리에서 이어 하기).
 *
 * 게임 객체는 서로를 참조한다(벽·토템·지연 효과가 무기를 가리키고, Map·Set도 있다). 그래서 객체마다 번호를 매긴
 * 표로 적어, 같은 객체를 가리키던 것은 되살린 뒤에도 같은 객체를 가리키게 한다.
 * 데이터(무기·적·패시브·규칙·스테이지)는 값을 적지 않고 자리를 적어, 되살리는 빌드의 데이터를 다시 잇는다.
 * 되살린 게임은 끊지 않은 게임과 똑같이 굴러간다 (tests/snapshot.test.ts).
 */
import { rebuildGrid } from "../core/game.ts";
import { RULES } from "../core/rules.ts";
import type { Game } from "../core/types.ts";
import { CHARACTERS, ENEMIES, PASSIVES, WEAPONS } from "../data/index.ts";

export const SNAPSHOT_VERSION = 1;

/** 새로 만든 게임이 이미 갖고 있거나(스테이지·적 정의·격자), 화면이 넣는(고르기 함수·보이는 크기) 칸은 적지 않는다 */
const SKIP: ReadonlySet<string> = new Set(["stage", "enemyDefs", "grid", "guards", "drums", "chooseCard", "cardBias", "botReroll", "chooseBranch", "view", "events"]);

type Value = null | boolean | number | string | { at: number } | { x: "nan" | "inf" | "-inf" | "undef" | "-0" };
type Node = ["o", [string, Value][]] | ["a", Value[]] | ["m", [Value, Value][]] | ["s", Value[]] | ["r", string];

export interface Snapshot {
  v: number;
  tick: number;
  rng: number[];
  nodes: Node[];
  root: Value;
}

const roots = (g: Game): [string, unknown][] => [["W", WEAPONS], ["E", ENEMIES], ["P", PASSIVES], ["C", CHARACTERS], ["R", RULES], ["S", g.stage]];

/** 데이터 객체 → 자리 이름. 같은 객체가 여러 자리에 있으면 처음 자리 */
function dataPaths(g: Game): Map<object, string> {
  const out = new Map<object, string>();
  const walk = (v: unknown, path: string): void => {
    if (!v || typeof v !== "object" || out.has(v)) return;
    out.set(v, path);
    for (const [k, child] of Object.entries(v)) walk(child, `${path}\u0001${k}`);
  };
  for (const [name, v] of roots(g)) walk(v, name);
  return out;
}

export function takeSnapshot(g: Game): Snapshot {
  const data = dataPaths(g);
  const seen = new Map<object, number>();
  const nodes: Node[] = [];
  const put = (v: unknown): Value => {
    if (v === null || typeof v === "boolean" || typeof v === "string") return v;
    if (typeof v === "number") {
      if (Number.isNaN(v)) return { x: "nan" };
      if (!Number.isFinite(v)) return { x: v > 0 ? "inf" : "-inf" };
      return Object.is(v, -0) ? { x: "-0" } : v;
    }
    if (v === undefined) return { x: "undef" };
    if (typeof v !== "object") throw new Error(`적을 수 없는 값: ${typeof v}`);
    const known = seen.get(v);
    if (known !== undefined) return { at: known };
    const at = nodes.length;
    seen.set(v, at);
    nodes.push(["a", []]);
    const path = data.get(v);
    if (path !== undefined) nodes[at] = ["r", path];
    else if (Array.isArray(v)) nodes[at] = ["a", v.map(put)];
    else if (v instanceof Map) nodes[at] = ["m", [...v].map(([k, x]): [Value, Value] => [put(k), put(x)])];
    else if (v instanceof Set) nodes[at] = ["s", [...v].map(put)];
    else {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new Error(`적을 수 없는 객체: ${proto?.constructor?.name}`);
      nodes[at] = ["o", Object.entries(v).map(([k, x]): [string, Value] => [k, put(x)])];
    }
    return { at };
  };
  const state = Object.fromEntries(Object.entries(g).filter(([k]) => !SKIP.has(k) && k !== "rng"));
  const root = put(state);
  return { v: SNAPSHOT_VERSION, tick: g.tick, rng: g.rng.state(), nodes, root };
}

/**
 * 새로 만든 같은 스테이지의 게임(fresh) 위에 적어 둔 상태를 얹는다. 맞지 않으면 던진다.
 * fresh에만 있는 칸(적어 둔 뒤 빌드에 새로 생긴 것)은 처음 값이 남는다.
 */
export function applySnapshot(fresh: Game, s: Snapshot): Game {
  if (s.v !== SNAPSHOT_VERSION || !Array.isArray(s.nodes) || !Array.isArray(s.rng) || s.rng.length !== 4) throw new Error("모르는 저장 모양");
  const base = new Map(roots(fresh));
  const made: unknown[] = new Array(s.nodes.length);
  const done: boolean[] = new Array(s.nodes.length).fill(false);
  const get = (v: Value): unknown => {
    if (v === null || typeof v !== "object") return v;
    if ("x" in v) return v.x === "nan" ? NaN : v.x === "inf" ? Infinity : v.x === "-inf" ? -Infinity : v.x === "-0" ? -0 : undefined;
    const i = v.at;
    if (done[i]) return made[i];
    const node = s.nodes[i]!;
    done[i] = true;
    if (node[0] === "r") {
      const [name, ...keys] = node[1].split("\u0001");
      let at: unknown = base.get(name!);
      for (const k of keys) at = (at as Record<string, unknown> | undefined)?.[k];
      if (!at || typeof at !== "object") throw new Error(`데이터에 없다: ${node[1]}`);
      return (made[i] = at);
    }
    if (node[0] === "a") {
      const a: unknown[] = (made[i] = []) as unknown[];
      for (const x of node[1]) a.push(get(x));
      return a;
    }
    if (node[0] === "m") {
      const m = (made[i] = new Map()) as Map<unknown, unknown>;
      for (const [k, x] of node[1]) m.set(get(k), get(x));
      return m;
    }
    if (node[0] === "s") {
      const set = (made[i] = new Set()) as Set<unknown>;
      for (const x of node[1]) set.add(get(x));
      return set;
    }
    const o = (made[i] = {}) as Record<string, unknown>;
    for (const [k, x] of node[1]) o[k] = get(x);
    return o;
  };
  Object.assign(fresh, get(s.root));
  fresh.rng.restore(s.rng);
  fresh.events = [];
  rebuildGrid(fresh);
  return fresh;
}
