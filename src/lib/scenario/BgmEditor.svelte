<script lang="ts">
  // BGM 칸 (현재 줄 막대 아래): 유튜브 영상 링크와 메모를 넣고 Enter로 단다. Esc는 닫기만, 「떼기」는 BGM을 뗀다 (집합 되돌리기로 돌아옴).
  import { Music, Trash } from "$lib/icons";
  import { MAX_BGM_MEMO, parseVideoId, shortLink } from "./bgm";
  import type { Bgm } from "./types";

  let {
    value,
    onsave,
    ondone,
    autofocus = false,
  }: {
    value: Bgm | undefined;
    /** undefined면 떼기 */
    onsave: (bgm: Bgm | undefined) => void;
    ondone: (refocus: boolean) => void;
    autofocus?: boolean;
  } = $props();

  // 열 때의 값에서 시작한다 (칸은 줄을 바꿀 때마다 새로 열린다).
  // svelte-ignore state_referenced_locally
  let link = $state(value ? `https://${shortLink(value.videoId)}` : "");
  // svelte-ignore state_referenced_locally
  let memo = $state(value?.memo ?? "");
  let error = $state(false);
  let input = $state<HTMLInputElement>();

  $effect(() => {
    if (autofocus) input?.focus();
  });

  function save() {
    const videoId = parseVideoId(link);
    if (!videoId) {
      error = true;
      input?.focus();
      return;
    }
    const text = memo.trim();
    onsave({ videoId, ...(text ? { memo: text } : {}) });
    ondone(true);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      ondone(true);
    }
  }
</script>

<div class="bgm">
  <Music size={13} />
  <input
    bind:this={input}
    class="link"
    class:bad={error}
    spellcheck="false"
    placeholder="유튜브 영상 링크"
    aria-label="BGM 유튜브 영상 링크"
    aria-invalid={error}
    bind:value={link}
    oninput={() => (error = false)}
    {onkeydown}
  />
  <input
    class="memo"
    spellcheck="false"
    maxlength={MAX_BGM_MEMO}
    placeholder="메모 (예: 현관~응접실)"
    aria-label="BGM 메모"
    bind:value={memo}
    {onkeydown}
  />
  <button class="btn sm primary" onclick={save} title="BGM 달기 (Enter)">달기</button>
  {#if value}
    <button
      class="btn sm danger"
      onclick={() => {
        onsave(undefined);
        ondone(true);
      }}
      title="BGM 떼기 (집합 「되돌리기」로 돌아옴)"
    >
      <Trash size={13} /> 떼기
    </button>
  {/if}
  <button class="btn sm ghost" onclick={() => ondone(true)} title="닫기 (Esc)">닫기</button>
</div>
{#if error}
  <p class="error">유튜브 영상 링크를 넣어 주세요 (youtube.com/watch?v=…, youtu.be/…). 재생목록 링크는 받지 않아요.</p>
{/if}

<style>
  .bgm {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 4px;
    padding: 4px 6px 4px 8px;
    border-left: 3px solid var(--accent);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .bgm :global(svg) {
    flex: none;
  }

  input {
    min-width: 0;
    padding: 4px 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
  }

  input:focus {
    outline: none;
    border-color: var(--accent);
  }

  input.bad {
    border-color: var(--danger);
  }

  .link {
    flex: 1 1 220px;
  }

  .memo {
    flex: 2 1 220px;
  }

  .btn.danger {
    color: var(--danger);
  }

  .btn.danger:hover {
    border-color: var(--danger);
    background: var(--danger-soft);
  }

  .error {
    margin: 4px 0 0;
    color: var(--danger);
    font-size: 12px;
  }
</style>
