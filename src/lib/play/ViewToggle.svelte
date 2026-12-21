<script lang="ts">
  // 복사 페이지 시나리오 패널: 문장 카드 / 조사 맵 / 메모 전환 (설정 저장)
  import { NotebookPen, TextAlignStart, Waypoints } from "$lib/icons";
  import { layout } from "$lib/layout.svelte";
</script>

<div class="toggle" role="radiogroup" aria-label="시나리오 패널 보기">
  <button type="button" role="radio" aria-checked={layout.copyView === "lines"} class:on={layout.copyView === "lines"} onclick={() => (layout.copyView = "lines")} title="시나리오 문장 카드">
    <TextAlignStart size={13} /> 문장
  </button>
  <button type="button" role="radio" aria-checked={layout.copyView === "map"} class:on={layout.copyView === "map"} onclick={() => (layout.copyView = "map")} title="조사 맵에서 눌러 복사">
    <Waypoints size={13} /> 조사 맵
  </button>
  <button type="button" role="radio" aria-checked={layout.copyView === "notes"} class:on={layout.copyView === "notes"} onclick={() => (layout.copyView = "notes")} title="GM 메모 (복사되지 않음)">
    <NotebookPen size={13} /> 메모
  </button>
</div>

<style>
  .toggle {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 24px;
    padding: 0 8px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--text-muted);
    font-size: 12px;
  }

  button.on {
    background: var(--surface);
    box-shadow: var(--shadow);
    color: var(--accent);
    font-weight: 600;
  }
</style>
