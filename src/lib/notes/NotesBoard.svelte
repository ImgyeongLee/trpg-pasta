<script lang="ts">
  // 메모 목록(카드형/목록형)과 열어 둔 메모. 「메모」 페이지와 복사 페이지(시나리오 패널 「메모」)가 함께 쓴다.
  // 메모를 누르면 읽기 화면, 「편집하기」를 눌러야 편집기. 열어 둔 메모·편집 상태는 noteView에 있어 다른 화면에 다녀와도 그대로다.
  import type { Snippet } from "svelte";
  import { ArrowLeft, Check, LayoutGrid, List, NotebookPen, Pencil, Plus } from "$lib/icons";
  import { layout } from "$lib/layout.svelte";
  import { timeAgo } from "$lib/scenario/session.svelte";
  import { scenario } from "$lib/scenario/state.svelte";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import { addNote, NOTE_COLORS, noteColor, noteView, open, openNote, plainText, removeNote, touch } from "./notes.svelte";
  import RichEditor from "./RichEditor.svelte";

  let { lead, compact = false }: { lead?: Snippet; compact?: boolean } = $props();

  const note = $derived(openNote());
  const sorted = $derived([...scenario.notes].sort((a, b) => b.updatedAt - a.updatedAt));

  // 「n분 전」을 가끔 새로 그린다.
  let now = $state(Date.now());
  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(t);
  });
</script>

<section class="board" class:compact aria-label="GM 메모">
  <header>
    <div class="left">
      {@render lead?.()}
      {#if note}
        <button type="button" class="btn sm" onclick={() => (noteView.openId = null)} title="메모 목록으로"><ArrowLeft size={14} /> 목록</button>
      {/if}
    </div>
    {#if scenario.sourceName}
      <div class="right">
        {#if note}
          <span class="colors" role="radiogroup" aria-label="메모 색">
            {#each NOTE_COLORS as c (c.id)}
              <button
                type="button"
                class="color"
                class:on={(note.color ?? "yellow") === c.id}
                style:--c={c.hex}
                role="radio"
                aria-checked={(note.color ?? "yellow") === c.id}
                aria-label={c.label}
                title="메모 색: {c.label}"
                onclick={() => {
                  note.color = c.id;
                  touch(note);
                }}
              ></button>
            {/each}
          </span>
          <span class="muted when">{timeAgo(note.updatedAt, now)} 고침</span>
          {#if noteView.editing}
            <button type="button" class="btn sm primary" onclick={() => (noteView.editing = false)} title="편집을 마치고 읽기 화면으로"><Check size={14} /> 완료</button>
          {:else}
            <button type="button" class="btn sm primary" onclick={() => (noteView.editing = true)}><Pencil size={14} /> 편집하기</button>
          {/if}
          <ConfirmButton onconfirm={() => removeNote(note)} title="메모 지우기 (두 번 눌러야 지워집니다)" confirmLabel="한 번 더 눌러 삭제" />
        {:else}
          <div class="view" role="radiogroup" aria-label="메모 보기">
            <button type="button" class="icon-btn" class:on={layout.notesView === "cards"} role="radio" aria-checked={layout.notesView === "cards"} onclick={() => (layout.notesView = "cards")} title="카드형" aria-label="카드형"><LayoutGrid size={15} /></button>
            <button type="button" class="icon-btn" class:on={layout.notesView === "list"} role="radio" aria-checked={layout.notesView === "list"} onclick={() => (layout.notesView = "list")} title="목록형" aria-label="목록형"><List size={15} /></button>
          </div>
          <button type="button" class="btn sm primary" onclick={addNote}><Plus size={14} /> 새 메모</button>
        {/if}
      </div>
    {/if}
  </header>

  {#if !scenario.sourceName}
    <p class="empty muted"><NotebookPen size={15} /> 「시나리오 준비」에서 시나리오를 불러오거나 세이브를 열면 메모를 쓸 수 있습니다. 메모는 시나리오 세이브에 함께 저장됩니다.</p>
  {:else if note}
    <div class="open" style:--c={noteColor(note.color)}>
      {#if noteView.editing}
        <input class="input title" bind:value={note.title} oninput={() => touch(note)} placeholder="제목 없음" aria-label="메모 제목" spellcheck="false" />
        <div class="editor">
          {#key note.id}
            <RichEditor {note} placeholder="진상, 세션 기록, 다음에 할 일… (복사되지 않는 GM 전용 메모)" />
          {/key}
        </div>
      {:else}
        <article class="reader">
          <h2>{note.title.trim() || "제목 없음"}</h2>
          {#if note.html.trim()}
            <div class="read-body rich-content">{@html note.html}</div>
          {:else}
            <p class="muted">비어 있는 메모예요. 「편집하기」를 눌러 쓰세요.</p>
          {/if}
        </article>
      {/if}
    </div>
  {:else if !sorted.length}
    <div class="empty">
      <p class="muted">진상 정리, 세션 중 기록처럼 플레이어에게 복사하지 않을 GM 메모를 여러 개 둘 수 있어요.</p>
      <button type="button" class="btn primary" onclick={addNote}><Plus size={15} /> 첫 메모 만들기</button>
    </div>
  {:else if layout.notesView === "cards"}
    <div class="cards">
      {#each sorted as n (n.id)}
        <button type="button" class="card" style:--c={noteColor(n.color)} onclick={() => open(n.id)}>
          <span class="card-title">{n.title.trim() || "제목 없음"}</span>
          {#if n.html.trim()}
            <span class="card-body rich-content">{@html n.html}</span>
          {:else}
            <span class="card-body muted">(빈 메모)</span>
          {/if}
          <span class="muted when">{timeAgo(n.updatedAt, now)}</span>
        </button>
      {/each}
    </div>
  {:else}
    <ul class="rows">
      {#each sorted as n (n.id)}
        <li>
          <button type="button" class="row" style:--c={noteColor(n.color)} onclick={() => open(n.id)}>
            <span class="card-title"><span class="dot"></span>{n.title.trim() || "제목 없음"}</span>
            <span class="line muted">{plainText(n.html).split("\n")[0] || "(빈 메모)"}</span>
            <span class="muted when">{timeAgo(n.updatedAt, now)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .board {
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

  .left,
  .right,
  .view {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .view {
    gap: 0;
  }

  .view .on {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .when {
    font-size: 11px;
    white-space: nowrap;
  }

  .open {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    padding: 12px 14px 14px;
  }

  .title {
    height: 38px;
    font-size: 16px;
    font-weight: 600;
  }

  .editor {
    flex: 1;
    min-height: 0;
  }

  .colors {
    display: inline-flex;
    gap: 3px;
    margin-right: 4px;
  }

  .color {
    width: 16px;
    height: 16px;
    padding: 0;
    border: 2px solid transparent;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 12%);
  }

  .color.on {
    border-color: var(--surface);
    box-shadow: 0 0 0 2px var(--c);
  }

  /* 스티커 메모: 큰 카드, 고른 색의 굵은 띠 + 옅은 바탕, 본문은 서식째 여러 줄 */
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    align-content: start;
    gap: 14px;
    padding: 16px;
    overflow-y: auto;
  }

  .compact .cards {
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 300px;
    padding: 14px 16px 12px;
    border: 1px solid color-mix(in srgb, var(--c) 30%, var(--border));
    border-left: 5px solid var(--c);
    border-radius: 0 var(--radius) var(--radius) 0;
    background: color-mix(in srgb, var(--c) 9%, var(--surface));
    box-shadow: var(--shadow);
    text-align: left;
    transition: transform 0.12s, box-shadow 0.12s;
  }

  .card:hover {
    border-color: var(--accent);
    border-left-color: var(--c);
    transform: translateY(-1px);
  }

  .card-body {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    font-size: 13.5px;
    line-height: 1.65;
    white-space: pre-wrap;
    word-break: keep-all;
    overflow-wrap: anywhere;
    /* 넘치는 아래쪽만 흐리게 */
    mask-image: linear-gradient(to bottom, #000 80%, transparent);
    -webkit-mask-image: linear-gradient(to bottom, #000 80%, transparent);
  }

  .row:hover {
    border-color: var(--accent);
  }

  .dot {
    display: inline-block;
    flex: none;
    width: 9px;
    height: 9px;
    margin-right: 7px;
    border-radius: 50%;
    background: var(--c);
  }

  .reader {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px 20px 40px;
    border: 1px solid color-mix(in srgb, var(--c) 30%, var(--border));
    border-left: 5px solid var(--c);
    border-radius: 0 var(--radius) var(--radius) 0;
    background: color-mix(in srgb, var(--c) 6%, var(--surface));
  }

  .reader h2 {
    margin: 0 0 12px;
    font-size: 18px;
  }

  .read-body {
    font-size: 14px;
    line-height: 1.75;
    white-space: pre-wrap;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }

  .card-title {
    display: flex;
    align-items: center;
    overflow: hidden;
    font-size: 15px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 10px 14px;
    overflow-y: auto;
    list-style: none;
  }

  .row {
    display: grid;
    grid-template-columns: minmax(80px, 220px) minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 9px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    text-align: left;
  }

  .line {
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    margin: 48px auto;
    max-width: 460px;
    padding: 0 16px;
    font-size: 13px;
    text-align: center;
  }

  p.empty {
    flex-direction: row;
    align-items: flex-start;
  }
</style>
