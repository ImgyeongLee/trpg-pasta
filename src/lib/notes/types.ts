// GM 메모: GM 혼자 보는 서식 있는 메모 (시나리오마다, 세이브에 함께). (→ specs/013-gm-notes)

export interface GmNote {
  id: string;
  title: string;
  /** 서식 있는 본문 (정리된 HTML: 굵게·기울임·밑줄·취소선·글자색·형광펜·줄바꿈만) */
  html: string;
  /** 마지막으로 고친 때 (ms) */
  updatedAt: number;
  /** 카드 색 (NOTE_COLORS의 id, 없으면 노랑) */
  color?: string;
}

/** 세이브 형식: i id, t 제목, h 본문 HTML, u 고친 때, c 색 (노랑이면 생략) */
export interface SavedNote {
  i: string;
  t: string;
  h: string;
  u: number;
  c?: string;
}
