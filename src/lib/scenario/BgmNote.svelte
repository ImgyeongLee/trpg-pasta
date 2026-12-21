<script lang="ts">
  // 줄·카드 아래 BGM 칸: 메모와 짧은 링크. GM 전용이라 복사되지 않는다 (편집기 줄 아래 칸은 decorations.ts의 BgmWidget).
  import { Music } from "$lib/icons";
  import { shortLink } from "./bgm";
  import type { Bgm } from "./types";

  let { bgm, inset = "0 10px 8px" }: { bgm: Bgm; inset?: string } = $props();
</script>

<div class="bgm" style:margin={inset} title="BGM — 복사되지 않습니다">
  <Music size={12} />
  <b>BGM</b>
  <span>{bgm.memo ?? ""}</span>
  <small>{shortLink(bgm.videoId)}</small>
</div>

<style>
  .bgm {
    display: flex;
    gap: 6px;
    align-items: baseline;
    padding: 3px 8px;
    border-left: 3px solid var(--accent);
    border-radius: 0 6px 6px 0;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    /* 복사 페이지에서 드래그로 섞여 복사되지 않게 */
    user-select: none;
    -webkit-user-select: none;
    cursor: default;
  }

  .bgm :global(svg) {
    flex-shrink: 0;
    align-self: center;
  }

  b {
    font-size: 11px;
    font-weight: 700;
  }

  span {
    min-width: 0;
    color: var(--text);
    opacity: 0.85;
    white-space: pre-wrap;
  }

  small {
    margin-left: auto;
    color: var(--text-muted);
    font-size: 11px;
    white-space: nowrap;
  }
</style>
