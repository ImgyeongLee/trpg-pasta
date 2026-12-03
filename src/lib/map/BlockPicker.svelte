<script lang="ts">
  // 시나리오의 줄·그룹을 골라 조사 맵 내용에 연결하는 창. 모든 집합에서 글로 찾고, 찾는 말이 없으면 지금 집합을 보여준다.
  import { tick } from "svelte";
  import { Group, Search, X } from "$lib/icons";
  import { scenario } from "$lib/scenario/state.svelte";
  import type { Block, GroupBlock, SentenceBlock } from "$lib/scenario/types";

  let { onpick, onclose }: { onpick: (block: Block) => void; onclose: () => void } = $props();

  let query = $state("");
  let input = $state<HTMLInputElement>();
  const LIMIT = 200;

  const results = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const out: { block: SentenceBlock | GroupBlock; section: string; line: number }[] = [];
    scenario.sections.forEach((s, si) => {
      if (!q && si !== scenario.activeIndex) return;
      s.blocks.forEach((b, bi) => {
        if (b.type === "image" || out.length >= LIMIT) return;
        if (q && !b.text.toLowerCase().includes(q)) return;
        out.push({ block: b, section: `${si + 1}. ${s.label}`, line: bi + 1 });
      });
    });
    return out;
  });

  $effect(() => {
    tick().then(() => input?.focus());
  });

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    // 복사 페이지의 Esc(편집으로 돌아가기)까지 가지 않게 여기서 멈춘다.
    e.preventDefault();
    e.stopPropagation();
    onclose();
  }
</script>

<div class="backdrop" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && onclose()}>
  <div class="picker" role="dialog" aria-label="시나리오에서 고르기" tabindex="-1" onkeydown={onKeydown}>
    <header>
      <Search size={15} />
      <input bind:this={input} class="input" bind:value={query} placeholder="찾을 글 (비우면 지금 집합)" aria-label="찾을 글" spellcheck="false" />
      <button type="button" class="icon-btn" onclick={onclose} title="닫기 (Esc)" aria-label="닫기"><X size={16} /></button>
    </header>
    <div class="list">
      {#each results as { block, section, line } (block.id)}
        <button type="button" class="item" onclick={() => onpick(block)}>
          <span class="where muted">
            {section} · {line}번째 줄
            {#if block.type === "group"}<span class="group"><Group size={11} /> {scenario.groupLabels.get(block.id)}</span>{/if}
          </span>
          <span class="text">{scenario.finalText(block)}</span>
        </button>
      {:else}
        <p class="empty muted">{query.trim() ? "찾는 글이 없습니다." : "이 집합에 줄이 없습니다."}</p>
      {/each}
      {#if results.length >= LIMIT}<p class="empty muted">앞의 {LIMIT}개만 보입니다. 찾을 글을 더 적어 주세요.</p>{/if}
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    background: rgb(0 0 0 / 30%);
  }

  .picker {
    display: flex;
    flex-direction: column;
    width: min(640px, 92vw);
    max-height: 80vh;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    color: var(--text-muted);
  }

  header .input {
    flex: 1;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px;
    overflow-y: auto;
  }

  .item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    text-align: left;
  }

  .item:hover,
  .item:focus-visible {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .where {
    display: flex;
    gap: 8px;
    font-size: 11px;
  }

  .group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-weight: 600;
  }

  .text {
    display: -webkit-box;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
  }

  .empty {
    margin: 12px;
    font-size: 13px;
    text-align: center;
  }
</style>
