// BGM: 줄에 단 유튜브 영상을 모아 Norabox 가져오기 페이지 주소로 만든다 (→ specs/014).
// 앱은 Norabox와 통신하지 않는다. 넘길 내용은 주소의 `#` 뒤에 담아 브라우저로 열기만 하고, `#` 뒤는 어떤 서버로도 가지 않는다.

import type { Bgm, Section } from "./types";

/** Norabox 주소. 개발 빌드에서는 로컬에서 띄운 Norabox */
export const NORABOX_ORIGIN = import.meta.env.DEV ? "http://localhost:3000" : "https://norabox.app";
/** 가져오기 페이지 (capabilities/default.json의 opener 허용 주소와 같아야 한다) */
export const NORABOX_IMPORT_PATH = "/import/trpg-pasta";
/** 한 번에 보내는 곡 수 상한 (Norabox 한 번 가져오기 한도) */
export const MAX_BGM_SEND = 100;
/** 곡 메모 길이 (Norabox 곡 메모 한도) */
export const MAX_BGM_MEMO = 300;
/** 이보다 긴 주소는 기본 브라우저로 넘길 때 잘릴 수 있어 보내지 않는다 */
export const MAX_URL_LENGTH = 32_000;

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

/**
 * 유튜브 영상 링크(또는 영상 ID 11자)에서 영상 ID를 꺼낸다. 재생목록만 가리키는 링크·다른 사이트는 null.
 * watch?v=, youtu.be/, shorts/, embed/, live/ 를 받는다.
 */
export function parseVideoId(input: string): string | null {
  const text = input.trim();
  if (VIDEO_ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be" || host === "www.youtu.be") {
    id = url.pathname.split("/")[1] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    const [, first, second] = url.pathname.split("/");
    if (first === "watch") id = url.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live" || first === "v") id = second ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** 편집기에 보일 짧은 링크 */
export function shortLink(videoId: string): string {
  return `youtu.be/${videoId}`;
}

/** 세이브에서 읽은 BGM을 확인한다 (형식이 맞지 않으면 버림) */
export function readBgm(saved: unknown): Bgm | undefined {
  if (!Array.isArray(saved) || typeof saved[0] !== "string" || !VIDEO_ID.test(saved[0])) return undefined;
  const memo = typeof saved[1] === "string" && saved[1].trim() ? saved[1] : undefined;
  return { videoId: saved[0], ...(memo ? { memo } : {}) };
}

export interface BgmTrack {
  videoId: string;
  /** Norabox 곡 메모: 「집합 이름 · BGM 메모」 (메모가 없으면 집합 이름만) */
  memo: string;
}

/** 모든 집합의 BGM을 집합 순서 → 줄 순서로 모은다. 같은 곡이 여러 줄에 있으면 그대로 여러 번 (장면마다 메모가 다르므로). */
export function collectBgm(sections: Section[]): BgmTrack[] {
  const out: BgmTrack[] = [];
  for (const section of sections) {
    const label = section.label.trim();
    for (const block of section.blocks) {
      if (!block.bgm) continue;
      const memo = [label, block.bgm.memo?.trim()].filter(Boolean).join(" · ");
      out.push({ videoId: block.bgm.videoId, memo: memo.slice(0, MAX_BGM_MEMO) });
    }
  }
  return out;
}

/**
 * Norabox 가져오기 페이지 주소: `#v1.` 뒤에 `{ s: [[영상 ID, 곡 메모], …] }` JSON을 deflate-raw로 압축해 base64url로 담는다.
 * 넘기는 것은 영상과 곡 메모뿐이다 (시나리오 본문·작업 제목·캐릭터 이름은 넣지 않는다).
 */
export async function noraboxImportUrl(tracks: BgmTrack[]): Promise<string> {
  const json = JSON.stringify({ s: tracks.map((t) => [t.videoId, t.memo]) });
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return `${NORABOX_ORIGIN}${NORABOX_IMPORT_PATH}#v1.${base64url(bytes)}`;
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  // 큰 배열을 한 번에 펼치면 호출 스택이 넘칠 수 있어 나눠서 바꾼다.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
