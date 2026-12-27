# 016 · 책갈피 — 계획

- **스펙**: [spec.md](spec.md) (집합 복제·순서 바꾸기는 [002](../002-scenario-editor/spec.md) FR-055·056)
- **최근 수정**: 2026-12-27

## 요약

책갈피는 줄(블록)에 붙는 값이다. 메모·BGM처럼 블록 id를 따라다니므로 글자를 고치거나 줄을 옮겨도 남고, 지웠다 되돌리면 돌아온다.
편집기는 줄 번호 왼쪽에 거터를 하나 더 두고, 목록과 Tab+←/→는 편집기와 복사 페이지가 같은 부품을 쓴다.
집합 복제·순서 바꾸기는 `ScenarioState`의 집합 조작에 더한다.

## 헌법 점검

| 원칙 | 확인 |
| --- | --- |
| 이모지 없음, Lucide 아이콘 | `Bookmark` 추가 (편집기 안은 `editor/icons.ts`) |
| 초록 토큰, 라이트·다크 | `--accent` 계열만 |
| 자체 컨트롤, 지우기 | 목록의 빼기는 `ConfirmButton`, 거터에서 뺀 것은 「집합 되돌리기」로 돌아옴 |
| 성능 | 거터는 보이는 줄만 그림. 목록은 지금 집합의 블록만 훑음 |
| 세이브 경량·호환 | 블록에 `bk` 키 하나, 없으면 책갈피 없음. 변환 규칙 필요 없음 |
| 의존성 | 새로 넣는 것 없음 |

## 바꿀 곳

| 파일 / 모듈 | 바꾸는 내용 |
| --- | --- |
| `scenario/types.ts` | `Bookmark { name? }`, `BlockState.bookmark`, `SavedBlock.bk` |
| `scenario/state.svelte.ts` | `duplicateSection`·`moveSection`, `toggleBookmark`·`renameBookmark`·`bookmarks`, 묶기·풀기·합치기 때 옮기기, 되돌리기 기록 `order`·`bookmark` |
| `scenario/bookmarks.ts` (새) | 목록에 보일 글, Tab을 누르고 있는지 살피는 `TabChord` |
| `scenario/BookmarkMenu.svelte` (새) | 책갈피 드롭다운 (편집기·복사 페이지 공용) |
| `scenario/editor/*` | 책갈피 거터, 줄 끝 이름, Tab 단축키, 줄 합치기 때 옮기기 |
| `scenario/SectionList.svelte` | 복제 단추, 끌어다 놓기 |
| `scenario/CopyRow.svelte`, `play/ScenarioCopyPanel.svelte` | 카드에 책갈피 표시, 목록, Tab 단축키 |

## 데이터 모델·세이브 형식

- `bk`: 이름 없는 책갈피는 `1`, 있으면 이름 글자. 없으면 책갈피 없음.
- 집합 순서는 `sections` 배열 순서 그대로. 조사 맵의 연결은 저장할 때 [집합 번호, 블록 번호]로 다시 계산하므로 순서를 바꿔도 맞다.

## 정한 것

- **Tab은 조합 키가 아니다.** 그래서 keydown/keyup으로 눌려 있는지 직접 살핀다. 창이 포커스를 잃으면 푼다.
- 그룹 카드의 글자 칸 안에서도 Tab+←/→가 되게 편집기 바깥 상자에서 캡처 단계로 듣는다.
- 복사 페이지는 지금 집합에 책갈피가 있고, 입력 칸·버튼에 포커스가 없을 때만 Tab을 가로챈다 (키보드로 버튼을 오가는 것을 막지 않게).
- 집합 끌어다 놓기는 스탠딩(015)과 같은 방식: 창 전체에서 포인터 듣기, 다른 줄이 실시간으로 비켜 줌, 가장자리 자동 스크롤, Esc 취소.

## 검증 계획

- 자동: `npm run check`. Rust는 바꾸지 않는다.
- 화면(Playwright + WebKit, 라이트·다크): 016 AC-001~006, 002 AC-008·009, 책갈피 없는 예전 세이브 열기. 시스템 WebKit으로 거터·목록 배치 확인.
