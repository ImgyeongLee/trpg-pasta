<script lang="ts">
  // 따로 띄운 스탠딩 창 (→ 015 FR-040~043): 캐릭터 전환·카드 복사·카드 크기만. 늘 위에 고정(핀으로 끔), 자리·크기 기억.
  // 목록은 읽기만 하고, 본 창이 저장할 때 보내는 알림을 받아 다시 읽는다.
  import { listen } from "@tauri-apps/api/event";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { Contact, Pin, PinOff } from "$lib/icons";
  import CardSizeButtons from "./CardSizeButtons.svelte";
  import PortraitBoard from "./PortraitBoard.svelte";
  import { CHANGED_EVENT, portraits } from "./state.svelte";
  import { portraitView } from "./view.svelte";

  const view = portraitView("overlay");
  portraits.load(false);

  // 본 창에서 고친 내용을 바로 반영한다.
  $effect(() => {
    let unlisten: (() => void) | undefined;
    listen(CHANGED_EVENT, () => portraits.reload())
      .then((u) => (unlisten = u))
      .catch(() => {});
    return () => unlisten?.();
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

<div class="portrait-window">
  {#if !portraits.loaded}
    <p class="muted center">불러오는 중</p>
  {:else if !portraits.characters.length}
    <div class="center empty">
      <Contact size={24} />
      <p>본 창의 「스탠딩」 페이지에서 캐릭터와 표정 이미지를 올려 주세요.</p>
    </div>
  {:else}
    <PortraitBoard bind:characterId={view.characterId} size={view.size} compact>
      {#snippet tabsEnd()}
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
