<script lang="ts">
  // 「브금방 만들기」: 모든 집합의 BGM을 순서대로 모아 Norabox 가져오기 페이지를 기본 브라우저로 연다 (→ specs/014).
  // 앱은 Norabox와 통신하지 않는다. 넘기는 내용(영상·곡 메모)은 주소의 `#` 뒤에만 담긴다.
  import { openUrl } from "@tauri-apps/plugin-opener";
  import { LoaderCircle, Music } from "$lib/icons";
  import { dialog } from "$lib/ui/dialog.svelte";
  import { collectBgm, MAX_BGM_SEND, MAX_URL_LENGTH, noraboxImportUrl } from "./bgm";
  import { scenario } from "./state.svelte";

  const tracks = $derived(collectBgm(scenario.sections));
  let busy = $state(false);

  const OK = [{ id: "ok", label: "확인", variant: "primary" as const }];

  async function start() {
    if (busy) return;
    if (!tracks.length) {
      await dialog.ask({ title: "BGM이 없어요", message: "줄에 BGM을 달면 그 BGM들로 Norabox 방을 만들 수 있어요. (현재 줄 막대의 「BGM」)", actions: OK });
      return;
    }
    if (tracks.length > MAX_BGM_SEND) {
      await dialog.ask({
        title: "BGM이 너무 많아요",
        message: `한 번에 ${MAX_BGM_SEND}곡까지 보낼 수 있어요. 지금 ${tracks.length}곡이라 ${tracks.length - MAX_BGM_SEND}곡을 줄여 주세요.`,
        actions: OK,
      });
      return;
    }
    const answer = await dialog.ask({
      title: `BGM ${tracks.length}곡으로 브금방 만들기`,
      message:
        "브라우저에서 Norabox가 열려요. 넘어가는 것은 BGM의 유튜브 영상과 곡 메모(집합 이름 · 메모)뿐이고, 시나리오 본문·제목·캐릭터 이름은 넘어가지 않아요. 방은 Norabox에 로그인한 뒤 이름과 테마를 정해 만들어요.",
      actions: [
        { id: "cancel", label: "취소" },
        { id: "open", label: "브라우저에서 열기", variant: "primary" },
      ],
    });
    if (answer !== "open") return;
    busy = true;
    try {
      const url = await noraboxImportUrl(tracks);
      if (url.length > MAX_URL_LENGTH) {
        await dialog.ask({ title: "BGM 메모가 너무 길어요", message: "한 번에 넘길 수 있는 양을 넘었어요. BGM 메모를 줄이거나 곡 수를 줄여 주세요.", actions: OK });
        return;
      }
      await openUrl(url);
    } catch (e) {
      await dialog.ask({ title: "Norabox를 열지 못했어요", message: String(e), actions: OK });
    } finally {
      busy = false;
    }
  }
</script>

<button
  class="btn sm"
  class:off={!tracks.length}
  onclick={start}
  aria-disabled={!tracks.length || busy}
  title={tracks.length ? `BGM ${tracks.length}곡으로 Norabox에 브금방 만들기 (브라우저에서 열림)` : "줄에 BGM을 달면 방을 만들 수 있어요"}
>
  {#if busy}<LoaderCircle size={14} class="spin" />{:else}<Music size={14} />{/if}
  브금방 만들기
</button>

<style>
  /* BGM이 없을 때: 흐리게 두되 눌러서 안내를 볼 수 있게 (비활성 버튼은 안내 풍선이 안 뜨는 환경이 있다) */
  .off {
    opacity: 0.5;
  }
</style>
