<script lang="ts">
  // 캐릭터 고르기(드롭다운) + 스탠딩 카드 격자 (→ 015 FR-002, FR-030~032). 본 창의 「스탠딩」 페이지와 따로 띄운 창이 함께 쓴다.
  // 카드를 누르면 카드 이름(@키워드)이 복사된다. `editing`이면 이름·순서(끌어다 놓기)·다시 자르기·지우기 (본 창에서만).
  // 카드는 창보다 커지지 않고(한 줄에 2장 이상, 창 높이 안), 위 줄(캐릭터 고르기·정렬)은 위에 남는다 (FR-032).
  import { untrack, type Snippet } from "svelte";
  import { flip } from "svelte/animate";
  import { copyText } from "$lib/clipboard";
  import { ArrowDownAZ, ArrowLeft, ArrowRight, Check, Copy, Crop, GripVertical, ImageIcon, ListOrdered, TriangleAlert } from "$lib/icons";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { orderedPortraits, portraits } from "./state.svelte";
  import type { CardSize, Character, Portrait } from "./types";

  let {
    characters,
    characterId = $bindable(),
    size,
    editing = false,
    compact = false,
    sortable = false,
    onrecrop,
    lead,
    tabsEnd,
    empty,
  }: {
    /** 고른 폴더의 캐릭터들 */
    characters: Character[];
    characterId: string | null;
    size: CardSize;
    editing?: boolean;
    /** 따로 띄운 작은 창: 위 줄을 작게 */
    compact?: boolean;
    /** 정렬(직접 순서/가나다순)을 바꿀 수 있는지 (본 창) */
    sortable?: boolean;
    onrecrop?: (character: Character, portrait: Portrait) => void;
    /** 위 줄 맨 앞(캐릭터 고르기 앞)에 붙일 것 (따로 띄운 창: 폴더 고르기) */
    lead?: Snippet;
    /** 위 줄 끝에 붙일 것 (본 창: 「캐릭터 추가」) */
    tabsEnd?: Snippet;
    /** 캐릭터의 카드가 없을 때 보일 것 */
    empty?: Snippet<[Character]>;
  } = $props();

  const current = $derived(characters.find((c) => c.id === characterId) ?? characters[0]);

  // 고른 캐릭터가 지워졌거나 처음이면 첫 캐릭터를 고른다.
  $effect(() => {
    if (portraits.loaded && current?.id !== characterId) characterId = current?.id ?? null;
  });

  // 보이는 캐릭터의 이미지만 읽는다 (→ NFR-001).
  $effect(() => {
    if (current) portraits.want(current.portraits.map((p) => p.image));
  });

  /** 보일 순서 (가나다순이면 정렬한 사본) */
  const shown = $derived(current ? orderedPortraits(current) : []);
  const byName = $derived(current?.sort === "name");

  // ── 끌어다 놓기로 순서 바꾸기 (편집 중, 직접 순서일 때만) ──
  // 사진(또는 손잡이)을 잡고 끌면 카드가 손을 따라오고, 나머지 카드가 그 자리를 비켜 준다. 놓으면 그 순서로 저장.
  // 사진을 끌지 않고 누르기만 하면 「다시 자르기」. Esc는 취소. 창 위·아래 끝에 가져가면 저절로 넘어간다.
  const canDrag = $derived(editing && !byName);
  const DRAG_START = 5; // 이만큼(px) 움직여야 끌기로 본다 (누르기와 구분)
  const EDGE = 56; // 넘기기 시작하는 위·아래 가장자리 폭

  type Drag = {
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    /** 잡은 곳 ↔ 카드 왼쪽 위 */
    dx: number;
    dy: number;
    width: number;
    /** 움직여서 끌기가 시작됐는지 */
    active: boolean;
    /** 놓일 자리 (끌던 카드를 뺀 목록에서의 위치가 아니라, 다 놓은 뒤의 위치) */
    to: number;
  };
  let drag = $state<Drag | null>(null);
  let gridEl = $state<HTMLDivElement>();
  /** 방금 끌기를 마친 누르기는 「다시 자르기」로 치지 않는다 */
  let swallowClick = false;
  let scrollTimer = 0;

  /** 끄는 동안 보일 순서: 끌던 카드를 놓일 자리로 옮긴 순서 */
  const view = $derived.by(() => {
    if (!drag?.active) return shown;
    const from = shown.findIndex((p) => p.id === drag!.id);
    if (from < 0) return shown;
    const list = shown.slice();
    const [moved] = list.splice(from, 1);
    list.splice(drag.to, 0, moved);
    return list;
  });
  const dragged = $derived(drag?.active ? shown.find((p) => p.id === drag!.id) : undefined);

  function pointerDown(e: PointerEvent, portrait: Portrait) {
    if (!canDrag || e.button !== 0 || drag) return;
    const card = (e.currentTarget as HTMLElement).closest<HTMLElement>(".card");
    if (!card) return;
    const box = card.getBoundingClientRect();
    // 끄는 동안 카드 요소가 목록 안에서 옮겨지면 포인터 캡처가 풀리므로, 창 전체에서 듣는다
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", endDrag);
    drag = {
      id: portrait.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      dx: e.clientX - box.left,
      dy: e.clientY - box.top,
      width: box.width,
      active: false,
      to: shown.findIndex((p) => p.id === portrait.id),
    };
  }

  function pointerMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_START) return;
      drag.active = true;
      window.addEventListener("keydown", dragKey, true);
      autoScroll();
    }
    e.preventDefault();
    retarget();
  }

  /** 손 밑의 칸으로 옮긴다. 마지막 카드보다 뒤(아래·오른쪽 빈 곳)면 맨 끝으로.
      카드는 모두 같은 크기라 격자의 줄·칸으로 잰다 (비켜 가는 중인 카드의 위치로 재면 자리가 왔다 갔다 한다). */
  function retarget() {
    if (!drag?.active || !gridEl) return;
    const n = shown.length;
    const first = gridEl.querySelector<HTMLElement>(":scope > .card");
    if (!first || !n) return;
    const cs = getComputedStyle(gridEl);
    const cols = Math.max(1, cs.gridTemplateColumns.split(" ").filter(Boolean).length);
    const w = first.offsetWidth + (parseFloat(cs.columnGap) || 0);
    const h = first.offsetHeight + (parseFloat(cs.rowGap) || 0);
    const g = gridEl.getBoundingClientRect();
    if (drag.y < g.top || drag.x < g.left || drag.x > g.right) return;
    const col = Math.min(cols - 1, Math.floor((drag.x - g.left) / w));
    const row = Math.floor((drag.y - g.top) / h);
    const to = Math.min(n - 1, row * cols + col);
    if (to !== drag.to) drag.to = to;
  }

  /** 창 위·아래 끝에 가져가면 넘긴다 (넘기는 동안에도 놓일 자리를 다시 잰다) */
  function autoScroll() {
    cancelAnimationFrame(scrollTimer);
    const step = () => {
      if (!drag?.active || !gridEl) return;
      const scroller = scrollParent(gridEl);
      if (scroller) {
        const r = scroller.getBoundingClientRect();
        const top = Math.max(r.top, 0);
        const bottom = Math.min(r.bottom, window.innerHeight);
        const speed = drag.y < top + EDGE ? -(top + EDGE - drag.y) : drag.y > bottom - EDGE ? drag.y - (bottom - EDGE) : 0;
        if (speed) {
          scroller.scrollTop += Math.max(-24, Math.min(24, speed / 2));
          retarget();
        }
      }
      scrollTimer = requestAnimationFrame(step);
    };
    scrollTimer = requestAnimationFrame(step);
  }

  function scrollParent(el: HTMLElement): HTMLElement | null {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
    }
    return document.scrollingElement as HTMLElement | null;
  }

  function pointerUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.active && current) {
      const list = current.portraits;
      const portrait = list.find((p) => p.id === drag!.id);
      const from = portrait ? list.indexOf(portrait) : -1;
      // movePortraitTo는 「이 칸 앞에 끼우기」(옮기기 전 목록 기준)라, 뒤로 갈 때는 한 칸 더
      if (portrait && from >= 0 && drag.to !== from) portraits.movePortraitTo(current, portrait, drag.to > from ? drag.to + 1 : drag.to);
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
    }
    endDrag();
  }

  function endDrag() {
    window.removeEventListener("pointermove", pointerMove);
    window.removeEventListener("pointerup", pointerUp);
    window.removeEventListener("pointercancel", endDrag);
    cancelAnimationFrame(scrollTimer);
    window.removeEventListener("keydown", dragKey, true);
    drag = null;
  }

  function dragKey(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true;
    setTimeout(() => (swallowClick = false), 0);
    endDrag();
  }

  function recrop(portrait: Portrait) {
    if (swallowClick || !current) return;
    onrecrop?.(current, portrait);
  }

  // 편집을 끄거나 가나다순으로 바꾸면 끌던 것은 취소
  $effect(() => {
    if (!canDrag && drag) untrack(endDrag);
  });
  // 끄는 도중 화면을 떠나면 창에 단 듣기를 거둔다
  $effect(() => () => endDrag());

  /** 캐릭터 고르기 (드롭다운). 많으면 찾기 칸이 생긴다 */
  const characterOptions = $derived(characters.map((c) => ({ value: c.id, label: c.name || "이름 없음", hint: `스탠딩 ${c.portraits.length}장` })));

  /** 같은 캐릭터 안에서 이름이 겹치는 카드 (막지는 않고 표시만, FR-021) */
  const duplicated = $derived.by(() => {
    const seen = new Map<string, number>();
    for (const p of current?.portraits ?? []) seen.set(p.name, (seen.get(p.name) ?? 0) + 1);
    return new Set([...seen].filter(([, n]) => n > 1).map(([name]) => name));
  });

  let flashId = $state<string | null>(null);
  let failedId = $state<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy(portrait: Portrait) {
    try {
      await copyText(portrait.name);
      failedId = null;
      flashId = portrait.id;
      clearTimeout(timer);
      timer = setTimeout(() => (flashId = null), 1200);
    } catch (e) {
      console.error(e);
      failedId = portrait.id;
    }
  }
</script>

<div class="board" class:compact style:--card={size === "sm" ? "84px" : size === "lg" ? "180px" : "120px"}>
  <div class="bar">
    <div class="pick">
      {@render lead?.()}
      {#if current}
        <Select value={current.id} options={characterOptions} label="캐릭터" size={compact ? "sm" : "md"} searchAt={8} onchange={(id) => (characterId = id)} />
        <span class="count" title="이 캐릭터의 스탠딩 수">{current.portraits.length}장</span>
      {/if}
    </div>
    {#if sortable && current}
      <span class="sort" role="group" aria-label="카드 정렬">
        <button class="sort-btn" class:on={!byName} onclick={() => portraits.setSort(current, "custom")} aria-pressed={!byName} title="직접 정한 순서 (편집에서 끌어다 놓아 바꿈)">
          <ListOrdered size={14} /> 직접 순서
        </button>
        <button class="sort-btn" class:on={byName} onclick={() => portraits.setSort(current, "name")} aria-pressed={byName} title="카드 이름 가나다순 (앞의 @는 빼고)">
          <ArrowDownAZ size={14} /> 가나다순
        </button>
      </span>
    {/if}
    {@render tabsEnd?.()}
  </div>

  {#if current}
    {#if current.portraits.length}
      {#if editing}
        {#if sortable}
          <p class="hint">
            {#if byName}
              가나다순이라 순서를 바꿀 수 없어요. 「직접 순서」로 바꾸면 사진을 끌어서 옮길 수 있어요.
            {:else}
              사진을 끌어다 원하는 자리에 놓으면 순서가 바뀌어요. 누르기만 하면 다시 자르기.
            {/if}
          </p>
        {/if}
        <div class="grid editing" class:dragging={drag?.active} bind:this={gridEl}>
          {#each view as p, i (p.id)}
            {@const url = portraits.url(p.image)}
            {@const dup = duplicated.has(p.name)}
            <div class="card edit" class:dup class:slot={dragged?.id === p.id} data-pid={p.id} role="listitem" animate:flip={{ duration: 160 }}>
              <button
                class="thumb"
                class:draggable={canDrag}
                onpointerdown={(e) => pointerDown(e, p)}
                onclick={() => recrop(p)}
                title={canDrag ? "끌어서 순서 바꾸기 · 누르면 다시 자르기" : "다시 자르기"}
              >
                {#if url}<img src={url} alt={p.name} decoding="async" draggable="false" />{:else}<span class="placeholder"><ImageIcon size={20} /></span>{/if}
                <span class="recrop"><Crop size={14} /> 다시 자르기</span>
              </button>
              <input
                class="name-input"
                value={p.name}
                spellcheck="false"
                aria-label="카드 이름"
                title={dup ? "같은 이름의 카드가 있어요" : "카드 이름 (복사되는 글자)"}
                oninput={(e) => portraits.renamePortrait(p, e.currentTarget.value)}
              />
              <div class="tools">
                <span
                  class="grip"
                  class:off={!canDrag}
                  onpointerdown={(e) => pointerDown(e, p)}
                  title={canDrag ? "끌어서 순서 바꾸기" : "가나다순일 때는 순서를 바꿀 수 없어요 (「직접 순서」로 바꾸세요)"}
                  role="presentation"
                >
                  <GripVertical size={14} />
                </span>
                <button class="icon-btn sm" onclick={() => portraits.movePortrait(current, p, -1)} disabled={byName || i === 0} title="앞으로" aria-label="앞으로"><ArrowLeft size={14} /></button>
                <button class="icon-btn sm" onclick={() => portraits.movePortrait(current, p, 1)} disabled={byName || i === view.length - 1} title="뒤로" aria-label="뒤로"><ArrowRight size={14} /></button>
                <span class="spacer"></span>
                <ConfirmButton onconfirm={() => portraits.removePortrait(current, p)} title="카드 지우기 (두 번 눌러야 지워집니다)" />
              </div>
            </div>
          {/each}
        </div>
        {#if drag?.active && dragged}
          {@const url = portraits.url(dragged.image)}
          <div class="drag-ghost" style:width="{drag.width}px" style:transform="translate({drag.x - drag.dx}px, {drag.y - drag.dy}px)" aria-hidden="true">
            <span class="thumb">{#if url}<img src={url} alt="" />{/if}</span>
            <span class="label"><span class="name">{dragged.name}</span></span>
          </div>
        {/if}
      {:else}
        <div class="grid">
          {#each shown as p (p.id)}
            {@const url = portraits.url(p.image)}
            {@const dup = duplicated.has(p.name)}
            <button class="card" class:flash={flashId === p.id} class:dup onclick={() => copy(p)} title="{p.name} 복사{dup ? ' (같은 이름의 카드가 있어요)' : ''}">
              <span class="thumb">
                {#if url}<img src={url} alt="" decoding="async" />{:else}<span class="placeholder"><ImageIcon size={20} /></span>{/if}
              </span>
              <span class="label">
                <span class="name">{p.name}</span>
                <span class="status" aria-hidden="true">
                  {#if flashId === p.id}<Check size={13} />{:else if failedId === p.id}<TriangleAlert size={13} />{:else}<Copy size={13} />{/if}
                </span>
              </span>
            </button>
          {/each}
        </div>
      {/if}
    {:else}
      {@render empty?.(current)}
    {/if}
  {/if}
</div>

<style>
  .board {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
  }

  /* 위 줄: 카드를 넘겨도 위에 남는다 (바탕은 놓인 곳의 바탕색) */
  .bar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: -2px 0 0;
    padding: 2px 0 8px;
    background: var(--board-bg, var(--bg));
  }

  /* 캐릭터 고르기: 드롭다운 + 스탠딩 수 */
  .pick {
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .pick > :global(.trigger) {
    min-width: 120px;
    max-width: min(320px, 100%);
    font-weight: 600;
  }

  .compact .pick > :global(.trigger) {
    min-width: 0;
  }

  .count {
    flex: none;
    color: var(--text-faint);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .compact .count {
    display: none;
  }

  .sort {
    display: inline-flex;
    flex: none;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
  }

  .sort-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 9px;
    border: 0;
    background: var(--surface);
    color: var(--text-muted);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  .sort-btn + .sort-btn {
    border-left: 1px solid var(--border);
  }

  .sort-btn.on {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }

  /* 카드 한 장의 너비: 고른 크기, 단 한 줄에 2장은 들어가고(창이 좁을 때) 창 높이 안에 들어가게(창이 낮을 때).
     창 너비만큼 늘이지 않는다 (작은 창에서 한 장이 화면을 다 덮지 않게). */
  .grid {
    --track: min(var(--card), calc((100% - 10px) / 2), var(--max-card, 100%));
    display: grid;
    grid-template-columns: repeat(auto-fill, var(--track));
    /* 줄 높이는 카드 내용대로. 기본(auto)이면 macOS 14의 WebKit(Safari 17)이 정사각형 사진의 높이를
       칸 너비가 아닌 글자 폭으로 재서 카드가 납작하게 잘린다 */
    grid-auto-rows: max-content;
    gap: 10px;
    align-content: start;
  }

  .compact .grid {
    gap: 8px;
    justify-content: center;
  }

  .grid.editing {
    grid-template-columns: repeat(auto-fill, minmax(max(var(--card), 150px), 1fr));
  }

  .card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.12s, box-shadow 0.12s;
  }

  .card:not(.edit):hover {
    border-color: var(--accent);
  }

  .card:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }

  .card.flash {
    border-color: var(--ok);
    box-shadow: 0 0 0 3px var(--ok-soft);
  }

  .card.edit {
    position: relative;
    cursor: default;
  }

  /* 끄는 동안 끌던 카드의 빈자리: 점선 칸 */
  .card.slot {
    border: 2px dashed var(--accent);
    background: var(--accent-soft);
  }

  .card.slot > * {
    visibility: hidden;
  }

  .grid.dragging {
    cursor: grabbing;
    user-select: none;
  }

  .grid.dragging .card,
  .grid.dragging .thumb {
    cursor: grabbing;
  }

  .grid.dragging .recrop {
    opacity: 0 !important;
  }

  /* 손을 따라오는 카드 */
  .drag-ghost {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 200;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 12px 28px rgb(0 0 0 / 28%);
    pointer-events: none;
    rotate: 2deg;
    scale: 1.03;
    opacity: 0.95;
  }

  .hint {
    margin: -4px 0 0;
    color: var(--text-muted);
    font-size: 12px;
  }

  .grip {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 24px;
    border-radius: var(--radius-sm);
    color: var(--text-faint);
    cursor: grab;
    touch-action: none;
  }

  .grip:hover {
    background: var(--surface-2);
    color: var(--accent);
  }

  .grip.off {
    opacity: 0.35;
    cursor: not-allowed;
  }

  /* 정사각형: aspect-ratio 대신 너비 기준 위 여백(100%)으로 — 옛 WebKit에서 격자 줄 높이를 잘못 재는 것을 피함 */
  .thumb {
    position: relative;
    display: block;
    width: 100%;
    height: 0;
    padding: 100% 0 0;
    border: 0;
    background:
      repeating-conic-gradient(var(--surface-3) 0% 25%, var(--surface-2) 0% 50%) 50% / 12px 12px;
    font: inherit;
  }

  .thumb img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .placeholder {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    color: var(--text-faint);
  }

  button.thumb {
    cursor: pointer;
  }

  button.thumb.draggable {
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .recrop {
    position: absolute;
    inset: auto 6px 6px auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 7px;
    border-radius: 999px;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 11px;
    opacity: 0;
    transition: opacity 0.12s;
  }

  button.thumb:hover .recrop,
  button.thumb:focus-visible .recrop {
    opacity: 1;
  }

  .label {
    display: flex;
    align-items: center;
    gap: 4px;
    /* 옛 WebKit의 버튼 안에서는 늘어나지 않아 복사 표시가 이름에 붙으므로 너비를 정해 준다 */
    width: 100%;
    box-sizing: border-box;
    padding: 6px 8px;
  }

  .compact .label {
    padding: 4px 6px;
  }

  .compact .name {
    font-size: 12px;
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .status {
    display: inline-flex;
    flex: none;
    color: var(--text-faint);
  }

  .card:hover .status {
    color: var(--accent);
  }

  .card.flash .status {
    color: var(--ok);
  }

  /* 이름이 겹치는 카드: 이름을 경고 색으로 */
  .card.dup .name,
  .card.dup .name-input {
    color: var(--warn);
  }

  .name-input {
    margin: 6px 6px 0;
    padding: 3px 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--text);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
  }

  .name-input:focus {
    border-color: var(--accent);
    outline: none;
  }

  .tools {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 4px 4px 6px;
  }

  .spacer {
    flex: 1;
  }
</style>
