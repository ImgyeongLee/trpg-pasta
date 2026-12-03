<script lang="ts">
  // 「조사 맵」 페이지: 맵을 만들고(편집) 눌러서 복사(진행)한다. 진행은 복사 페이지에서도 할 수 있다 (MapPlay).
  import { MapPin, Network, Pencil, Play, Plus, RotateCcw, Search, Waypoints } from "$lib/icons";
  import { layout } from "$lib/layout.svelte";
  import { macros } from "$lib/macros/state.svelte";
  import { scenario } from "$lib/scenario/state.svelte";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { autoLayout } from "./layout";
  import MapCanvas from "./MapCanvas.svelte";
  import { addMap, addNode, checkMacro, clearUsed, currentMap, mapView, removeMap, renameMap } from "./maps.svelte";
  import NodePanel from "./NodePanel.svelte";
  import type { MapNode } from "./types";

  let editing = $state(true);
  let connectFrom = $state<string | null>(null);
  let canvas = $state<MapCanvas>();

  const map = $derived(currentMap());
  const node = $derived(map?.nodes.find((n) => n.id === mapView.nodeId));
  const mapOptions = $derived(scenario.maps.map((m) => ({ value: m.id, label: m.name, hint: `점 ${m.nodes.length}` })));
  const macroOptions = $derived([
    ...macros.macros.map((m) => ({ value: m.id, label: m.name, hint: m.body })),
    ...(macros.macros.length ? [] : [{ value: "", label: "기본 형식", hint: "CC<={수치} 【{기능}】" }]),
  ]);

  $effect(() => {
    macros.load();
  });

  // ── 맵 이름 바꾸기 ──
  let renaming = $state(false);
  let draft = $state("");

  function startRename() {
    if (!map) return;
    draft = map.name;
    renaming = true;
  }

  function commitRename() {
    if (map && renaming) renameMap(map, draft);
    renaming = false;
  }

  /** 새 점: 화면 가운데에. 장소를 고른 채 조사 대상을 더하면 그 장소에 잇고 아래에 둔다. */
  function add(kind: MapNode["kind"]) {
    if (!map) return;
    const anchor = kind === "object" && node?.kind === "place" ? node : undefined;
    const at = anchor ? { x: anchor.x + 40 * ((map.edges.filter((e) => e.from === anchor.id || e.to === anchor.id).length % 3) - 1), y: anchor.y + 110 } : (canvas?.center() ?? { x: 0, y: 0 });
    addNode(map, kind, at, anchor);
  }

  function arrange() {
    if (!map) return;
    const pos = autoLayout(map);
    for (const n of map.nodes) {
      const p = pos.get(n.id);
      if (p) {
        n.x = p.x;
        n.y = p.y;
      }
    }
    requestAnimationFrame(() => canvas?.fit());
  }
</script>

<div class="map-page">
  <header class="top">
    <div class="title">
      <Waypoints size={20} />
      <h1>조사 맵</h1>
      {#if scenario.sourceName}
        {#if map}
          {#if renaming}
            <input
              class="input rename"
              bind:value={draft}
              aria-label="맵 이름"
              onkeydown={(e) => {
                if (e.isComposing) return;
                if (e.key === "Enter") commitRename();
                else if (e.key === "Escape") {
                  e.stopPropagation();
                  renaming = false;
                }
              }}
              onblur={commitRename}
            />
          {:else}
            <Select label="맵" size="sm" options={mapOptions} value={map.id} onchange={(id) => ((mapView.mapId = id), (mapView.nodeId = null))} />
            <button type="button" class="icon-btn" onclick={startRename} title="맵 이름 바꾸기" aria-label="맵 이름 바꾸기"><Pencil size={14} /></button>
            <ConfirmButton onconfirm={() => removeMap(map)} title="맵 지우기 (두 번 눌러야 지워집니다)" confirmLabel="한 번 더 눌러 맵 삭제" />
          {/if}
        {/if}
        <button type="button" class="btn sm" onclick={() => addMap(`맵 ${scenario.maps.length + 1}`)}><Plus size={14} /> 새 맵</button>
      {/if}
    </div>
    {#if map}
      <div class="tools">
        <span class="check-format" title="판정 명령을 만들 채팅 매크로. 매크로 본문의 {'{기능}'} 자리에 판정의 기능 이름이 들어갑니다.">
          <span class="muted">판정 형식</span>
          <Select label="판정 형식" size="sm" options={macroOptions} value={checkMacro()?.id ?? ""} onchange={(id) => (layout.checkMacroId = id || null)} />
        </span>
        <button type="button" class="btn sm" onclick={clearUsed} title="복사해서 흐려진 카드·점을 다시 선명하게"><RotateCcw size={14} /> 조사 표시 지우기</button>
        <div class="mode" role="radiogroup" aria-label="모드">
          <button type="button" class="btn sm" class:on={editing} role="radio" aria-checked={editing} onclick={() => (editing = true)}><Pencil size={13} /> 편집</button>
          <button
            type="button"
            class="btn sm"
            class:on={!editing}
            role="radio"
            aria-checked={!editing}
            onclick={() => {
              editing = false;
              connectFrom = null;
            }}><Play size={13} /> 진행</button
          >
        </div>
      </div>
    {/if}
  </header>

  {#if !scenario.sourceName}
    <p class="intro muted">「시나리오 준비」에서 시나리오를 불러오거나 세이브를 열면 조사 맵을 만들 수 있습니다. 맵은 시나리오 세이브에 함께 저장됩니다.</p>
  {:else if !map}
    <div class="intro">
      <p class="muted">장소와 조사 대상을 점으로 놓고 선으로 이어, 플레이어가 어디를 조사하든 바로 찾아 서술·판정을 복사합니다.</p>
      <button type="button" class="btn primary" onclick={() => addMap("맵 1")}><Plus size={15} /> 첫 맵 만들기</button>
    </div>
  {:else}
    {#if editing}
      <div class="edit-bar">
        <button type="button" class="btn sm" onclick={() => add("place")} title="화면 가운데에 장소 점 추가"><MapPin size={14} /> 장소 추가</button>
        <button type="button" class="btn sm" onclick={() => add("object")} title="장소를 고른 채 누르면 그 장소에 이어서 추가"><Search size={14} /> 조사 대상 추가</button>
        <button type="button" class="btn sm" onclick={arrange} title="장소를 가로로, 각 장소에 이어진 조사 대상을 그 아래로 정리" disabled={!map.nodes.length}><Network size={14} /> 자동 정렬</button>
        <span class="muted hint">점을 끌어 옮기기 · 빈 곳을 끌어 맵 이동 · ⌘/Ctrl+휠로 확대</span>
      </div>
    {/if}
    <div class="body">
      <div class="canvas-slot">
        <MapCanvas bind:this={canvas} {map} editable={editing} bind:connectFrom />
      </div>
      <aside class="side">
        {#if node}
          <NodePanel {map} {node} editable={editing} onconnect={(n) => (connectFrom = n.id)} />
        {:else}
          <p class="muted pick">맵에서 점을 누르면 {editing ? "여기서 서술·판정을 넣습니다." : "서술·판정 카드가 나옵니다. 누르면 복사돼요."}</p>
        {/if}
      </aside>
    </div>
  {/if}
</div>

<style>
  .map-page {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }

  .title,
  .tools,
  .edit-bar,
  .mode,
  .check-format {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .title :global(svg:first-child) {
    color: var(--accent);
  }

  h1 {
    margin: 0 8px 0 0;
    font-size: 17px;
  }

  .rename {
    width: 200px;
    height: 30px;
  }

  .check-format {
    margin-right: 4px;
    font-size: 12px;
  }

  .mode {
    gap: 0;
  }

  .mode .btn:first-child {
    border-radius: var(--radius-sm) 0 0 var(--radius-sm);
  }

  .mode .btn:last-child {
    margin-left: -1px;
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  }

  .mode .btn.on {
    position: relative;
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }

  .edit-bar {
    padding: 8px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }

  .hint {
    margin-left: 6px;
    font-size: 12px;
  }

  .body {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr 400px;
    min-height: 0;
  }

  .canvas-slot {
    min-width: 0;
    min-height: 0;
  }

  .side {
    min-height: 0;
    padding: 14px;
    overflow-y: auto;
    border-left: 1px solid var(--border);
    background: var(--surface);
  }

  .pick {
    margin: 24px 8px;
    font-size: 13px;
    text-align: center;
  }

  .intro {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    margin: 80px auto;
    max-width: 520px;
    text-align: center;
  }
</style>
