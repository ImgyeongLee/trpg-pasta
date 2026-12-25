<script lang="ts">
  // 정사각형 자르기 칸. 칸을 끌면 옮기고, 모서리를 끌면 크기가 바뀐다 (늘 정사각형).
  // 칸 밖을 누르면 칸이 그곳으로 옮겨 간다. 휠·+/-로 크기, 화살표로 옮기기. 칸 밖은 어둡게 보인다.
  import { clampCrop, type CropRect } from "./crop";

  let {
    src,
    width,
    height,
    rect = $bindable(),
    maxWidth = 520,
    maxHeight = 420,
  }: {
    src: string;
    /** 원본 이미지 크기 (픽셀) */
    width: number;
    height: number;
    rect: CropRect;
    maxWidth?: number;
    maxHeight?: number;
  } = $props();

  /** 화면 픽셀 / 이미지 픽셀 */
  const scale = $derived(Math.min(maxWidth / width, maxHeight / height));

  type Mode = "move" | "nw" | "ne" | "sw" | "se";
  let drag: { mode: Mode; x: number; y: number; start: CropRect } | null = null;

  function begin(e: PointerEvent, mode: Mode) {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag = { mode, x: e.clientX, y: e.clientY, start: { ...rect } };
  }

  /** 칸 밖을 누르면 그 자리를 가운데로 옮기고 바로 끌 수 있게 한다. */
  function jump(e: PointerEvent) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = (e.clientX - box.left) / scale;
    const cy = (e.clientY - box.top) / scale;
    rect = clampCrop({ x: cx - rect.size / 2, y: cy - rect.size / 2, size: rect.size }, width, height);
    begin(e, "move");
  }

  function move(e: PointerEvent) {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / scale;
    const dy = (e.clientY - drag.y) / scale;
    const s = drag.start;
    if (drag.mode === "move") {
      rect = clampCrop({ x: s.x + dx, y: s.y + dy, size: s.size }, width, height);
      return;
    }
    // 끄는 모서리의 맞은편 모서리를 고정하고 정사각형으로 키우거나 줄인다.
    const right = s.x + s.size;
    const bottom = s.y + s.size;
    let size: number;
    let limit: number;
    switch (drag.mode) {
      case "se":
        size = s.size + Math.max(dx, dy);
        limit = Math.min(width - s.x, height - s.y);
        size = Math.max(16, Math.min(size, limit));
        rect = { x: s.x, y: s.y, size };
        break;
      case "nw":
        size = s.size + Math.max(-dx, -dy);
        limit = Math.min(right, bottom);
        size = Math.max(16, Math.min(size, limit));
        rect = { x: right - size, y: bottom - size, size };
        break;
      case "ne":
        size = s.size + Math.max(dx, -dy);
        limit = Math.min(width - s.x, bottom);
        size = Math.max(16, Math.min(size, limit));
        rect = { x: s.x, y: bottom - size, size };
        break;
      case "sw":
        size = s.size + Math.max(-dx, dy);
        limit = Math.min(right, height - s.y);
        size = Math.max(16, Math.min(size, limit));
        rect = { x: right - size, y: s.y, size };
        break;
    }
  }

  /** 가운데를 그대로 두고 크기를 바꾼다. */
  function resizeBy(factor: number) {
    const size = Math.max(16, Math.min(rect.size * factor, width, height));
    const cx = rect.x + rect.size / 2;
    const cy = rect.y + rect.size / 2;
    rect = clampCrop({ x: cx - size / 2, y: cy - size / 2, size }, width, height);
  }

  function onwheel(e: WheelEvent) {
    e.preventDefault();
    resizeBy(e.deltaY > 0 ? 1.05 : 1 / 1.05);
  }

  function onkeydown(e: KeyboardEvent) {
    const step = (e.shiftKey ? 20 : 4) / scale;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      const [dx, dy] = moves[e.key];
      rect = clampCrop({ x: rect.x + dx, y: rect.y + dy, size: rect.size }, width, height);
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      resizeBy(1.08);
    } else if (e.key === "-") {
      e.preventDefault();
      resizeBy(1 / 1.08);
    }
  }
</script>

<div
  class="stage"
  style:width="{width * scale}px"
  style:height="{height * scale}px"
  onpointerdown={jump}
  onpointermove={move}
  onpointerup={() => (drag = null)}
  onpointercancel={() => (drag = null)}
  {onwheel}
  role="presentation"
>
  <img {src} alt="" draggable="false" />
  <div
    class="rect"
    style:left="{rect.x * scale}px"
    style:top="{rect.y * scale}px"
    style:width="{rect.size * scale}px"
    style:height="{rect.size * scale}px"
    onpointerdown={(e) => begin(e, "move")}
    {onkeydown}
    tabindex="0"
    role="button"
    aria-roledescription="자르기 칸"
    aria-label="자르기 칸 (화살표로 옮기기, +/-로 크기)"
  >
    {#each ["nw", "ne", "sw", "se"] as const as corner (corner)}
      <span class="handle {corner}" onpointerdown={(e) => begin(e, corner)} role="presentation"></span>
    {/each}
  </div>
</div>

<style>
  .stage {
    position: relative;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background:
      repeating-conic-gradient(var(--surface-3) 0% 25%, var(--surface) 0% 50%) 50% / 16px 16px;
    cursor: crosshair;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  /* 칸 밖은 어둡게: 칸의 큰 그림자로 덮는다 */
  .rect {
    position: absolute;
    border: 2px solid var(--accent);
    box-shadow: 0 0 0 9999px rgb(0 0 0 / 50%);
    cursor: move;
  }

  .rect:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .handle {
    position: absolute;
    width: 14px;
    height: 14px;
    border: 2px solid var(--surface);
    border-radius: 3px;
    background: var(--accent);
  }

  .nw {
    top: -8px;
    left: -8px;
    cursor: nwse-resize;
  }

  .ne {
    top: -8px;
    right: -8px;
    cursor: nesw-resize;
  }

  .sw {
    bottom: -8px;
    left: -8px;
    cursor: nesw-resize;
  }

  .se {
    right: -8px;
    bottom: -8px;
    cursor: nwse-resize;
  }
</style>
