// 조사 맵 ↔ 세이브 형식. 블록 연결은 실행 중 id 대신 (집합 번호, 블록 번호)로 저장한다.

import type { Section } from "$lib/scenario/types";
import type { InvMap, MapContent, SavedContent, SavedMap } from "./types";

const round = (v: number) => Math.round(v);

export function packMaps(maps: InvMap[], sections: Section[]): SavedMap[] {
  const where = new Map<number, [number, number]>();
  sections.forEach((s, si) => s.blocks.forEach((b, bi) => where.set(b.id, [si, bi])));
  const pack = (c: MapContent): SavedContent | undefined => {
    const at = c.block !== undefined ? where.get(c.block) : undefined;
    const out: SavedContent = {};
    if (c.text) out.x = c.text;
    if (at) out.b = at;
    return out.x !== undefined || out.b ? out : undefined;
  };
  return maps.map((m) => ({
    i: m.id,
    n: m.name,
    nodes: m.nodes.map((n) => {
      const d = pack(n.description);
      return {
        i: n.id,
        k: n.kind === "place" ? "p" : "o",
        n: n.name,
        x: round(n.x),
        y: round(n.y),
        ...(d ? { d } : {}),
        ...(n.note?.trim() ? { m: n.note } : {}),
        ...(n.checks.length
          ? {
              c: n.checks.map((c) => {
                const ok = pack(c.success);
                const ng = pack(c.failure);
                return { i: c.id, s: c.skill, ...(ok ? { ok } : {}), ...(ng ? { ng } : {}) };
              }),
            }
          : {}),
      };
    }),
    e: m.edges.map((e) => [e.from, e.to]),
  }));
}

export function unpackMaps(saved: SavedMap[] | undefined, sections: Section[]): InvMap[] {
  if (!Array.isArray(saved)) return [];
  let seq = 0;
  const unpack = (c: SavedContent | undefined): MapContent => {
    const block = c?.b ? sections[c.b[0]]?.blocks[c.b[1]]?.id : undefined;
    return { text: c?.x ?? "", ...(block !== undefined ? { block } : {}) };
  };
  return saved.map((m) => {
    const nodes = (m.nodes ?? []).map((n) => ({
      id: n.i,
      kind: n.k === "p" ? ("place" as const) : ("object" as const),
      name: n.n ?? "",
      x: Number(n.x) || 0,
      y: Number(n.y) || 0,
      description: unpack(n.d),
      checks: (n.c ?? []).map((c) => ({ id: c.i, skill: c.s ?? "", success: unpack(c.ok), failure: unpack(c.ng) })),
      ...(typeof n.m === "string" && n.m ? { note: n.m } : {}),
    }));
    const ids = new Set(nodes.map((n) => n.id));
    const edges = (m.e ?? []).filter(([a, b]) => ids.has(a) && ids.has(b)).map(([from, to]) => ({ id: `e${++seq}-${from}-${to}`, from, to }));
    return { id: m.i, name: m.n ?? "맵", nodes, edges };
  });
}
