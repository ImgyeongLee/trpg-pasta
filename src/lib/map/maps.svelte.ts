// 조사 맵 다루기: 맵·점·선·판정 추가/수정/삭제, 내용 글, 판정 명령, 조사 표시.
// 맵 데이터는 시나리오(scenario.maps)에 붙어 있어 리셋·세이브·되살리기를 함께 한다.

import { layout } from "$lib/layout.svelte";
import { macros, type Macro } from "$lib/macros/state.svelte";
import { scenario } from "$lib/scenario/state.svelte";
import type { Block } from "$lib/scenario/types";
import type { InvMap, MapCheck, MapContent, MapNode, MapNodeKind } from "./types";

const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** 화면 상태: 지금 보는 맵과 고른 점 (조사 맵 페이지·복사 페이지가 함께 쓴다) */
export const mapView = $state<{ mapId: string | null; nodeId: string | null }>({ mapId: null, nodeId: null });

export function currentMap(): InvMap | undefined {
  return scenario.maps.find((m) => m.id === mapView.mapId) ?? scenario.maps[0];
}

// ── 맵 ──

export function addMap(name = "새 맵"): InvMap {
  scenario.maps.push({ id: newId("m"), name, nodes: [], edges: [] });
  const map = scenario.maps[scenario.maps.length - 1];
  mapView.mapId = map.id;
  mapView.nodeId = null;
  return map;
}

export function renameMap(map: InvMap, name: string) {
  if (name.trim()) map.name = name.trim();
}

export function removeMap(map: InvMap) {
  scenario.maps = scenario.maps.filter((m) => m.id !== map.id);
  if (mapView.mapId === map.id) {
    mapView.mapId = scenario.maps[0]?.id ?? null;
    mapView.nodeId = null;
  }
}

// ── 점·선 ──

const emptyContent = (): MapContent => ({ text: "" });

export function addNode(map: InvMap, kind: MapNodeKind, at: { x: number; y: number }, linkTo?: MapNode): MapNode {
  const count = map.nodes.filter((n) => n.kind === kind).length + 1;
  map.nodes.push({
    id: newId("n"),
    kind,
    name: kind === "place" ? `장소 ${count}` : `조사 대상 ${count}`,
    x: at.x,
    y: at.y,
    description: emptyContent(),
    checks: [],
  });
  const node = map.nodes[map.nodes.length - 1];
  if (linkTo) connect(map, linkTo.id, node.id);
  mapView.nodeId = node.id;
  return node;
}

export function removeNode(map: InvMap, node: MapNode) {
  map.nodes = map.nodes.filter((n) => n.id !== node.id);
  map.edges = map.edges.filter((e) => e.from !== node.id && e.to !== node.id);
  if (mapView.nodeId === node.id) mapView.nodeId = null;
}

export const isConnected = (map: InvMap, a: string, b: string) =>
  map.edges.some((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));

/** 두 점을 잇는다 (이미 이어져 있거나 같은 점이면 그대로) */
export function connect(map: InvMap, a: string, b: string) {
  if (a === b || isConnected(map, a, b)) return;
  map.edges.push({ id: newId("e"), from: a, to: b });
}

export function disconnect(map: InvMap, a: string, b: string) {
  map.edges = map.edges.filter((e) => !((e.from === a && e.to === b) || (e.from === b && e.to === a)));
}

/** 이어진 점들 */
export function neighbors(map: InvMap, node: MapNode): MapNode[] {
  const ids = map.edges.flatMap((e) => (e.from === node.id ? [e.to] : e.to === node.id ? [e.from] : []));
  return map.nodes.filter((n) => ids.includes(n.id));
}

// ── 판정 ──

export function addCheck(node: MapNode) {
  node.checks.push({ id: newId("c"), skill: "", success: emptyContent(), failure: emptyContent() });
}

export function removeCheck(node: MapNode, check: MapCheck) {
  node.checks = node.checks.filter((c) => c.id !== check.id);
}

// ── 내용 글 ──

export function findBlock(id: number | undefined): Block | undefined {
  if (id === undefined) return undefined;
  for (const s of scenario.sections) {
    const b = s.blocks.find((b) => b.id === id);
    if (b) return b;
  }
  return undefined;
}

/** 연결한 블록이 지워졌는지 */
export function isBroken(c: MapContent): boolean {
  return c.block !== undefined && !findBlock(c.block);
}

/** 화면에 보이고 복사될 글 (이름 치환 포함). 연결이 끊겼으면 연결할 때의 글. */
export function contentText(c: MapContent): string {
  const block = findBlock(c.block);
  if (block && block.type !== "image") return scenario.finalText(block);
  return scenario.substitutedFree.get(c.text) ?? c.text;
}

/** 시나리오 블록을 내용에 연결한다 (사본을 남겨 지워졌을 때도 보이게) */
export function linkBlock(c: MapContent, block: Block) {
  if (block.type === "image") return;
  c.block = block.id;
  c.text = block.text;
}

/** 연결을 끊고 지금 글을 직접 쓴 글로 남긴다 */
export function unlinkBlock(c: MapContent) {
  const block = findBlock(c.block);
  if (block && block.type !== "image") c.text = block.text;
  delete c.block;
}

// ── 판정 명령 (채팅 매크로를 판정 형식으로 재사용) ──

export const FALLBACK_CHECK = "CC<={수치} 【{기능}】";
/** 판정 형식 매크로에서 판정의 기능 이름이 들어가는 변수 */
export const SKILL_VAR = "기능";

/** 판정 형식으로 쓸 매크로: 고른 것 → 이름이 「기능 판정」인 것 → 없음(기본 형식) */
export function checkMacro(): Macro | undefined {
  return macros.macros.find((m) => m.id === layout.checkMacroId) ?? macros.macros.find((m) => m.name === "기능 판정");
}

export const checkTemplate = () => checkMacro()?.body ?? FALLBACK_CHECK;

// ── 조사 표시 ──

export const usedKey = (id: string, part: "desc" | "cmd" | "ok" | "ng") => `${id}:${part}`;

export function markUsed(key: string) {
  scenario.mapUsed.add(key);
}

/** 이 점에서 카드를 하나라도 복사했는지 */
export function nodeUsed(node: MapNode): boolean {
  if (scenario.mapUsed.has(usedKey(node.id, "desc"))) return true;
  return node.checks.some((c) => ["cmd", "ok", "ng"].some((p) => scenario.mapUsed.has(usedKey(c.id, p as "cmd"))));
}

export function clearUsed() {
  scenario.mapUsed.clear();
}
