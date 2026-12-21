# 013 · GM 메모 — 계획

- **스펙**: [spec.md](spec.md)
- **최근 수정**: 2026-12-20

## 개요

새 라이브러리 없이 `contenteditable` + `document.execCommand`(WKWebView 지원)로 서식 있는 편집기를 만든다 (헌법 3·5).
메모는 `ScenarioState.notes`에 붙여 리셋·세이브·되살리기를 시나리오와 함께 처리한다.
목록/카드 + 편집기 한 덩어리(`NotesBoard`)를 「메모」 페이지와 복사 페이지(시나리오 패널 「메모」)에서 같이 쓴다.

## 데이터 모델

```ts
GmNote { id: string; title: string; html: string; updatedAt: number }   // src/lib/notes/types.ts
SavedNote { i, t, h, u }                                                 // SaveFile.notes? (없으면 메모 없음)
```

- 열어 둔 메모: `noteView = $state({ openId, scroll: Record<id, number> })` (모듈 상태, 실행 중만).
- 보기(카드형/목록형): `layout.notesView` (저장).

## 서식 (theme-aware)

- 굵게·기울임·밑줄·취소선·서식 지우기: `execCommand("bold"|"italic"|"underline"|"strikeThrough"|"removeFormat")`.
- 글자색: `styleWithCSS=false`로 `foreColor` → `<font color="#xxxxxx">`. 팔레트의 **라이트 색 hex가 색 이름 역할**을 하고,
  CSS `font[color="#…" i] { color: var(--note-…) }`로 테마에 맞는 색을 입힌다 (다크에서도 읽힘).
- 형광펜: `hiliteColor` → `style="background-color: rgb(…)"`. CSS `[style*="background-color: rgb(…)"]`로 테마 색을 덮는다. 「없음」은 `transparent`.
- 붙여넣기: 기본 동작을 막고 `insertText`로 글만 넣는다.
- 단축키 ⌘B/I/U는 직접 처리(조합 중이면 무시).
- 저장·되살리기 때 HTML을 정리(`sanitize`): 허용 태그 `B STRONG I EM U S STRIKE FONT(color: 팔레트만) SPAN(style: 팔레트 배경만) BR DIV P`, 나머지는 벗기고 글만 남긴다.

## 파일

| 파일 | 할 일 |
| --- | --- |
| `src/lib/notes/types.ts` | 타입 |
| `src/lib/notes/notes.svelte.ts` | 메모 추가·지우기·열기, `noteView`, 팔레트, `sanitize`, 미리보기 글, 세이브 변환 |
| `src/lib/notes/RichEditor.svelte` | 서식 도구 막대 + `contenteditable`. 바깥(다른 화면)에서 바뀐 내용은 포커스가 없을 때만 다시 그린다 |
| `src/lib/notes/NotesBoard.svelte` | 목록형/카드형 + 열린 메모 편집기(제목·본문·지우기·「목록」) |
| `src/lib/notes/NotesPage.svelte` | 「메모」 페이지 (머리 + `NotesBoard`) |
| `src/routes/+page.svelte` | 왼쪽 메뉴 「메모」. 다른 페이지에 다녀와도 그대로이도록 시나리오 준비처럼 숨기기만 한다 |
| `src/lib/play/ViewToggle.svelte`, `CopyPage.svelte` | 「문장 / 조사 맵 / 메모」, `layout.copyView`에 `notes` |
| `src/lib/scenario/state.svelte.ts`, `types.ts` | `notes`, reset·serialize·restore |
| `src/lib/scenario/ScenarioPrep.svelte` | 저장 안 된 변경 감지에 `notes` |
| `src/app.css` | 메모 글자색·형광펜 토큰 (라이트·다크) |

## 헌법 점검

- 자동 저장 없음: 메모도 시나리오 세이브(⌘S)로. 저장 안 하고 닫으면 기존 경고가 잡는다.
- 지우기 두 번 누르기, Lucide, 초록 포인트, 자체 컨트롤. 새 의존성 없음.
- 예전 세이브 호환: `notes`가 없으면 빈 목록.
