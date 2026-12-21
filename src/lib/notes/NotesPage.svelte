<script lang="ts">
  // 「메모」 페이지: GM 전용 메모 (→ specs/013-gm-notes). 다른 페이지에 다녀와도 그대로이도록 +page에서 숨기기만 한다.
  import { NotebookPen } from "$lib/icons";
  import NotesBoard from "./NotesBoard.svelte";
</script>

<div class="notes-page">
  <NotesBoard>
    {#snippet lead()}
      <span class="title"><NotebookPen size={20} /> <span>메모</span></span>
    {/snippet}
  </NotesBoard>
</div>

<style>
  .notes-page {
    height: 100vh;
  }

  .title {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-right: 6px;
    font-size: 17px;
    font-weight: 700;
  }

  .title :global(svg) {
    color: var(--accent);
  }
</style>
