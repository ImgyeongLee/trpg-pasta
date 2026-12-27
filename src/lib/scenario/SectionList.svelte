<script lang="ts">
  // 집합 목록: 고르기·이름·복제·합치기·지우기, 끌어다 놓아 순서 바꾸기 (→ 002 FR-050~056).
  import { onDestroy, tick } from "svelte";
  import { flip } from "svelte/animate";
  import { CopyPlus, LoaderCircle, Merge, Pencil, Plus } from "$lib/icons";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import { scenario } from "./state.svelte";

  /** 삭제 확인 대기 중인 집합 (그 줄을 빨갛게 표시) */
  let armed = $state<Record<number, boolean>>({});

  // ── 이름 바꾸기: 이름을 두 번 누르거나 연필 버튼 ──
  let renamingId = $state<number | null>(null);
  let draft = $state("");

  async function startRename(id: number, label: string) {
    renamingId = id;
    draft = label;
    await tick();
    const input = document.querySelector<HTMLInputElement>(".rename-input");
    input?.focus();
    input?.select();
  }

  function commitRename() {
    if (renamingId !== null) scenario.renameSection(renamingId, draft);
    renamingId = null;
  }

  async function addSection() {
    const id = scenario.addSection();
    await startRename(id, "새 집합");
  }

  // ── 끌어다 놓아 순서 바꾸기 ──
  // 집합을 잡고 끌면 이름이 손을 따라오고 나머지가 자리를 비켜 준다. 누르기만 하면 그 집합이 열린다. Esc는 취소.
  const DRAG_START = 5; // 이만큼(px) 움직여야 끌기로 본다
  const EDGE = 40; // 저절로 넘어가기 시작하는 위·아래 가장자리 폭

  type Drag = { id: number; pointerId: number; startX: number; startY: number; x: number; y: number; active: boolean; to: number };
  let drag = $state<Drag | null>(null);
  let nav = $state<HTMLElement>();
  /** 방금 끌기를 마친 누르기로 집합이 열리지 않게 */
  let swallowClick = false;
  let frame = 0;

  const canDrag = $derived(scenario.status !== "processing" && scenario.sections.length > 1);
  const dragged = $derived(drag?.active ? scenario.sections.find((s) => s.id === drag!.id) : undefined);

  /** 보일 순서: 끄는 동안에는 놓일 자리로 옮긴 순서 */
  const view = $derived.by(() => {
    if (!dragged || !drag) return scenario.sections;
    const list = scenario.sections.filter((s) => s !== dragged);
    list.splice(drag.to, 0, dragged);
    return list;
  });

  function pointerDown(e: PointerEvent, id: number) {
    swallowClick = false;
    if (!canDrag || e.button !== 0 || drag) return;
    // 끄는 동안 줄이 목록 안에서 옮겨지면 포인터 캡처가 풀리므로, 창 전체에서 듣는다
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", endDrag);
    const to = scenario.sections.findIndex((s) => s.id === id);
    drag = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, to };
  }

  function pointerMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_START) return;
      drag.active = true;
      window.addEventListener("keydown", dragKey, true);
      frame = requestAnimationFrame(autoScroll);
    }
    e.preventDefault();
    retarget();
  }

  /** 손 밑의 자리로. 줄 높이가 모두 같으므로 몇 번째 줄인지로 잰다 (비켜 가는 중인 줄의 위치로 재면 자리가 흔들린다). */
  function retarget() {
    const first = nav?.querySelector<HTMLElement>(".section");
    if (!drag?.active || !nav || !first) return;
    const step = first.offsetHeight + (parseFloat(getComputedStyle(nav).rowGap) || 0);
    const y = drag.y - nav.getBoundingClientRect().top + nav.scrollTop - first.offsetTop;
    drag.to = Math.max(0, Math.min(scenario.sections.length - 1, Math.floor(y / step)));
  }

  function autoScroll() {
    if (!drag?.active || !nav) return;
    const r = nav.getBoundingClientRect();
    const over = drag.y < r.top + EDGE ? drag.y - r.top - EDGE : drag.y > r.bottom - EDGE ? drag.y - r.bottom + EDGE : 0;
    if (over) {
      nav.scrollTop += Math.max(-16, Math.min(16, over / 2));
      retarget();
    }
    frame = requestAnimationFrame(autoScroll);
  }

  function pointerUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.active) {
      scenario.moveSection(drag.id, drag.to);
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
    }
    endDrag();
  }

  function dragKey(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true; // 취소한 뒤 손을 떼도 집합이 열리지 않게
    endDrag();
  }

  function endDrag() {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", pointerMove);
    window.removeEventListener("pointerup", pointerUp);
    window.removeEventListener("pointercancel", endDrag);
    window.removeEventListener("keydown", dragKey, true);
    drag = null;
  }
  onDestroy(endDrag);
</script>

<nav class="sections" class:dragging={!!dragged} aria-label="집합" bind:this={nav}>
  <h2>집합</h2>
  {#each view as section, i (section.id)}
    <div
      class="section"
      class:active={section.id === scenario.active?.id}
      class:armed={armed[section.id]}
      class:slot={section === dragged}
      animate:flip={{ duration: 140 }}
    >
      {#if renamingId === section.id}
        <input
          class="input rename-input"
          bind:value={draft}
          aria-label="집합 이름"
          onkeydown={(e) => {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === "Enter") commitRename();
            else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              renamingId = null;
            }
          }}
          onblur={commitRename}
        />
      {/if}
      <button
        class="pick"
        class:hidden={renamingId === section.id}
        onpointerdown={(e) => pointerDown(e, section.id)}
        onclick={() => {
          if (!swallowClick) scenario.activeIndex = i;
        }}
        ondblclick={() => startRename(section.id, section.label)}
        title={canDrag ? "끌어서 순서 바꾸기 · 두 번 누르면 이름 바꾸기" : "두 번 누르면 이름 바꾸기"}
      >
        <span class="section-top">
          <span class="name">{i + 1}. {section.label}</span>
        </span>
        <span class="section-sub muted">{section.blocks.length}줄</span>
      </button>
      <span class="actions" class:show={armed[section.id]} class:hidden={renamingId === section.id}>
        {#if !armed[section.id]}
          <button class="icon-btn small" onclick={() => startRename(section.id, section.label)} title="이름 바꾸기" aria-label="이름 바꾸기">
            <Pencil size={13} />
          </button>
          <button
            class="icon-btn small"
            onclick={() => scenario.duplicateSection(section.id)}
            disabled={scenario.status === "processing"}
            title="집합 복제 — 메모·화자·BGM·그룹까지 똑같이 바로 아래에 만듭니다"
            aria-label="집합 복제"
          >
            <CopyPlus size={13} />
          </button>
        {/if}
        {#if i < scenario.sections.length - 1 && !armed[section.id]}
          <button
            class="icon-btn merge"
            onclick={() => scenario.mergeWithNext(i)}
            title="아래 집합({i + 2}. {scenario.sections[i + 1].label})과 합치기 — 「되돌리기」로 다시 나눌 수 있어요"
            aria-label="아래 집합과 합치기"
          >
            <Merge size={14} />
          </button>
        {/if}
        <ConfirmButton
          onarmchange={(on) => (armed[section.id] = on)}
          title="집합 삭제 (두 번 눌러야 지워지고, 「되돌리기」로 살릴 수 있어요)"
          confirmLabel="한 번 더 눌러 삭제"
          onconfirm={() => scenario.removeSection(section.id)}
        />
      </span>
    </div>
  {/each}
  {#if scenario.status !== "processing" && scenario.sections.length}
    <button class="btn sm add" onclick={addSection} title="지금 집합 바로 뒤에 빈 집합 만들기"><Plus size={14} /> 새 집합</button>
  {/if}
  {#if scenario.status === "processing"}
    <div class="pending muted"><LoaderCircle size={14} class="spin" /> 다음 집합 정리 중</div>
  {/if}
</nav>

{#if dragged && drag}
  <div class="drag-ghost" style:left="{drag.x + 12}px" style:top="{drag.y - 14}px" aria-hidden="true">{dragged.label}</div>
{/if}

<style>
  .sections {
    position: relative; /* 끌 때 줄 위치(offsetTop)의 기준 */
    display: flex;
    flex-direction: column;
    gap: 4px;
    height: 100%;
    padding: 12px 10px;
    overflow-y: auto;
  }

  h2 {
    margin: 0 6px 6px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .section {
    position: relative;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
  }

  .section:hover {
    background: var(--surface);
  }

  .section.active {
    border-color: var(--border);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .pick {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    padding: 8px 10px;
    user-select: none;
    -webkit-user-select: none;
    border: 0;
    background: transparent;
    text-align: left;
  }

  .section-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 500;
  }

  .section-sub {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    position: absolute;
    /* 이름을 가리지 않게 줄 수 옆(아랫줄)에 */
    bottom: 3px;
    right: 4px;
    display: flex;
    gap: 2px;
    padding-left: 6px;
    background: inherit;
    opacity: 0;
    transition: opacity 0.1s;
  }

  .section:hover .actions,
  .actions:focus-within,
  .actions.show {
    opacity: 1;
  }

  .small {
    width: 24px;
    height: 24px;
  }

  .hidden {
    display: none !important;
  }

  .rename-input {
    width: 100%;
    height: 34px;
    margin: 4px 0;
    font-size: 13px;
    font-weight: 500;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .add {
    align-self: flex-start;
    margin: 6px 4px 0;
  }

  .merge {
    width: 24px;
    height: 24px;
    transform: rotate(180deg);
  }

  .merge:hover {
    color: var(--accent);
    background: var(--accent-soft);
  }

  .dragging,
  .dragging .pick {
    cursor: grabbing;
  }

  .dragging .actions {
    display: none;
  }

  /* 놓일 자리 */
  .section.slot {
    border: 1px dashed var(--accent);
    background: var(--accent-soft);
    box-shadow: none;
  }

  .drag-ghost {
    position: fixed;
    z-index: 100;
    max-width: 200px;
    padding: 6px 10px;
    overflow: hidden;
    border: 1px solid var(--accent);
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: 0 8px 24px rgb(0 0 0 / 22%);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
  }

  /* 삭제 확인 대기 중: 지워질 집합을 분명히 보여준다 */
  .section.armed {
    border-color: var(--danger);
    background: var(--danger-soft);
  }

  .pending {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 10px;
    font-size: 12px;
  }
</style>
