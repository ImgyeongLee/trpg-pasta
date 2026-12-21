<script module lang="ts">
  /** 접힌 그룹 카드에 보일 첫 줄과 남은 줄 수 (빈 줄은 세지 않는다) */
  export function foldPreview(text: string) {
    const lines = text.split("\n").filter((l) => l.trim());
    return { first: lines[0] ?? "", more: Math.max(0, lines.length - 1) };
  }
</script>

<script lang="ts">
  // 그룹 카드 머리의 접기/펼치기 버튼. 편집기·복사 페이지·매크로 모음이 같은 상태(block.collapsed)를 쓴다.
  import { ChevronDown, ChevronRight } from "$lib/icons";
  import { scenario } from "./state.svelte";
  import type { GroupBlock } from "./types";

  let { block, onchange }: { block: GroupBlock; onchange?: () => void } = $props();
</script>

<button
  class="fold"
  type="button"
  aria-expanded={!block.collapsed}
  aria-label={block.collapsed ? "그룹 펼치기" : "그룹 접기"}
  title={block.collapsed ? "펼치기" : "접기 (머리와 첫 줄만)"}
  onmousedown={(e) => e.preventDefault()}
  onclick={(e) => {
    e.stopPropagation();
    scenario.setGroupCollapsed(block, !block.collapsed);
    onchange?.();
  }}
>
  {#if block.collapsed}<ChevronRight size={14} />{:else}<ChevronDown size={14} />{/if}
</button>

<style>
  .fold {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 20px;
    height: 20px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .fold:hover {
    border-color: var(--border-strong);
    background: var(--surface);
    color: var(--accent);
  }

  .fold:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
</style>
