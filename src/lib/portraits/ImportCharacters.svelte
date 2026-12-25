<script lang="ts">
  // 다른 폴더에서 불러오기 (→ 015 FR-051): 다른 폴더를 고르고, 그 폴더의 캐릭터를 골라 지금 폴더로 복사한다.
  // 원래 폴더는 바꾸지 않는다. 이미지 파일은 같은 것을 함께 쓴다 (어느 폴더도 쓰지 않게 될 때 지워짐).
  import { FolderDown, ImageIcon, X } from "$lib/icons";
  import Select from "$lib/ui/Select.svelte";
  import { portraits } from "./state.svelte";
  import type { Character, Folder } from "./types";

  let {
    folders,
    onimport,
    onclose,
  }: {
    /** 고를 수 있는 다른 폴더 (캐릭터가 있는 것만) */
    folders: Folder[];
    /** 고른 캐릭터 (원본. 복사는 부르는 쪽이 함) */
    onimport: (characters: Character[]) => void;
    onclose: () => void;
  } = $props();

  /** 고른 폴더 (처음에는 비어 있고 첫 폴더를 보여 줌) */
  let sourceId = $state("");
  const source = $derived(folders.find((f) => f.id === sourceId) ?? folders[0]);
  const found = $derived(source?.characters ?? []);
  const folderOptions = $derived(folders.map((f) => ({ value: f.id, label: f.name || "이름 없는 폴더", hint: `캐릭터 ${f.characters.length}명` })));
  let picked = $state<Set<string>>(new Set());
  const chosen = $derived(found.filter((c) => picked.has(c.id)));

  // 폴더를 바꾸면 그 폴더의 캐릭터를 모두 고른 채로 시작한다
  $effect(() => {
    picked = new Set(found.map((c) => c.id));
  });

  // 캐릭터마다 첫 카드 이미지만 미리 보기로 읽는다
  $effect(() => {
    portraits.want(found.map((c) => c.portraits[0]?.image).filter((x): x is string => !!x));
  });

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    picked = next;
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && !e.defaultPrevented && onclose()} />

<div class="backdrop" onclick={(e) => e.target === e.currentTarget && onclose()} role="presentation">
  <div class="dialog" role="dialog" aria-modal="true" aria-label="다른 폴더에서 불러오기">
    <header>
      <h2><FolderDown size={17} /> 다른 폴더에서 불러오기</h2>
      <span class="spacer"></span>
      <button class="icon-btn" onclick={onclose} title="닫기" aria-label="닫기"><X size={16} /></button>
    </header>

    {#if !folders.length}
      <p class="muted">캐릭터가 있는 다른 폴더가 없어요.</p>
    {:else}
      <div class="pick">
        <span class="muted">폴더</span>
        <Select value={source?.id ?? ""} onchange={(id) => (sourceId = id)} options={folderOptions} label="불러올 폴더" searchAt={8} />
      </div>

      <ul class="list" aria-label="가져올 캐릭터">
        {#each found as c (c.id)}
          {@const url = c.portraits[0] ? portraits.url(c.portraits[0].image) : undefined}
          <li>
            <label class="row">
              <input type="checkbox" checked={picked.has(c.id)} onchange={() => toggle(c.id)} />
              <span class="thumb">{#if url}<img src={url} alt="" />{:else}<ImageIcon size={14} />{/if}</span>
              <span class="name">{c.name || "이름 없음"}</span>
              <span class="muted n">스탠딩 {c.portraits.length}장</span>
            </label>
          </li>
        {/each}
      </ul>
    {/if}

    <footer>
      <span class="muted hint">복사해 오므로 원래 폴더는 그대로예요.</span>
      <span class="spacer"></span>
      <button class="btn sm" onclick={onclose}>취소</button>
      <button class="btn sm primary" onclick={() => onimport(chosen)} disabled={!chosen.length}>
        가져오기{chosen.length ? ` (${chosen.length}명)` : ""}
      </button>
    </footer>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 150;
    display: grid;
    place-items: center;
    padding: 24px;
    background: rgb(0 0 0 / 40%);
  }

  .dialog {
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: min(460px, 100%);
    max-height: 100%;
    overflow: auto;
    padding: 18px 20px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 20px 60px rgb(0 0 0 / 30%);
  }

  header,
  footer {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 15px;
  }

  .spacer {
    flex: 1;
  }

  .pick {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .pick > :global(.trigger) {
    flex: 1;
    min-width: 0;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 320px;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }

  .row:hover {
    background: var(--surface-2);
  }

  .thumb {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--surface-3);
    color: var(--text-faint);
  }

  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .n,
  .hint {
    font-size: 12px;
  }

  p {
    margin: 0;
  }
</style>
