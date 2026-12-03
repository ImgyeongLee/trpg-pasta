<script lang="ts">
  // 조사 맵 내용 카드 하나 (서술·성공 묘사·실패 묘사).
  // 진행: 카드를 누르면 글이 복사된다 (이름 치환 포함). 편집: 직접 쓰거나 시나리오의 줄·그룹을 연결한다.
  import { copyText } from "$lib/clipboard";
  import { Check, Copy, Link, TriangleAlert, Unlink } from "$lib/icons";
  import { scenario } from "$lib/scenario/state.svelte";
  import BlockPicker from "./BlockPicker.svelte";
  import { contentText, findBlock, isBroken, linkBlock, markUsed, unlinkBlock } from "./maps.svelte";
  import type { MapContent } from "./types";

  let {
    content,
    label,
    usedKey,
    editable = false,
    tone,
    placeholder = "",
  }: {
    content: MapContent;
    label: string;
    /** 조사 표시 키 */
    usedKey: string;
    editable?: boolean;
    tone?: "ok" | "ng";
    placeholder?: string;
  } = $props();

  const text = $derived(contentText(content));
  const linked = $derived(content.block !== undefined && !isBroken(content));
  const broken = $derived(isBroken(content));
  const used = $derived(scenario.mapUsed.has(usedKey));
  const where = $derived.by(() => {
    const block = findBlock(content.block);
    if (!block) return "";
    const si = scenario.sections.findIndex((s) => s.blocks.includes(block));
    const bi = scenario.sections[si]?.blocks.indexOf(block) ?? -1;
    const group = block.type === "group" ? ` · ${scenario.groupLabels.get(block.id)}` : "";
    return `${si + 1}번 집합 · ${bi + 1}번째 줄${group}`;
  });

  let picking = $state(false);
  let flash = $state(false);
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    if (!text.trim()) return;
    try {
      await copyText(text);
      failed = false;
      markUsed(usedKey);
      flash = true;
      clearTimeout(timer);
      timer = setTimeout(() => (flash = false), 1200);
    } catch (e) {
      console.error(e);
      failed = true;
    }
  }

  function onclick(e: MouseEvent) {
    if (editable) return;
    // 글자를 드래그해서 일부만 고르는 중이면 복사하지 않는다.
    if (window.getSelection()?.toString()) return;
    e.preventDefault();
    copy();
  }
</script>

{#if editable}
  <div class="card edit" class:ok={tone === "ok"} class:ng={tone === "ng"}>
    <div class="head">
      <span class="label">{label}</span>
      <span class="actions">
        {#if linked}
          <button type="button" class="btn sm" onclick={() => unlinkBlock(content)} title="연결을 끊고 지금 글을 맵에 직접 쓴 글로 남깁니다"><Unlink size={13} /> 연결 끊기</button>
        {/if}
        <button type="button" class="btn sm" onclick={() => (picking = true)} title="시나리오의 줄이나 그룹을 골라 연결합니다 (편집기에서 고치면 여기도 바뀜)">
          <Link size={13} /> {linked ? "다른 줄 고르기" : "시나리오에서 고르기"}
        </button>
      </span>
    </div>
    {#if linked}
      <p class="linked muted"><Link size={11} /> {where}</p>
      <p class="text">{text}</p>
    {:else}
      {#if broken}<p class="broken"><TriangleAlert size={12} /> 연결 끊김 — 연결한 줄이 지워져 그때의 글을 보여줍니다</p>{/if}
      <textarea class="input" rows="3" bind:value={content.text} {placeholder} aria-label={label}></textarea>
    {/if}
  </div>
  {#if picking}
    <BlockPicker
      onpick={(block) => {
        linkBlock(content, block);
        picking = false;
      }}
      onclose={() => (picking = false)}
    />
  {/if}
{:else if text.trim() || broken}
  <div
    class="card play"
    class:ok={tone === "ok"}
    class:ng={tone === "ng"}
    class:used
    class:flash
    role="button"
    tabindex="0"
    title="누르면 복사"
    {onclick}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        copy();
      }
    }}
  >
    <div class="head">
      <span class="label">{label}</span>
      <span class="status" aria-hidden="true">
        {#if flash}<Check size={14} /> 복사됨{:else if failed}<TriangleAlert size={14} />{:else}<Copy size={14} />{/if}
      </span>
    </div>
    {#if broken}<p class="broken"><TriangleAlert size={12} /> 연결 끊김</p>{/if}
    <p class="text">{text}</p>
  </div>
{/if}

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-left: 3px solid var(--border-strong);
    border-radius: 0 var(--radius) var(--radius) 0;
    background: var(--surface);
  }

  .card.ok {
    border-left-color: var(--ok);
  }

  .card.ng {
    border-left-color: var(--danger);
  }

  .play {
    cursor: pointer;
    transition: border-color 0.12s, box-shadow 0.12s;
  }

  .play:hover {
    border-color: var(--accent);
  }

  .play.used .text {
    opacity: 0.5;
  }

  .play.used:hover {
    border-color: color-mix(in srgb, var(--accent) 25%, var(--border));
  }

  .play.flash {
    border-color: var(--ok);
    box-shadow: 0 0 0 3px var(--ok-soft);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .label {
    color: var(--text-muted);
    font-size: 11px;
    font-weight: 600;
  }

  .ok .label {
    color: var(--ok);
  }

  .ng .label {
    color: var(--danger);
  }

  .actions {
    display: flex;
    gap: 4px;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--text-faint);
    font-size: 11px;
  }

  .play:hover .status {
    color: var(--accent);
  }

  .play.flash .status {
    color: var(--ok);
  }

  .text {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }

  .linked {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin: 0;
    font-size: 11px;
  }

  .broken {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin: 0;
    color: var(--warn);
    font-size: 11px;
  }

  textarea {
    width: 100%;
    min-height: 64px;
    resize: vertical;
    font-size: 13px;
    line-height: 1.5;
  }
</style>
