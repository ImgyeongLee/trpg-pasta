<script lang="ts">
  // 책갈피 드롭다운 (→ 016 FR-020): 지금 집합의 책갈피를 줄 순서대로 보여주고, 고르면 그 줄로 간다.
  // `editable`이면 이름 바꾸기·빼기도 한다 (편집기). 복사 페이지에서는 고르기만.
  import { tick } from "svelte";
  import { Bookmark, ChevronDown, Pencil } from "$lib/icons";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import { bookmarkExcerpt } from "./bookmarks";
  import { scenario } from "./state.svelte";
  import type { Block } from "./types";

  let { onpick, editable = false }: { onpick: (id: number) => void; editable?: boolean } = $props();

  let open = $state(false);
  let trigger = $state<HTMLButtonElement>();
  let menu = $state<HTMLDivElement>();
  let position = $state({ top: 0, left: 0, maxHeight: 360 });
  let renamingId = $state<number | null>(null);
  let draft = $state("");

  const WIDTH = 300;
  const items = $derived(scenario.bookmarks);

  function place() {
    if (!trigger) return;
    const r = trigger.getBoundingClientRect();
    position = {
      top: r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8)),
      maxHeight: Math.max(120, Math.min(360, window.innerHeight - r.bottom - 14)),
    };
  }

  async function show() {
    place();
    renamingId = null;
    open = true;
    await tick();
    (menu?.querySelector<HTMLElement>(".go") ?? menu)?.focus();
  }

  function close(focusTrigger = true) {
    open = false;
    if (focusTrigger) trigger?.focus();
  }

  function pick(id: number) {
    close(false);
    onpick(id);
  }

  async function startRename(block: Block) {
    draft = block.bookmark?.name ?? "";
    renamingId = block.id;
    await tick();
    const input = menu?.querySelector<HTMLInputElement>(".name-input");
    input?.focus();
    input?.select();
  }

  function commitRename(block: Block) {
    if (renamingId !== block.id) return;
    renamingId = null;
    scenario.renameBookmark(block, draft);
  }

  function onMenuKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const all = [...(menu?.querySelectorAll<HTMLElement>(".go") ?? [])];
      if (!all.length) return;
      const i = all.indexOf(document.activeElement as HTMLElement);
      all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }

  $effect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (!menu?.contains(target) && !trigger?.contains(target)) close(false);
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", place);
    };
  });
</script>

<button
  bind:this={trigger}
  type="button"
  class="trigger"
  class:open
  aria-haspopup="dialog"
  aria-expanded={open}
  aria-label="책갈피 {items.length}개"
  title="이 집합의 책갈피 (Tab을 누른 채 ←/→로 건너뛰기)"
  onclick={() => (open ? close() : show())}
>
  <Bookmark size={13} /> <span class="n">{items.length}</span> <ChevronDown size={13} />
</button>

{#if open}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={menu}
    class="menu"
    role="dialog"
    aria-label="책갈피 목록"
    tabindex="-1"
    style:top="{position.top}px"
    style:left="{position.left}px"
    style:width="{WIDTH}px"
    style:max-height="{position.maxHeight}px"
    onkeydown={onMenuKeydown}
  >
    {#each items as { block, index } (block.id)}
      <div class="item">
        {#if renamingId === block.id}
          <input
            class="input name-input"
            bind:value={draft}
            placeholder="책갈피 이름"
            aria-label="책갈피 이름"
            spellcheck="false"
            onkeydown={(e) => {
              if (e.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter") {
                e.preventDefault();
                commitRename(block);
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                renamingId = null;
              }
            }}
            onblur={() => commitRename(block)}
          />
        {:else}
          <button class="go" onclick={() => pick(block.id)} title="이 줄로 이동">
            <span class="label" class:unnamed={!block.bookmark?.name}>{block.bookmark?.name ?? bookmarkExcerpt(block)}</span>
            <span class="line">{index + 1}줄</span>
          </button>
          {#if editable}
            <button class="icon-btn small" onclick={() => startRename(block)} title="이름 {block.bookmark?.name ? '바꾸기' : '달기'}" aria-label="책갈피 이름 {block.bookmark?.name ? '바꾸기' : '달기'}">
              <Pencil size={13} />
            </button>
            <ConfirmButton title="책갈피 빼기 (줄은 그대로)" confirmLabel="한 번 더 눌러 빼기" onconfirm={() => scenario.toggleBookmark(block.id)} />
          {/if}
        {/if}
      </div>
    {:else}
      <p>{editable ? "줄 번호 왼쪽을 누르면 책갈피를 꽂을 수 있어요." : "이 집합에는 책갈피가 없어요. 편집 페이지에서 꽂을 수 있어요."}</p>
    {/each}
  </div>
{/if}

<style>
  .trigger {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    height: 26px;
    padding: 0 6px 0 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    color: var(--text);
    font-size: 12px;
  }

  .trigger:hover {
    border-color: var(--border-strong);
    background: var(--surface-2);
  }

  .trigger.open,
  .trigger:focus-visible {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .trigger > :global(svg:first-child) {
    color: var(--accent);
  }

  .n,
  .line {
    font-variant-numeric: tabular-nums;
  }

  .menu {
    position: fixed;
    z-index: 100;
    box-sizing: border-box;
    padding: 4px;
    overflow: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 10px 30px rgb(0 0 0 / 18%);
    outline: none;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 2px;
    border-radius: var(--radius-sm);
  }

  .item:hover,
  .item:focus-within {
    background: var(--surface-2);
  }

  .go {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    padding: 7px 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text);
    font-size: 13px;
    text-align: left;
  }

  .go:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label.unnamed {
    color: var(--text-muted);
    font-weight: 400;
  }

  .line {
    flex: none;
    color: var(--text-muted);
    font-size: 11px;
  }

  .small {
    width: 26px;
    height: 26px;
  }

  .name-input {
    flex: 1;
    height: 30px;
    margin: 2px;
    font-size: 13px;
  }

  p {
    margin: 8px 10px;
    color: var(--text-muted);
    font-size: 12px;
  }
</style>
