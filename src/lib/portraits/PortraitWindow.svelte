<script lang="ts">
  // 따로 띄운 스탠딩 창 (→ 015 FR-040~043): 폴더·캐릭터 전환·카드 복사·카드 크기만. 늘 위에 고정(핀으로 끔), 자리·크기 기억.
  // 목록은 읽기만 하고, 본 창이 저장할 때 보내는 알림을 받아 다시 읽는다.
  import { listen } from "@tauri-apps/api/event";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { Contact, Pin, PinOff } from "$lib/icons";
  import Select from "$lib/ui/Select.svelte";
  import CardSizeButtons from "./CardSizeButtons.svelte";
  import PortraitBoard from "./PortraitBoard.svelte";
  import { CHANGED_EVENT, portraits } from "./state.svelte";
  import { portraitView } from "./view.svelte";

  const view = portraitView("overlay");
  portraits.load(false);

  const folder = $derived(portraits.folder(view.folderId) ?? portraits.folders[0]);
  const folderOptions = $derived(portraits.folders.map((f) => ({ value: f.id, label: f.name || "이름 없는 폴더", hint: `캐릭터 ${f.characters.length}명` })));

  // 고른 폴더가 지워졌거나 처음이면 첫 폴더를 고른다.
  $effect(() => {
    if (portraits.loaded && folder && folder.id !== view.folderId) view.folderId = folder.id;
  });

  // 본 창에서 고친 내용을 바로 반영한다.
  $effect(() => {
    let unlisten: (() => void) | undefined;
    let gone = false;
    listen(CHANGED_EVENT, () => portraits.reload())
      .then((u) => (gone ? u() : (unlisten = u)))
      .catch(() => {});
    return () => {
      gone = true;
      unlisten?.();
    };
  });

  // 늘 위에 고정
  $effect(() => {
    getCurrentWindow()
      .setAlwaysOnTop(view.pinned)
      .catch(() => {});
  });

  // 창을 옮기거나 크기를 바꾸면 자리를 기억한다 (다음에 같은 자리에 열리게). 논리 픽셀로.
  $effect(() => {
    const win = getCurrentWindow();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const remember = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const scale = await win.scaleFactor();
          const pos = (await win.outerPosition()).toLogical(scale);
          const size = (await win.innerSize()).toLogical(scale);
          Object.assign(view, { x: Math.round(pos.x), y: Math.round(pos.y), width: Math.round(size.width), height: Math.round(size.height) });
        } catch {
          // 데스크탑 앱이 아닐 때(브라우저)는 넘어간다
        }
      }, 400);
    };
    const offs: Promise<() => void>[] = [win.onMoved(remember), win.onResized(remember)];
    return () => {
      clearTimeout(timer);
      for (const off of offs) off.then((f) => f()).catch(() => {});
    };
  });

  // 본 창에서 테마를 바꾸면 따라간다 (같은 저장소를 쓰므로 storage 이벤트가 온다).
  function applyTheme() {
    try {
      const theme = JSON.parse(localStorage.getItem("trpg.layout") || "{}").theme;
      if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
      else delete document.documentElement.dataset.theme;
    } catch {
      // 설정을 못 읽으면 OS 설정을 따른다
    }
  }
  applyTheme();
</script>

<svelte:window onstorage={(e) => e.key === "trpg.layout" && applyTheme()} ondragover={(e) => e.preventDefault()} ondrop={(e) => e.preventDefault()} />

{#snippet folderPick()}
  {#if folder && portraits.folders.length > 1}
    <span class="folder-pick">
      <Select value={folder.id} options={folderOptions} label="폴더" size="sm" searchAt={8} onchange={(id) => (view.folderId = id)} />
    </span>
  {/if}
{/snippet}

{#snippet tools()}
  <span class="tools">
    <CardSizeButtons bind:size={view.size} />
    <button
      class="icon-btn pin"
      class:on={view.pinned}
      onclick={() => (view.pinned = !view.pinned)}
      title={view.pinned ? "위에 고정 해제" : "위에 고정 (다른 창을 눌러도 가려지지 않음)"}
      aria-pressed={view.pinned}
    >
      {#if view.pinned}<Pin size={16} />{:else}<PinOff size={16} />{/if}
    </button>
  </span>
{/snippet}

<div class="portrait-window">
  {#if !portraits.loaded}
    <p class="muted center">불러오는 중</p>
  {:else if portraits.error}
    <p class="center error">{portraits.error}</p>
  {:else if !folder?.characters.length}
    <div class="bar">{@render folderPick()}{@render tools()}</div>
    <div class="center empty">
      <Contact size={24} />
      <p>{portraits.folders.length > 1 ? `「${folder?.name}」 폴더가 비어 있어요. ` : ""}본 창의 「스탠딩」 페이지에서 캐릭터와 표정 이미지를 올려 주세요.</p>
    </div>
  {:else}
    <PortraitBoard characters={folder.characters} bind:characterId={view.characterId} size={view.size} compact lead={folderPick} tabsEnd={tools}>
      {#snippet empty(character)}
        <p class="muted center">「{character.name}」에는 아직 스탠딩이 없어요. 본 창에서 올려 주세요.</p>
      {/snippet}
    </PortraitBoard>
  {/if}
</div>

<style>
  /* 카드 한 장(이미지 + 이름)이 창 높이 안에 보이게: 위 줄·여백·이름 줄을 뺀 높이까지만 */
  .portrait-window {
    --board-bg: var(--bg);
    --max-card: calc(100vh - 96px);
    height: 100vh;
    overflow: auto;
    padding: 0 10px 10px;
    background: var(--bg);
  }

  /* 위 여백은 같이 넘어가는 빈 줄로 (안쪽 여백이면 위 줄 위로 카드가 비친다) */
  .portrait-window::before {
    content: "";
    display: block;
    height: 8px;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 8px;
  }

  /* 폴더·캐릭터 두 드롭다운이 좁은 창에 함께 들어가게 */
  .folder-pick {
    display: flex;
    flex: 0 1 auto;
    min-width: 0;
    max-width: 45%;
  }

  .folder-pick > :global(.trigger) {
    min-width: 0;
    max-width: 100%;
  }

  .error {
    color: var(--danger);
  }

  .tools {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: auto;
  }

  .pin.on {
    color: var(--accent);
  }

  .center {
    margin: 40px 12px;
    text-align: center;
    font-size: 13px;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .empty :global(svg) {
    color: var(--accent);
  }

  .empty p {
    margin: 0;
  }
</style>
