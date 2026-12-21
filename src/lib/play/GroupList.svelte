<script lang="ts">
  // 매크로 아래의 그룹 모음: 「핸드아웃」 태그와 「모아보기」를 켠 만든 태그의 그룹을 태그별로. 카드를 누르면 그룹 전체(여러 줄)가 한 번에 복사된다.
  import { copyText } from "$lib/clipboard";
  import { BookKey, Check, Copy, Tag, TriangleAlert } from "$lib/icons";
  import GroupFold, { foldPreview } from "$lib/scenario/GroupFold.svelte";
  import { scenario } from "$lib/scenario/state.svelte";
  import TagPicker from "$lib/scenario/TagPicker.svelte";
  import { isCollected, isSecret, tags } from "$lib/scenario/tags.svelte";
  import type { GroupBlock } from "$lib/scenario/types";

  let { compact = false }: { compact?: boolean } = $props();

  /** 핸드아웃 먼저, 그다음 모아보기를 켠 만든 태그 순서 (성공·실패 판정은 시나리오 흐름에서만) */
  const sections = $derived(
    tags.all
      .filter(isCollected)
      .map((tag) => ({ tag, items: scenario.groups.filter((g) => g.tag === tag.id) }))
      .filter((s) => s.items.length),
  );

  let flashId = $state<number | null>(null);
  let failedId = $state<number | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy(block: GroupBlock, e: Event) {
    // 카드 안의 접기 버튼은 복사하지 않는다.
    if ((e.target as HTMLElement).closest("button")) return;
    // 글자를 드래그해서 일부만 고르는 중이면 복사하지 않는다.
    const selection = window.getSelection();
    if (selection?.toString() && (e.currentTarget as HTMLElement).contains(selection.anchorNode)) return;
    try {
      await copyText(scenario.finalText(block));
      block.used = true;
      failedId = null;
      flashId = block.id;
      clearTimeout(timer);
      timer = setTimeout(() => (flashId = null), 1200);
    } catch (err) {
      console.error(err);
      failedId = block.id;
    }
  }
</script>

<!-- 그룹 글: 접혀 있으면 첫 줄 한 줄과 남은 줄 수만 -->
{#snippet body(block: GroupBlock)}
  {@const text = scenario.finalText(block)}
  {#if block.collapsed}
    {@const preview = foldPreview(text)}
    <span class="text preview"><span class="first">{preview.first}</span>{#if preview.more}<span class="more">외 {preview.more}줄</span>{/if}</span>
  {:else}
    <span class="text">{text}</span>
  {/if}
{/snippet}

<div class="tag-groups" class:compact>
  {#if !compact}
    <!-- 채팅 매크로 페이지: 어떤 태그를 여기 모을지 바로 고칠 수 있게 (복사 페이지에서는 숨김) -->
    <div class="manage">
      <span class="muted">그룹 모음 · 핸드아웃과 「채팅 매크로에 모아보기」를 켠 태그</span>
      <TagPicker manage />
    </div>
  {/if}
  {#each sections as { tag, items } (tag.id)}
    <section style:--tag={tag.color}>
      <header>
        <span class="dot"></span>
        <h3>{tag.name}</h3>
        <span class="count">{items.length}</span>
      </header>
      <div class="cards">
        {#each items as block (block.id)}
          {#if isSecret(block)}
            <!-- GM 정보: 모아도 복사되지 않는다 (보기만) -->
            <div class="card secret" title="GM 정보 — 복사되지 않습니다">
              <span class="head">
                <span class="name"><GroupFold {block} /><span class="label">{scenario.groupLabels.get(block.id)}{block.title ? ` · ${block.title}` : ""}</span></span>
                <span class="status"><BookKey size={14} /> 복사 안 됨</span>
              </span>
              {@render body(block)}
            </div>
          {:else}
          <div
            class="card"
            class:used={block.used}
            class:flash={flashId === block.id}
            role="button"
            tabindex="0"
            aria-label={`${scenario.groupLabels.get(block.id)}${block.title ? ` · ${block.title}` : ""} 전체 복사`}
            onclick={(e) => copy(block, e)}
            onkeydown={(e) => {
              if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
              e.preventDefault();
              copy(block, e);
            }}
            title="누르면 전체를 복사"
          >
            <span class="head">
              <span class="name"><GroupFold {block} /><span class="label">{scenario.groupLabels.get(block.id)}{block.title ? ` · ${block.title}` : ""}</span></span>
              <span class="status" aria-hidden="true">
                {#if flashId === block.id}<Check size={14} /> 복사됨{:else if failedId === block.id}<TriangleAlert size={14} />{:else}<Copy size={14} />{/if}
              </span>
            </span>
            {@render body(block)}
          </div>
          {/if}
        {/each}
      </div>
    </section>
  {:else}
    <p class="empty muted">
      <Tag size={13} /> 시나리오 편집기에서 줄을 골라 「그룹으로 묶기」를 누르고 「핸드아웃」 태그(또는 「채팅 매크로에 모아보기」를 켠 태그)를 붙이면 여기에 모입니다.
    </p>
  {/each}
</div>

<style>
  .tag-groups {
    display: flex;
    flex-direction: column;
    gap: 20px;
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }

  .manage {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
  }

  .compact {
    gap: 14px;
    margin-top: 16px;
  }

  header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
  }

  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--tag);
  }

  h3 {
    margin: 0;
    color: var(--text-muted);
    font-size: 13px;
  }

  .count {
    color: var(--text-faint);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 12px;
    align-items: start;
  }

  .compact .cards {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 8px;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 10px 12px;
    border: 1px solid color-mix(in srgb, var(--tag) 40%, var(--border));
    border-left: 3px solid var(--tag);
    border-radius: 0 var(--radius) var(--radius) 0;
    background: color-mix(in srgb, var(--tag) 16%, var(--surface));
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.12s, box-shadow 0.12s;
  }

  .card:hover {
    border-color: var(--accent);
    border-left-color: var(--tag);
  }

  /* GM 정보 카드: 눌러도 복사되지 않으니 마우스를 올려도 그대로 */
  .card.secret {
    cursor: default;
  }

  .card.secret:hover {
    border-color: color-mix(in srgb, var(--tag) 40%, var(--border));
    border-left-color: var(--tag);
  }

  .card.secret .status,
  .card.secret:hover .status {
    color: var(--tag);
    font-size: 11px;
  }

  .card.flash {
    border-color: var(--ok);
    box-shadow: 0 0 0 3px var(--ok-soft);
  }

  .card.used .text {
    opacity: 0.5;
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    margin-left: -4px;
    color: color-mix(in srgb, var(--tag) 60%, var(--text));
    font-size: 12px;
    font-weight: 700;
  }

  .label {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .card:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }

  /* 접힌 카드: 첫 줄만 한 줄로 */
  .text.preview {
    display: flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }

  .preview .first {
    overflow: hidden;
    min-width: 0;
    text-overflow: ellipsis;
  }

  .preview .more {
    flex: none;
    color: var(--text-faint);
    font-size: 12px;
  }

  .status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 3px;
    color: var(--text-faint);
    font-size: 12px;
  }

  .card:hover .status {
    color: var(--accent);
  }

  .card.flash .status {
    color: var(--ok);
  }

  /* 긴 그룹은 몇 줄만 보이고, 복사는 전체가 된다. */
  .text {
    display: -webkit-box;
    overflow: hidden;
    font-size: 14px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: keep-all;
    overflow-wrap: anywhere;
    -webkit-line-clamp: 6;
    line-clamp: 6;
    -webkit-box-orient: vertical;
  }

  .empty {
    display: flex;
    gap: 6px;
    align-items: baseline;
    margin: 0;
    font-size: 13px;
  }
</style>
