<script lang="ts">
  // 본 창의 「스탠딩」 페이지 (→ specs/015): 캐릭터 만들기, 이미지 여러 장 올리기·자르기, 편집, 따로 띄우기.
  // +page에서 처음 열 때만 읽힌다 (앱 시작·다른 페이지에 영향 없음).
  import { invoke } from "@tauri-apps/api/core";
  import { listen } from "@tauri-apps/api/event";
  import { tick } from "svelte";
  import { Contact, ImageUp, LoaderCircle, PictureInPicture2, UserPlus } from "$lib/icons";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import { dialog } from "$lib/ui/dialog.svelte";
  import Switch from "$lib/ui/Switch.svelte";
  import CardSizeButtons from "./CardSizeButtons.svelte";
  import CropQueue, { type CropItem } from "./CropQueue.svelte";
  import { keywordFromFile } from "./keyword";
  import PortraitBoard from "./PortraitBoard.svelte";
  import { portraits } from "./state.svelte";
  import type { Character, Portrait } from "./types";
  import { overlayPlace, portraitView } from "./view.svelte";

  const view = portraitView("main");
  portraits.load(true);

  let editing = $state(false);
  let dragging = $state(false);
  let fileInput = $state<HTMLInputElement>();
  let nameInput = $state<HTMLInputElement>();
  /** 자르기 창: 올리기(카드 추가) 또는 다시 자르기 */
  let queue = $state<{ items: CropItem[]; title: string; onsave: (item: CropItem, name: string, blob: Blob, ext: "webp" | "png") => Promise<void> } | null>(null);

  const current = $derived(portraits.character(view.characterId) ?? portraits.characters[0]);

  async function addCharacter() {
    view.characterId = portraits.addCharacter(`캐릭터 ${portraits.characters.length + 1}`);
    editing = true;
    await tick();
    nameInput?.select();
  }

  const IMAGE_RE = /\.(png|jpe?g|webp|gif)$/i;
  const isImage = (f: File) => /^image\/(png|jpeg|webp|gif)$/.test(f.type) || IMAGE_RE.test(f.name);

  /** 고른(끌어다 놓은) 파일 중 이미지만 자르기 창으로. 캐릭터가 없으면 하나 만든다. */
  function upload(files: FileList | File[] | null | undefined) {
    const list = [...(files ?? [])];
    const images = list.filter(isImage);
    const skipped = list.length - images.length;
    if (!images.length) {
      if (skipped) dialog.ask({ title: "이미지가 아니에요", message: "PNG·JPEG·WebP·GIF 이미지만 올릴 수 있어요.", actions: [{ id: "ok", label: "확인", variant: "primary" }] });
      return;
    }
    let target: Character | undefined = current;
    if (!target) {
      view.characterId = portraits.addCharacter("캐릭터 1");
      target = portraits.character(view.characterId);
    }
    const character = target!;
    queue = {
      title: `표정 자르기 · ${character.name}`,
      items: images.map((f) => ({ label: f.name, blob: f, name: keywordFromFile(f.name) })),
      onsave: (_item, name, blob, ext) => portraits.addPortrait(character, name, blob, ext),
    };
    if (skipped) notice(`이미지가 아닌 파일 ${skipped}개는 건너뛰었어요.`);
  }

  /** 저장된 자른 이미지 안에서 다시 자른다 (FR-013) */
  async function recrop(character: Character, portrait: Portrait) {
    const url = portraits.url(portrait.image);
    if (!url) return;
    const blob = await (await fetch(url)).blob();
    queue = {
      title: `다시 자르기 · ${portrait.name}`,
      items: [{ label: portrait.name, blob }],
      onsave: (_item, _name, out, ext) => portraits.replaceImage(portrait, out, ext),
    };
    void character;
  }

  let message = $state<string | null>(null);
  let messageTimer: ReturnType<typeof setTimeout> | undefined;
  function notice(text: string) {
    message = text;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (message = null), 4000);
  }

  function closeQueue(failed: string[]) {
    queue = null;
    if (failed.length) notice(`읽지 못한 이미지 ${failed.length}개: ${failed.join(", ")}`);
  }

  // 「따로 띄우기」는 토글: 열려 있으면 닫는다. 따로 띄운 창의 닫기 단추로 닫아도 Rust가 알려 줘서 꺼진다.
  let opening = $state(false);
  let overlayOpen = $state(false);
  $effect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    invoke<boolean>("portraits_window_open").then((open) => (overlayOpen = open), () => {});
    listen<boolean>("portraits:window", (e) => (overlayOpen = e.payload)).then((un) => (gone ? un() : (stop = un)), () => {});
    return () => {
      gone = true;
      stop?.();
    };
  });

  async function toggleOverlay() {
    opening = true;
    try {
      if (overlayOpen) {
        await invoke("close_portraits_window");
        overlayOpen = false;
      } else {
        const place = overlayPlace();
        await invoke("open_portraits_window", {
          place: { x: place.x ?? null, y: place.y ?? null, width: place.width, height: place.height, pinned: place.pinned },
        });
        overlayOpen = true;
      }
    } catch (e) {
      notice(overlayOpen ? `창을 닫지 못했어요: ${e}` : `창을 띄우지 못했어요: ${e}`);
    } finally {
      opening = false;
    }
  }

  const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
</script>

<div
  class="portraits-page"
  class:dragging
  ondragenter={(e) => hasFiles(e) && !queue && (dragging = true)}
  ondragover={(e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
  }}
  ondragleave={(e) => {
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) dragging = false;
  }}
  ondrop={(e) => {
    e.preventDefault();
    dragging = false;
    if (!queue) upload(e.dataTransfer?.files);
  }}
  role="region"
  aria-label="스탠딩"
>
  <header>
    <span class="title"><Contact size={20} /> <span>스탠딩</span></span>
    <span class="muted sub">카드를 누르면 @키워드가 복사됩니다</span>
    <span class="spacer"></span>
    <button class="btn sm" onclick={() => fileInput?.click()} title="이미지 여러 장을 한꺼번에 올립니다 (끌어다 놓아도 됩니다)">
      <ImageUp size={14} /> 이미지 올리기
    </button>
    <Switch bind:checked={editing} size="sm" label="편집" />
    <CardSizeButtons bind:size={view.size} />
    <button
      class="btn sm"
      class:primary={!overlayOpen}
      class:overlay-on={overlayOpen}
      onclick={toggleOverlay}
      disabled={opening}
      aria-pressed={overlayOpen}
      title={overlayOpen ? "따로 띄운 스탠딩 창을 닫습니다" : "스탠딩만 작은 창으로 띄워 다른 창 위에 고정합니다 (한 번 더 누르면 닫힘)"}
    >
      {#if opening}<LoaderCircle size={14} class="spin" />{:else}<PictureInPicture2 size={14} />{/if}
      {overlayOpen ? "따로 띄운 창 닫기" : "따로 띄우기"}
    </button>
    <input bind:this={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onchange={(e) => (upload(e.currentTarget.files), (e.currentTarget.value = ""))} />
  </header>

  {#if portraits.error}<p class="error">{portraits.error}</p>{/if}
  {#if message}<p class="message">{message}</p>{/if}

  <div class="body">
    {#if !portraits.loaded}
      <p class="muted"><LoaderCircle size={14} class="spin" /> 불러오는 중</p>
    {:else if !portraits.characters.length}
      <div class="empty">
        <Contact size={28} />
        <p>캐릭터를 만들고 표정 이미지를 올려 두면, 카드를 눌러 <b>@키워드</b>를 바로 복사할 수 있어요.</p>
        <p class="muted">파일 이름이 카드 이름이 됩니다 (<code>웃음.png</code> → <code>@웃음</code>).</p>
        <button class="btn primary" onclick={addCharacter}><UserPlus size={15} /> 캐릭터 만들기</button>
      </div>
    {:else}
      {#if editing && current}
        <div class="character-edit">
          <label>
            <span class="muted">캐릭터 이름</span>
            <input
              class="input"
              bind:this={nameInput}
              value={current.name}
              spellcheck="false"
              aria-label="캐릭터 이름"
              oninput={(e) => portraits.renameCharacter(current, e.currentTarget.value)}
            />
          </label>
          <ConfirmButton
            variant="button"
            label="캐릭터 지우기"
            confirmLabel={current.portraits.length ? `한 번 더 눌러 지우기 (스탠딩 ${current.portraits.length}장)` : "한 번 더 눌러 지우기"}
            title="이 캐릭터와 스탠딩을 모두 지웁니다 (두 번 눌러야 지워집니다)"
            onconfirm={() => portraits.removeCharacter(current)}
          />
        </div>
      {/if}
      <PortraitBoard bind:characterId={view.characterId} size={view.size} {editing} sortable onrecrop={recrop}>
        {#snippet tabsEnd()}
          <button class="btn sm ghost add" onclick={addCharacter} title="캐릭터 추가" aria-label="캐릭터 추가"><UserPlus size={14} /> 캐릭터</button>
        {/snippet}
        {#snippet empty(character)}
          <button class="drop" onclick={() => fileInput?.click()}>
            <ImageUp size={24} />
            <span>「{character.name}」의 표정 이미지를 여기에 끌어다 놓거나 눌러서 고르세요</span>
            <span class="muted">여러 장을 한꺼번에 올릴 수 있어요</span>
          </button>
        {/snippet}
      </PortraitBoard>
    {/if}
  </div>

  {#if dragging}
    <div class="drop-overlay" aria-hidden="true">
      <ImageUp size={28} />
      <span>{current ? `「${current.name}」에 올리기` : "새 캐릭터에 올리기"}</span>
    </div>
  {/if}
</div>

{#if queue}
  <CropQueue items={queue.items} title={queue.title} onsave={queue.onsave} onclose={closeQueue} />
{/if}

<style>
  .portraits-page {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100vh;
    min-width: 0;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
  }

  .title {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 17px;
    font-weight: 700;
  }

  .title :global(svg) {
    color: var(--accent);
  }

  .sub {
    font-size: 12px;
  }

  .spacer {
    flex: 1;
  }

  .error,
  .message {
    margin: 8px 14px 0;
    font-size: 13px;
  }

  .error {
    color: var(--danger);
  }

  .message {
    color: var(--text-muted);
  }

  /* 따로 띄운 창이 열려 있을 때: 눌린 모양 */
  .overlay-on {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 0 14px 14px;
  }

  /* 위 여백은 안쪽 여백 대신 같이 넘어가는 빈 줄로: 안쪽 여백이면 붙어 있는 위 줄(캐릭터 고르기) 위로 카드가 비친다 */
  .body::before {
    content: "";
    display: block;
    height: 14px;
  }

  .character-edit {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 10px;
    margin-bottom: 12px;
  }

  .character-edit label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
  }

  .character-edit .input {
    width: 220px;
  }

  .add {
    height: 30px;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    max-width: 420px;
    margin: 60px auto;
    text-align: center;
    font-size: 14px;
  }

  .empty :global(svg) {
    color: var(--accent);
  }

  .empty p {
    margin: 0;
  }

  .empty .btn {
    margin-top: 10px;
  }

  .drop {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: 100%;
    padding: 40px 16px;
    border: 2px dashed var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface-2);
    color: var(--text);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  .drop:hover {
    border-color: var(--accent);
  }

  .drop :global(svg) {
    color: var(--accent);
  }

  .drop .muted {
    font-size: 12px;
  }

  .drop-overlay {
    position: absolute;
    inset: 8px;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 2px dashed var(--accent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--accent-soft) 85%, transparent);
    color: var(--accent);
    font-size: 15px;
    font-weight: 700;
    pointer-events: none;
  }
</style>
