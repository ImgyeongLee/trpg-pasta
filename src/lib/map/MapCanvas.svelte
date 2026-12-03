<script lang="ts">
  // 조사 맵 캔버스: 선은 SVG, 점은 HTML. 빈 곳을 끌면 맵이 움직이고, ⌘/Ctrl+휠(트랙패드 핀치)로 확대·축소, 휠로 이동.
  // 편집이면 점을 끌어 옮기고, 「선 잇기」를 켠 뒤 다른 점을 누르면 두 점을 잇는다 (이미 이어져 있으면 끊는다).
  import { MapPin, Maximize, Search, StickyNote, ZoomIn, ZoomOut } from "$lib/icons";
  import { connect, disconnect, isConnected, mapView, nodeUsed } from "./maps.svelte";
  import type { InvMap, MapNode } from "./types";

  let {
    map,
    editable = false,
    connectFrom = $bindable(null),
  }: {
    map: InvMap;
    editable?: boolean;
    /** 「선 잇기」를 시작한 점 id (편집에서만) */
    connectFrom?: string | null;
  } = $props();

  let box = $state<HTMLDivElement>();
  /** 맵 좌표 → 화면: 화면 = 맵 × k + (x, y) */
  let view = $state({ x: 0, y: 0, k: 1 });

  const MIN_K = 0.25;
  const MAX_K = 2;
  const clampK = (k: number) => Math.min(MAX_K, Math.max(MIN_K, k));

  const byId = $derived(new Map(map.nodes.map((n) => [n.id, n])));
  const selected = $derived(mapView.nodeId);

  // ── 끌기 (맵 이동 / 점 이동) ──
  type Drag =
    | { kind: "pan"; sx: number; sy: number; vx: number; vy: number; moved: boolean }
    | { kind: "node"; node: MapNode; sx: number; sy: number; nx: number; ny: number; moved: boolean };
  let drag: Drag | null = null;

  function onBackgroundDown(e: PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest(".node, .zoom")) return;
    drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
    box?.setPointerCapture(e.pointerId);
  }

  function onNodeDown(e: PointerEvent, node: MapNode) {
    if (e.button !== 0) return;
    e.stopPropagation();
    drag = { kind: "node", node, sx: e.clientX, sy: e.clientY, nx: node.x, ny: node.y, moved: false };
    box?.setPointerCapture(e.pointerId);
  }

  function onMove(e: PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    if (drag.kind === "pan") {
      view.x = drag.vx + dx;
      view.y = drag.vy + dy;
    } else if (editable) {
      drag.node.x = Math.round(drag.nx + dx / view.k);
      drag.node.y = Math.round(drag.ny + dy / view.k);
    }
  }

  function onUp() {
    const d = drag;
    drag = null;
    if (!d || d.moved) return;
    if (d.kind === "pan") {
      // 빈 곳을 눌렀다: 고르기·선 잇기 해제
      mapView.nodeId = null;
      connectFrom = null;
    } else {
      clickNode(d.node);
    }
  }

  function clickNode(node: MapNode) {
    if (editable && connectFrom && connectFrom !== node.id) {
      if (isConnected(map, connectFrom, node.id)) disconnect(map, connectFrom, node.id);
      else connect(map, connectFrom, node.id);
      connectFrom = null;
    }
    mapView.nodeId = node.id;
  }

  // ── 확대·축소 ──

  function zoomAt(k: number, cx: number, cy: number) {
    const next = clampK(k);
    view.x = cx - ((cx - view.x) * next) / view.k;
    view.y = cy - ((cy - view.y) * next) / view.k;
    view.k = next;
  }

  function zoomBy(factor: number) {
    if (!box) return;
    zoomAt(view.k * factor, box.clientWidth / 2, box.clientHeight / 2);
  }

  // 휠은 기본 동작(페이지 스크롤)을 막아야 해서 passive가 아닌 리스너로 단다.
  $effect(() => {
    const el = box;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(view.k * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else {
        view.x -= e.deltaX;
        view.y -= e.deltaY;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  /** 맵 전체가 화면에 들어오게 */
  export function fit() {
    if (!box) return;
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!map.nodes.length || !w || !h) {
      view = { x: w / 2, y: h / 2, k: 1 };
      return;
    }
    const xs = map.nodes.map((n) => n.x);
    const ys = map.nodes.map((n) => n.y);
    const pad = 90;
    const minX = Math.min(...xs) - pad;
    const maxX = Math.max(...xs) + pad;
    const minY = Math.min(...ys) - pad / 2;
    const maxY = Math.max(...ys) + pad / 2;
    const k = clampK(Math.min(1.2, w / (maxX - minX), h / (maxY - minY)));
    view = { k, x: w / 2 - ((minX + maxX) / 2) * k, y: h / 2 - ((minY + maxY) / 2) * k };
  }

  /** 지금 화면 가운데의 맵 좌표 (새 점을 둘 자리) */
  export function center(): { x: number; y: number } {
    if (!box) return { x: 0, y: 0 };
    return { x: Math.round((box.clientWidth / 2 - view.x) / view.k), y: Math.round((box.clientHeight / 2 - view.y) / view.k) };
  }

  // 맵을 바꾸면 전체 보기로 시작한다.
  let fittedFor: string | null = null;
  $effect(() => {
    const id = map.id;
    if (box && fittedFor !== id) {
      fittedFor = id;
      requestAnimationFrame(fit);
    }
  });
</script>

<div
  class="canvas"
  class:connecting={!!connectFrom}
  bind:this={box}
  onpointerdown={onBackgroundDown}
  onpointermove={onMove}
  onpointerup={onUp}
  onpointercancel={() => (drag = null)}
  role="application"
  aria-label="조사 맵"
>
  <div class="layer" style:transform="translate({view.x}px, {view.y}px) scale({view.k})">
    <svg class="edges" width="1" height="1" aria-hidden="true">
      {#each map.edges as edge (edge.id)}
        {@const a = byId.get(edge.from)}
        {@const b = byId.get(edge.to)}
        {#if a && b}
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class:hot={selected === a.id || selected === b.id} />
        {/if}
      {/each}
    </svg>
    {#each map.nodes as node (node.id)}
      <button
        type="button"
        class="node {node.kind}"
        class:selected={selected === node.id}
        class:source={connectFrom === node.id}
        class:used={nodeUsed(node)}
        class:linkable={!!connectFrom && connectFrom !== node.id}
        style:left="{node.x}px"
        style:top="{node.y}px"
        onpointerdown={(e) => onNodeDown(e, node)}
        onkeydown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            clickNode(node);
          }
        }}
        title={node.kind === "place" ? "장소" : "조사 대상"}
      >
        {#if node.kind === "place"}<MapPin size={14} />{:else}<Search size={13} />{/if}
        <span>{node.name || "(이름 없음)"}</span>
        {#if node.note?.trim()}<span class="memo" title="GM 메모 있음"><StickyNote size={11} /></span>{/if}
      </button>
    {/each}
  </div>

  {#if !map.nodes.length}
    <p class="empty muted">{editable ? "위의 「장소 추가」·「조사 대상 추가」로 점을 놓으세요." : "이 맵에는 아직 점이 없습니다."}</p>
  {/if}
  {#if connectFrom}
    <p class="hint">이을 점을 누르세요 · 이미 이어진 점을 누르면 끊깁니다 · 빈 곳을 누르면 취소</p>
  {/if}

  <div class="zoom">
    <button type="button" class="icon-btn" onclick={() => zoomBy(1.2)} title="확대 (⌘/Ctrl+휠)" aria-label="확대"><ZoomIn size={16} /></button>
    <button type="button" class="icon-btn" onclick={() => zoomBy(1 / 1.2)} title="축소" aria-label="축소"><ZoomOut size={16} /></button>
    <button type="button" class="icon-btn" onclick={fit} title="전체 보기" aria-label="전체 보기"><Maximize size={15} /></button>
  </div>
</div>

<style>
  .canvas {
    position: relative;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    background-color: var(--bg);
    background-image: radial-gradient(color-mix(in srgb, var(--text-faint) 35%, transparent) 1px, transparent 1px);
    background-size: 22px 22px;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .canvas:active {
    cursor: grabbing;
  }

  .layer {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }

  .edges {
    position: absolute;
    top: 0;
    left: 0;
    overflow: visible;
    pointer-events: none;
  }

  line {
    stroke: var(--border-strong);
    stroke-width: 2;
  }

  line.hot {
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  .node {
    position: absolute;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 200px;
    transform: translate(-50%, -50%);
    border: 1.5px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: var(--shadow);
  }

  .node span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 장소: 네모, 굵은 글씨 / 조사 대상: 둥근 알약 */
  .node.place {
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    font-weight: 600;
  }

  .node.place :global(svg) {
    color: var(--accent);
  }

  .node.object {
    padding: 5px 11px;
    border-radius: 999px;
    background: var(--surface-2);
  }

  .node.object :global(svg) {
    color: var(--text-muted);
  }

  .node .memo {
    display: inline-flex;
    flex: none;
    color: var(--note);
  }

  .node .memo :global(svg) {
    color: var(--note);
  }

  .node:hover {
    border-color: var(--accent);
  }

  .node.used {
    opacity: 0.5;
  }

  .node.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft), var(--shadow);
    opacity: 1;
  }

  .node.source {
    border-style: dashed;
    border-color: var(--accent);
  }

  .connecting .node.linkable:hover {
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .empty,
  .hint {
    position: absolute;
    left: 50%;
    margin: 0;
    transform: translateX(-50%);
    font-size: 13px;
    text-align: center;
    pointer-events: none;
  }

  .empty {
    top: 45%;
  }

  .hint {
    top: 10px;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12px;
  }

  .zoom {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: flex;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: var(--shadow);
  }
</style>
