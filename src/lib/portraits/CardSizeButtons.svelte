<script lang="ts">
  // 카드 크기 작게·보통·크게 (→ 015 FR-032)
  import { ZoomIn, ZoomOut } from "$lib/icons";
  import type { CardSize } from "./types";

  let { size = $bindable() }: { size: CardSize } = $props();
  const ORDER: CardSize[] = ["sm", "md", "lg"];
  const LABEL: Record<CardSize, string> = { sm: "작게", md: "보통", lg: "크게" };
  const at = $derived(ORDER.indexOf(size));
</script>

<span class="sizes" role="group" aria-label="카드 크기, 지금 {LABEL[size]}">
  <button class="icon-btn" onclick={() => (size = ORDER[at - 1])} disabled={at <= 0} title="카드 작게" aria-label="카드 작게"><ZoomOut size={16} /></button>
  <button class="icon-btn" onclick={() => (size = ORDER[at + 1])} disabled={at >= ORDER.length - 1} title="카드 크게" aria-label="카드 크게"><ZoomIn size={16} /></button>
</span>

<style>
  .sizes {
    display: inline-flex;
    gap: 2px;
  }
</style>
