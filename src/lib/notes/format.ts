// GM 메모 서식: 글자색·형광펜 팔레트, HTML 정리, 미리보기 글, 세이브 변환 (scenario를 모르는 순수 모듈).

import type { GmNote, SavedNote } from "./types";

// ── 글자색·형광펜 ──
// 팔레트의 라이트 색 hex가 「색 이름」이다. 다크 모드에서는 app.css 토큰으로 읽히는 색을 입힌다 (RichEditor의 CSS).

export const TEXT_COLORS = [
  { id: "red", label: "빨강", hex: "#c2413b" },
  { id: "orange", label: "주황", hex: "#c26a00" },
  { id: "green", label: "초록", hex: "#2f8a57" },
  { id: "blue", label: "파랑", hex: "#1f63a8" },
  { id: "purple", label: "보라", hex: "#7a4fc2" },
  { id: "gray", label: "회색", hex: "#8a8478" },
] as const;

export const HIGHLIGHTS = [
  { id: "yellow", label: "노랑", hex: "#fff2a8", rgb: "rgb(255, 242, 168)" },
  { id: "green", label: "연두", hex: "#d4f5dc", rgb: "rgb(212, 245, 220)" },
  { id: "pink", label: "분홍", hex: "#fde0ea", rgb: "rgb(253, 224, 234)" },
  { id: "blue", label: "하늘", hex: "#dbeafe", rgb: "rgb(219, 234, 254)" },
] as const;

const TEXT_HEX = new Set<string>(TEXT_COLORS.map((c) => c.hex));
const HIGHLIGHT_RGB = new Set<string>(HIGHLIGHTS.map((h) => h.rgb));

/** 메모 카드 색 (스티커 메모처럼 띠·옅은 바탕). 태그 색과 같은 견본 중에서 */
export const NOTE_COLORS = [
  { id: "yellow", label: "노랑", hex: "#e2b100" },
  { id: "green", label: "연두", hex: "#78c43a" },
  { id: "blue", label: "파랑", hex: "#3d8bfd" },
  { id: "pink", label: "분홍", hex: "#ee6fa0" },
  { id: "purple", label: "보라", hex: "#9b7be0" },
  { id: "gray", label: "회색", hex: "#8a939b" },
] as const;

export const DEFAULT_NOTE_COLOR = "yellow";

export const noteColor = (id: string | undefined) => (NOTE_COLORS.find((c) => c.id === id) ?? NOTE_COLORS[0]).hex;

// ── HTML 정리: 편집기가 만드는 서식만 남기고 나머지는 벗겨 글만 남긴다 ──

const KEEP = new Set(["B", "STRONG", "I", "EM", "U", "S", "STRIKE", "BR", "DIV", "P", "FONT", "SPAN"]);

export function sanitize(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild as HTMLElement;
  const clean = (el: Element) => {
    for (const child of [...el.children]) {
      clean(child);
      if (!KEEP.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        continue;
      }
      const color = child.tagName === "FONT" ? child.getAttribute("color")?.toLowerCase() : null;
      const bg = child.tagName === "SPAN" ? (child as HTMLElement).style.backgroundColor : "";
      for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
      if (child.tagName === "FONT") {
        if (color && TEXT_HEX.has(color)) child.setAttribute("color", color);
        else child.replaceWith(...child.childNodes);
      } else if (child.tagName === "SPAN") {
        if (HIGHLIGHT_RGB.has(bg)) (child as HTMLElement).style.backgroundColor = bg;
        else child.replaceWith(...child.childNodes);
      }
    }
  };
  clean(root);
  return root.innerHTML;
}

/** 목록·카드에 보일 본문 글 (서식 없이) */
export function plainText(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html.replace(/<(br|\/div|\/p)\b[^>]*>/gi, "\n$&"), "text/html");
  return (doc.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

// ── 세이브 변환 ──

export function packNotes(notes: GmNote[]): SavedNote[] {
  return notes.map((n) => ({ i: n.id, t: n.title, h: n.html, u: n.updatedAt, ...(n.color && n.color !== DEFAULT_NOTE_COLOR ? { c: n.color } : {}) }));
}

export function unpackNotes(saved: SavedNote[] | undefined): GmNote[] {
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((n) => n && typeof n.i === "string")
    .map((n) => ({
      id: n.i,
      title: typeof n.t === "string" ? n.t : "",
      html: sanitize(typeof n.h === "string" ? n.h : ""),
      updatedAt: Number(n.u) || 0,
      ...(NOTE_COLORS.some((c) => c.id === n.c) ? { color: n.c } : {}),
    }));
}
