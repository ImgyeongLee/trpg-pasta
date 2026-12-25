<script module lang="ts">
  export interface CropItem {
    /** 파일 이름 (보여 주기용) */
    label: string;
    blob: Blob;
    /** 카드 이름 (올리기만, 다시 자르기에서는 없음) */
    name?: string;
  }
</script>

<script lang="ts">
  // 올린 이미지를 한 장씩 자르는 창 (→ 015 FR-011). 「이대로」 다음 장, 「남은 것 모두 이대로」, 「건너뛰기」.
  // 다시 자르기(FR-013)도 같은 창을 쓴다: 그때는 한 장이고 이름 칸이 없다.
  import { onDestroy, untrack } from "svelte";
  import { Crop, LoaderCircle, X } from "$lib/icons";
  import Cropper from "./Cropper.svelte";
  import { cropToBlob, fromRelative, initialCrop, readImage, toRelative, type CropRect, type RelativeCrop } from "./crop";

  let {
    items,
    title = "표정 자르기",
    onsave,
    onclose,
  }: {
    items: CropItem[];
    title?: string;
    /** 자른 결과 하나를 저장한다 (올리기면 카드 추가, 다시 자르기면 이미지 바꾸기) */
    onsave: (item: CropItem, name: string, blob: Blob, ext: "webp" | "png") => Promise<void>;
    /** 끝났을 때. 읽지 못한 파일 이름을 함께 넘긴다 */
    onclose: (failed: string[]) => void;
  } = $props();

  let index = $state(0);
  let current = $state<{ img: HTMLImageElement; url: string } | null>(null);
  let rect = $state<CropRect>({ x: 0, y: 0, size: 1 });
  let name = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);
  /** 「남은 것 모두 이대로」 진행 중 (장 번호만 넘기고, 아래 읽기는 하지 않는다) */
  let bulk = $state(false);
  /** 바로 앞 장에서 맞춘 칸 (다음 장은 여기서 시작하고, 「남은 것 모두 이대로」도 이 칸으로 자른다) */
  let last: RelativeCrop | null = null;
  /** 이 장에 처음 둘 칸: 앞 장에서 맞춘 칸이 있으면 그것, 없으면 위쪽 가운데 */
  const startCrop = (w: number, h: number) => (last ? fromRelative(last, w, h) : initialCrop(w, h));
  const failed: string[] = [];

  const item = $derived(items[index]);
  const remaining = $derived(items.length - index);
  const naming = $derived(item?.name !== undefined);

  function release() {
    if (current) URL.revokeObjectURL(current.url);
    current = null;
  }

  // 지금 장을 읽어 처음 자르기 칸을 둔다. 읽지 못하면 그 장은 건너뛴다.
  $effect(() => {
    const it = item;
    if (!it || bulk) return;
    let cancelled = false;
    // 이전 장을 놓아 준다 (current를 읽지만 이 effect가 current에 따라 다시 돌면 안 되므로 추적하지 않는다)
    untrack(release);
    name = it.name ?? "";
    readImage(it.blob).then(
      (loaded) => {
        if (cancelled) return URL.revokeObjectURL(loaded.url);
        current = loaded;
        rect = startCrop(loaded.img.naturalWidth, loaded.img.naturalHeight);
      },
      () => {
        if (cancelled) return;
        failed.push(it.label);
        next();
      },
    );
    return () => (cancelled = true);
  });

  onDestroy(release);

  function next() {
    if (index + 1 >= items.length) {
      release();
      onclose(failed);
    } else index += 1;
  }

  async function save() {
    if (!current || busy || !item) return;
    busy = true;
    error = null;
    try {
      const { blob, ext } = await cropToBlob(current.img, rect);
      await onsave(item, name.trim() || item.name || "@", blob, ext);
      last = toRelative(rect, current.img.naturalWidth, current.img.naturalHeight);
      next();
    } catch (e) {
      error = `저장하지 못했습니다: ${e}`;
    } finally {
      busy = false;
    }
  }

  /** 지금 장도 남은 장도 모두 지금 맞춘 칸대로 저장한다 (이미지 크기가 다르면 비례해서). */
  async function saveAll() {
    if (!current || busy) return;
    busy = true;
    error = null;
    try {
      const first = await cropToBlob(current.img, rect);
      await onsave(item, name.trim() || item.name || "@", first.blob, first.ext);
      last = toRelative(rect, current.img.naturalWidth, current.img.naturalHeight);
      bulk = true;
      release();
      for (let i = index + 1; i < items.length; i++) {
        index = i; // 진행 표시용
        const it = items[i];
        name = it.name ?? "@";
        let loaded: { img: HTMLImageElement; url: string } | null = null;
        try {
          loaded = await readImage(it.blob);
          const out = await cropToBlob(loaded.img, startCrop(loaded.img.naturalWidth, loaded.img.naturalHeight));
          await onsave(it, it.name ?? "@", out.blob, out.ext);
        } catch {
          failed.push(it.label);
        } finally {
          if (loaded) URL.revokeObjectURL(loaded.url);
        }
      }
      release();
      onclose(failed);
    } catch (e) {
      error = `저장하지 못했습니다: ${e}`;
      busy = false;
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      release();
      onclose(failed);
    } else if (e.key === "Enter" && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      save();
    }
  }

  /** 자른 결과 미리보기 (원본을 배경으로 깔고 칸 부분만 보이게) */
  const PREVIEW = 112;
  const preview = $derived.by(() => {
    if (!current) return null;
    const k = PREVIEW / rect.size;
    return {
      size: `${current.img.naturalWidth * k}px ${current.img.naturalHeight * k}px`,
      position: `${-rect.x * k}px ${-rect.y * k}px`,
    };
  });
</script>

<svelte:window {onkeydown} />

<div class="backdrop">
  <div class="dialog" role="dialog" aria-modal="true" aria-label={title}>
    <header>
      <h2><Crop size={16} /> {title}</h2>
      {#if items.length > 1}<span class="count">{index + 1} / {items.length}</span>{/if}
      <span class="file" title={item?.label}>{item?.label}</span>
      <button class="icon-btn" onclick={() => (release(), onclose(failed))} title="닫기 (Esc) — 남은 장은 올리지 않습니다" aria-label="닫기">
        <X size={16} />
      </button>
    </header>

    <div class="body">
      <div class="stage-wrap">
        {#if current}
          <Cropper src={current.url} width={current.img.naturalWidth} height={current.img.naturalHeight} bind:rect />
        {:else}
          <span class="muted"><LoaderCircle size={14} class="spin" /> {bulk ? "저장하는 중" : "읽는 중"}</span>
        {/if}
      </div>
      <aside>
        <div class="preview" style:width="{PREVIEW}px" style:height="{PREVIEW}px">
          {#if current && preview}
            <div class="preview-img" style:background-image="url({current.url})" style:background-size={preview.size} style:background-position={preview.position}></div>
          {/if}
        </div>
        {#if naming}
          <label class="name">
            <span>카드 이름</span>
            <input class="input" bind:value={name} spellcheck="false" aria-label="카드 이름" />
          </label>
        {/if}
        <p class="hint muted">칸을 끌어 옮기고 모서리로 크기를 바꿉니다. 휠·+/-로도 크기, 화살표로 옮기기. Enter 「이대로」.</p>
      </aside>
    </div>

    {#if error}<p class="error">{error}</p>{/if}

    <footer>
      {#if naming}
        <button class="btn sm ghost" onclick={next} disabled={busy}>건너뛰기</button>
      {:else}
        <button class="btn sm ghost" onclick={() => (release(), onclose(failed))} disabled={busy}>취소</button>
      {/if}
      <span class="spacer"></span>
      {#if naming && remaining > 1}
        <button class="btn sm" onclick={saveAll} disabled={busy || !current} title="남은 장도 지금 맞춘 자르기 칸대로 저장합니다">
          남은 것 모두 이대로 ({remaining}장)
        </button>
      {/if}
      <button class="btn sm primary" onclick={save} disabled={busy || !current}>
        {#if busy}<LoaderCircle size={14} class="spin" />{/if} 이대로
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
    max-width: 100%;
    max-height: 100%;
    overflow: auto;
    padding: 18px 20px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 20px 60px rgb(0 0 0 / 30%);
  }

  header {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  h2 {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 15px;
  }

  .count {
    flex: none;
    color: var(--accent);
    font-size: 13px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .file {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--text-muted);
    font-size: 12px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .body {
    display: flex;
    gap: 18px;
    align-items: flex-start;
  }

  .stage-wrap {
    display: grid;
    place-items: center;
    min-width: 280px;
    min-height: 240px;
  }

  aside {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 180px;
  }

  .preview {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background:
      repeating-conic-gradient(var(--surface-3) 0% 25%, var(--surface) 0% 50%) 50% / 12px 12px;
  }

  .preview-img {
    width: 100%;
    height: 100%;
    background-repeat: no-repeat;
  }

  .name {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .hint {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
  }

  .error {
    margin: 0;
    color: var(--danger);
    font-size: 13px;
  }

  footer {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .spacer {
    flex: 1;
  }
</style>
