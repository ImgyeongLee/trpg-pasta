<script lang="ts">
  // 복사 페이지의 조사 맵: 맵 고르기 + 맵(보기·끌기·확대) + 고른 점의 카드(눌러서 복사). 고치기는 「조사 맵」 페이지에서.
  import { RotateCcw, Waypoints } from "$lib/icons";
  import ViewToggle from "$lib/play/ViewToggle.svelte";
  import { scenario } from "$lib/scenario/state.svelte";
  import Select from "$lib/ui/Select.svelte";
  import MapCanvas from "./MapCanvas.svelte";
  import { clearUsed, currentMap, mapView } from "./maps.svelte";
  import NodePanel from "./NodePanel.svelte";

  const map = $derived(currentMap());
  const node = $derived(map?.nodes.find((n) => n.id === mapView.nodeId));
  const mapOptions = $derived(scenario.maps.map((m) => ({ value: m.id, label: m.name, hint: `점 ${m.nodes.length}` })));
</script>

<section class="play" aria-label="조사 맵">
  <header>
    <div class="nav">
      <ViewToggle />
      {#if map}
        <Select label="맵" size="sm" options={mapOptions} value={map.id} onchange={(id) => ((mapView.mapId = id), (mapView.nodeId = null))} />
      {/if}
    </div>
    {#if map}
      <button class="btn sm" onclick={clearUsed} title="복사해서 흐려진 카드·점을 다시 선명하게"><RotateCcw size={14} /> 조사 표시 지우기</button>
    {/if}
  </header>
  {#if !map}
    <p class="empty muted"><Waypoints size={14} /> 조사 맵이 없습니다. 왼쪽 메뉴 「조사 맵」에서 만들 수 있어요.</p>
  {:else}
    <div class="body">
      <div class="canvas-slot"><MapCanvas {map} /></div>
      <div class="cards">
        {#if node}
          <NodePanel {map} {node} />
        {:else}
          <p class="muted pick">맵에서 점을 누르면 서술·판정 카드가 나옵니다. 카드를 누르면 복사돼요.</p>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .play {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
  }

  .nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  /* 넓으면 맵 옆에 카드, 좁으면 맵 아래에 카드 */
  .body {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr minmax(300px, 380px);
    min-height: 0;
    container-type: inline-size;
  }

  .canvas-slot {
    min-width: 0;
    min-height: 0;
  }

  .cards {
    min-height: 0;
    padding: 12px;
    overflow-y: auto;
    border-left: 1px solid var(--border);
  }

  @container (max-width: 640px) {
    .body {
      grid-template-columns: 1fr;
      grid-template-rows: minmax(220px, 45%) 1fr;
    }

    .cards {
      border-top: 1px solid var(--border);
      border-left: 0;
    }
  }

  .pick,
  .empty {
    margin: 24px 12px;
    font-size: 13px;
    text-align: center;
  }

  .empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
</style>
