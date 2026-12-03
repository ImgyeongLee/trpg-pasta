<script lang="ts">
  // 고른 점의 패널. 진행: 서술·판정 카드를 눌러 복사, 이어진 점을 눌러 옮겨 가기.
  // 편집: 이름·종류·이어진 점(끊기·선 잇기)·지우기, 서술과 판정 내용.
  import { Link2, MapPin, Plus, Search, StickyNote, X } from "$lib/icons";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import CheckCard from "./CheckCard.svelte";
  import ContentCard from "./ContentCard.svelte";
  import { addCheck, disconnect, mapView, neighbors, removeNode, usedKey } from "./maps.svelte";
  import type { InvMap, MapNode } from "./types";

  let {
    map,
    node,
    editable = false,
    onconnect,
  }: {
    map: InvMap;
    node: MapNode;
    editable?: boolean;
    /** 「선 잇기」 시작 (편집에서만) */
    onconnect?: (node: MapNode) => void;
  } = $props();

  const linked = $derived(neighbors(map, node));
  const empty = $derived(!node.description.text.trim() && node.description.block === undefined && node.checks.length === 0 && !node.note?.trim());
</script>

<div class="panel">
  {#if editable}
    <div class="row">
      <input class="input name" bind:value={node.name} placeholder="이름" aria-label="점 이름" spellcheck="false" />
      <ConfirmButton onconfirm={() => removeNode(map, node)} title="점 지우기 (두 번 눌러야 지워집니다, 이어진 선도 지워짐)" confirmLabel="한 번 더 눌러 삭제" />
    </div>
    <div class="row kinds" role="radiogroup" aria-label="점 종류">
      <button type="button" class="btn sm" class:on={node.kind === "place"} role="radio" aria-checked={node.kind === "place"} onclick={() => (node.kind = "place")}>
        <MapPin size={13} /> 장소
      </button>
      <button type="button" class="btn sm" class:on={node.kind === "object"} role="radio" aria-checked={node.kind === "object"} onclick={() => (node.kind = "object")}>
        <Search size={13} /> 조사 대상
      </button>
    </div>
  {:else}
    <h3>
      {#if node.kind === "place"}<MapPin size={15} />{:else}<Search size={14} />{/if}
      {node.name || "(이름 없음)"}
    </h3>
  {/if}

  {#if linked.length || editable}
    <div class="links">
      <span class="muted">이어진 곳</span>
      {#each linked as other (other.id)}
        <span class="chip">
          <button type="button" class="go" onclick={() => (mapView.nodeId = other.id)} title="{other.name}(으)로 가기">{other.name || "(이름 없음)"}</button>
          {#if editable}
            <button type="button" class="unlink" onclick={() => disconnect(map, node.id, other.id)} title="선 끊기" aria-label="{other.name}와의 선 끊기"><X size={11} /></button>
          {/if}
        </span>
      {/each}
      {#if editable}
        <button type="button" class="btn sm" onclick={() => onconnect?.(node)} title="누른 뒤 맵에서 이을 점을 누르세요"><Link2 size={13} /> 선 잇기</button>
      {/if}
    </div>
  {/if}

  {#if editable}
    <label class="note-edit">
      <span><StickyNote size={12} /> GM 메모 · 복사되지 않음</span>
      <textarea class="input" rows="2" value={node.note ?? ""} oninput={(e) => (node.note = e.currentTarget.value || undefined)} placeholder="진행할 때 참고할 메모 (예: 열쇠는 2장에서 씀)"></textarea>
    </label>
  {:else if node.note?.trim()}
    <div class="note" title="GM 메모 — 복사되지 않습니다"><StickyNote size={13} /><span>{node.note}</span></div>
  {/if}

  <ContentCard content={node.description} label="서술" usedKey={usedKey(node.id, "desc")} {editable} placeholder="조사하면 붙여 넣을 서술" />

  {#each node.checks as check (check.id)}
    <CheckCard {check} {node} {editable} />
  {/each}

  {#if editable}
    <button type="button" class="btn sm add" onclick={() => addCheck(node)}><Plus size={14} /> 판정 추가</button>
  {:else if empty}
    <p class="muted empty">아직 내용이 없습니다. 「조사 맵」 페이지의 편집에서 서술·판정을 넣으세요.</p>
  {/if}
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .name {
    flex: 1;
    height: 34px;
    font-size: 15px;
    font-weight: 600;
  }

  .kinds .btn.on {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }

  h3 {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 16px;
  }

  h3 :global(svg) {
    color: var(--accent);
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    font-size: 12px;
  }

  .links > .muted {
    margin-right: 2px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
  }

  .go {
    padding: 2px 9px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    font-size: 12px;
  }

  .go:hover {
    color: var(--accent);
  }

  .unlink {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    margin-right: 2px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--text-muted);
  }

  .unlink:hover {
    background: var(--danger-soft);
    color: var(--danger);
  }

  /* GM 메모: 참고용. 복사되지 않고 드래그 선택도 막는다 (복사 페이지 카드의 메모와 같은 모양) */
  .note {
    display: flex;
    gap: 6px;
    align-items: baseline;
    padding: 6px 10px;
    border-left: 3px solid var(--note);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    background: var(--note-soft);
    color: var(--note);
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
    user-select: none;
    -webkit-user-select: none;
    cursor: default;
  }

  .note span {
    color: var(--text);
    opacity: 0.85;
  }

  .note-edit {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .note-edit > span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--note);
    font-size: 11px;
    font-weight: 600;
  }

  .note-edit textarea {
    width: 100%;
    min-height: 48px;
    resize: vertical;
    border-left: 3px solid var(--note);
    background: var(--note-soft);
    font-size: 13px;
    line-height: 1.5;
  }

  .add {
    align-self: flex-start;
  }

  .empty {
    margin: 0;
    font-size: 13px;
  }
</style>
