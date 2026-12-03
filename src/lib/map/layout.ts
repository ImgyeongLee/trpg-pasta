// 조사 맵 자동 정렬 (순수 함수): 장소를 가로로 늘어놓고, 각 장소에 이어진 조사 대상을 그 아래 세로로 쌓는다.
// 장소끼리 이어진 순서(너비 우선)를 따라 이웃한 장소가 옆에 오게 하고, 어디에도 안 이어진 조사 대상은 맨 아래 줄에 둔다.

import type { InvMap } from "./types";

const PLACE_GAP_X = 240;
const OBJECT_TOP = 110;
const OBJECT_GAP_Y = 72;
const LOOSE_GAP_X = 180;

export function autoLayout(map: InvMap): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>(map.nodes.map((n) => [n.id, []]));
  for (const e of map.edges) {
    adj.get(e.from)?.push(e.to);
    adj.get(e.to)?.push(e.from);
  }

  // 장소 순서: 지금 x가 작은 장소부터, 장소끼리의 선을 따라 너비 우선
  const places = map.nodes.filter((n) => n.kind === "place").sort((a, b) => a.x - b.x || a.y - b.y);
  const order: string[] = [];
  const seen = new Set<string>();
  for (const start of places) {
    if (seen.has(start.id)) continue;
    const queue = [start.id];
    seen.add(start.id);
    while (queue.length) {
      const id = queue.shift()!;
      order.push(id);
      for (const next of adj.get(id) ?? []) {
        if (!seen.has(next) && byId.get(next)?.kind === "place") {
          seen.add(next);
          queue.push(next);
        }
      }
    }
  }

  // 장소마다 이어진 조사 대상 (한 대상은 처음 만난 장소 하나에만)
  const placed = new Set<string>();
  let maxY = 0;
  order.forEach((id, i) => {
    const x = i * PLACE_GAP_X;
    out.set(id, { x, y: 0 });
    const objects = (adj.get(id) ?? [])
      .map((o) => byId.get(o)!)
      .filter((n) => n && n.kind === "object" && !placed.has(n.id))
      .sort((a, b) => a.y - b.y);
    objects.forEach((o, j) => {
      placed.add(o.id);
      const y = OBJECT_TOP + j * OBJECT_GAP_Y;
      out.set(o.id, { x, y });
      maxY = Math.max(maxY, y);
    });
  });

  // 장소에 안 이어진 조사 대상
  const loose = map.nodes.filter((n) => n.kind === "object" && !placed.has(n.id)).sort((a, b) => a.x - b.x);
  const looseY = (order.length ? maxY + OBJECT_TOP + 40 : 0);
  loose.forEach((o, i) => out.set(o.id, { x: i * LOOSE_GAP_X, y: looseY }));
  return out;
}
