import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CHARACTERS } from "../src/data/index.ts";
import { applyMeta, costFor, metaNode, nodeForCharacter, nodesFor, profileForCoins } from "../src/progression/meta.ts";
import { newSave, parseSave, profileOf, serializeSave, spendOnMeta, treeProgress } from "../src/progression/save.ts";

/** 단계를 늘리기 전(12/26, 21b01df 앞)의 트리. 그때 '완료'였던 저장이 새 트리에서도 그대로여야 한다 */
const before = JSON.parse(readFileSync(new URL("fixtures/meta-tree-1226.json", import.meta.url), "utf8")) as { nodes: { id: string; maxLevel: number; costs: number[] }[] };

it("옛 트리를 다 찍은 저장: 산 단계·코인 그대로, 환불 없음, 늘어난 단계를 이어 살 수 있다", () => {
  for (const ch of Object.keys(CHARACTERS)) {
    const old = Object.fromEntries(before.nodes.filter((n) => nodeForCharacter(metaNode(n.id), ch)).map((n) => [n.id, n.maxLevel]));
    const r = parseSave(serializeSave({ ...newSave(), coins: 1000, meta: { [ch]: old } }));
    expect(r.ok).toBe(true);
    if (!r.ok) continue;
    expect([r.save.coins, r.save.metaRefund, profileOf(r.save, ch)]).toEqual([1000, 0, old]);
    expect(treeProgress(r.save, ch)).toBeGreaterThan(0.3);
    expect(treeProgress(r.save, ch)).toBeLessThan(1);
    const more = nodesFor(ch).find((n) => (old[n.id] ?? 0) < n.maxLevel)!;
    const after = spendOnMeta(r.save, ch, more.id);
    expect(after.coins).toBe(1000 - costFor(r.save.meta, ch, more.id)!.cost);
    expect(after.coins).toBeGreaterThanOrEqual(0);
  }
});

it("새 트리를 다 찍으면 진행 100%이고 능력치가 모두 유한하며 음수가 아니다", () => {
  for (const ch of Object.keys(CHARACTERS)) {
    const full = profileForCoins(1e9, ch);
    expect(treeProgress({ ...newSave(), meta: { [ch]: full } }, ch)).toBe(1);
    const m = applyMeta(CHARACTERS[ch]!, full);
    for (const v of [...Object.values(m.character.stats), ...Object.values(m.specials)]) expect(Number.isFinite(v) && (v as number) >= 0).toBe(true);
  }
});
