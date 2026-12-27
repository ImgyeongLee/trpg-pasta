// 책갈피 (→ specs/016-bookmarks): 목록에 보일 글과 「Tab을 누른 채 ←/→」 단축키.
import type { Block } from "./types";

/** 이름이 없는 책갈피를 목록에서 알아볼 수 있게 그 줄의 첫머리를 보여준다 */
export function bookmarkExcerpt(block: Block): string {
  if (block.type === "image") return block.caption?.trim() || "그림";
  const title = block.type === "group" ? block.title?.trim() : "";
  return title || block.text.trim().split("\n")[0].slice(0, 80) || "(빈 줄)";
}

/** Esc 다음 이 시간(ms) 안의 Tab은 브라우저에 맡긴다: 키보드로 편집기를 벗어나는 길 */
const ESCAPE_WINDOW = 2000;

/**
 * Tab은 ⌘·Shift 같은 조합 키가 아니라서, 눌려 있는지를 직접 살핀다.
 * Tab만 누르면 아무 일도 하지 않는다.
 */
export class TabChord {
  #held = false;
  #escapedAt = -Infinity;

  constructor(readonly onjump: (step: 1 | -1) => void) {}

  /** 처리했으면 true (기본 동작도 막는다) */
  keydown(e: KeyboardEvent): boolean {
    if (e.key === "Escape") {
      this.#escapedAt = e.timeStamp;
      return false;
    }
    if (e.key === "Tab") {
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (!this.#held && e.timeStamp - this.#escapedAt < ESCAPE_WINDOW) return false;
      this.#held = true;
    } else {
      this.#escapedAt = -Infinity;
      if (!this.#held || (e.key !== "ArrowRight" && e.key !== "ArrowLeft") || e.isComposing) return false;
      this.onjump(e.key === "ArrowRight" ? 1 : -1);
    }
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  keyup = (e: KeyboardEvent) => {
    if (e.key === "Tab") this.#held = false;
  };

  release = () => {
    this.#held = false;
  };
}
