<script lang="ts">
  // 서식 있는 메모 편집기: contenteditable + execCommand (새 라이브러리 없이, WKWebView 지원).
  // 글자색은 <font color="팔레트 hex">, 형광펜은 background-color로 저장하고, 아래 CSS가 테마에 맞는 색을 입힌다 (다크에서도 읽힘).
  // 다른 화면에서 같은 메모를 고치면, 여기가 포커스를 갖고 있지 않을 때만 다시 그린다.
  import { onMount } from "svelte";
  import { Bold, Highlighter, Italic, Palette, RemoveFormatting, Strikethrough, Underline } from "$lib/icons";
  import { HIGHLIGHTS, noteView, TEXT_COLORS, touch } from "./notes.svelte";
  import type { GmNote } from "./types";

  let { note, placeholder = "메모를 쓰세요" }: { note: GmNote; placeholder?: string } = $props();

  /** 「기본 색」: 팔레트에 없는 표시용 색. CSS에서 inherit로 보이고, 저장할 때 정리되어 사라진다. */
  const DEFAULT_INK = "#000001";

  let el = $state<HTMLDivElement>();
  let scroller = $state<HTMLDivElement>();
  let menu = $state<"ink" | "hl" | null>(null);
  let empty = $state(true);

  onMount(() => {
    if (!el) return;
    el.innerHTML = note.html;
    empty = !el.textContent?.trim();
    if (scroller) scroller.scrollTop = noteView.scroll[note.id] ?? 0;
  });

  // 다른 화면(복사 페이지 ↔ 메모 페이지)에서 고친 내용 반영
  $effect(() => {
    const html = note.html;
    if (el && document.activeElement !== el && el.innerHTML !== html) {
      el.innerHTML = html;
      empty = !el.textContent?.trim();
    }
  });

  function sync() {
    if (!el) return;
    note.html = el.innerHTML;
    empty = !el.textContent?.trim();
    touch(note);
  }

  function run(command: string, value?: string) {
    el?.focus();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    menu = null;
    sync();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    const command = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : null;
    if (!command) return;
    e.preventDefault();
    run(command);
  }

  /** 다른 곳의 글을 붙여 넣으면 서식은 버리고 글만 */
  function onPaste(e: ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData?.getData("text/plain") ?? "";
    document.execCommand("insertText", false, text);
    sync();
  }

  // 메뉴 바깥을 누르면 닫는다.
  $effect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest(".menu-wrap")) menu = null;
    };
    window.addEventListener("pointerdown", close, true);
    return () => window.removeEventListener("pointerdown", close, true);
  });

  /** 도구 막대 버튼은 눌러도 편집기의 선택이 풀리지 않게 */
  const keep = (e: MouseEvent) => e.preventDefault();
</script>

<div class="rich">
  <div class="tools" role="toolbar" aria-label="서식">
    <button type="button" class="icon-btn" onmousedown={keep} onclick={() => run("bold")} title="굵게 (⌘B)" aria-label="굵게"><Bold size={15} /></button>
    <button type="button" class="icon-btn" onmousedown={keep} onclick={() => run("italic")} title="기울임 (⌘I)" aria-label="기울임"><Italic size={15} /></button>
    <button type="button" class="icon-btn" onmousedown={keep} onclick={() => run("underline")} title="밑줄 (⌘U)" aria-label="밑줄"><Underline size={15} /></button>
    <button type="button" class="icon-btn" onmousedown={keep} onclick={() => run("strikeThrough")} title="취소선" aria-label="취소선"><Strikethrough size={15} /></button>
    <span class="sep"></span>
    <span class="menu-wrap">
      <button type="button" class="icon-btn" class:on={menu === "ink"} onmousedown={keep} onclick={() => (menu = menu === "ink" ? null : "ink")} title="글자색" aria-label="글자색" aria-expanded={menu === "ink"}>
        <Palette size={15} />
      </button>
      {#if menu === "ink"}
        <div class="menu" role="menu" aria-label="글자색">
          <button type="button" class="swatch ink default" onmousedown={keep} onclick={() => run("foreColor", DEFAULT_INK)} title="기본 색" aria-label="기본 색">가</button>
          {#each TEXT_COLORS as c (c.id)}
            <button type="button" class="swatch ink" style:color="var(--ink-{c.id})" onmousedown={keep} onclick={() => run("foreColor", c.hex)} title={c.label} aria-label={c.label}>가</button>
          {/each}
        </div>
      {/if}
    </span>
    <span class="menu-wrap">
      <button type="button" class="icon-btn" class:on={menu === "hl"} onmousedown={keep} onclick={() => (menu = menu === "hl" ? null : "hl")} title="형광펜" aria-label="형광펜" aria-expanded={menu === "hl"}>
        <Highlighter size={15} />
      </button>
      {#if menu === "hl"}
        <div class="menu" role="menu" aria-label="형광펜">
          <button type="button" class="swatch hl none" onmousedown={keep} onclick={() => run("hiliteColor", "transparent")} title="형광펜 지우기" aria-label="형광펜 지우기"></button>
          {#each HIGHLIGHTS as h (h.id)}
            <button type="button" class="swatch hl" style:background="var(--hl-{h.id})" onmousedown={keep} onclick={() => run("hiliteColor", h.hex)} title={h.label} aria-label={h.label}></button>
          {/each}
        </div>
      {/if}
    </span>
    <span class="sep"></span>
    <button type="button" class="icon-btn" onmousedown={keep} onclick={() => run("removeFormat")} title="서식 지우기 (굵게·기울임·글자색 등)" aria-label="서식 지우기"><RemoveFormatting size={15} /></button>
  </div>
  <div class="scroller" bind:this={scroller} onscroll={() => scroller && (noteView.scroll[note.id] = scroller.scrollTop)}>
    <div
      bind:this={el}
      class="body rich-content"
      class:empty
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      aria-label="메모 본문"
      tabindex="0"
      spellcheck="false"
      data-placeholder={placeholder}
      oninput={sync}
      onkeydown={onKeydown}
      onpaste={onPaste}
      ondrop={(e) => e.preventDefault()}
    ></div>
  </div>
</div>

<style>
  .rich {
    display: flex;
    flex-direction: column;
    min-height: 0;
    height: 100%;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    padding: 4px 6px;
    border-bottom: 1px solid var(--border);
  }

  .sep {
    width: 1px;
    height: 18px;
    margin: 0 4px;
    background: var(--border);
  }

  .icon-btn.on {
    background: var(--surface-3);
  }

  .menu-wrap {
    position: relative;
  }

  .menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 20;
    display: flex;
    gap: 4px;
    padding: 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .swatch {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: 13px;
    font-weight: 700;
  }

  .swatch:hover {
    border-color: var(--accent);
  }

  .swatch.default {
    color: var(--text);
  }

  .swatch.hl.none {
    background: linear-gradient(135deg, transparent 45%, var(--danger) 45%, var(--danger) 55%, transparent 55%), var(--surface);
  }

  .scroller {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .body {
    min-height: 100%;
    padding: 12px 14px 40px;
    outline: none;
    font-size: 14px;
    line-height: 1.7;
    white-space: pre-wrap;
    word-break: keep-all;
    overflow-wrap: anywhere;
    cursor: text;
  }

  .body.empty::before {
    content: attr(data-placeholder);
    color: var(--text-faint);
    pointer-events: none;
  }

</style>
