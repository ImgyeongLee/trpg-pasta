# 012 · 조사 맵 — 계획

- **스펙**: [spec.md](spec.md)
- **최근 수정**: 2026-12-03

## 개요

새 라이브러리 없이 Svelte + SVG로 그린다 (헌법 3·5: 시작 시간·의존성 늘리지 않음). 맵은 `ScenarioState`에 붙여
리셋·세이브·되살리기를 시나리오와 함께 처리한다. 화면은 「맵 그리기(캔버스)」와 「점 내용 패널」 두 조각으로 나눠
「조사 맵」 페이지(편집/진행)와 복사 페이지(진행)에서 같이 쓴다.

## 데이터 모델 (`src/lib/map/types.ts`)

```ts
MapContent { text: string; block?: number }        // block: 연결한 시나리오 블록 id(실행 중). text는 직접 쓴 글, 연결이면 연결할 때의 사본
MapCheck   { id: string; skill: string; success: MapContent; failure: MapContent }
MapNode    { id: string; kind: "place" | "object"; name: string; x: number; y: number; description: MapContent; checks: MapCheck[] }
MapEdge    { id: string; from: string; to: string }  // 방향 없음
InvMap     { id: string; name: string; nodes: MapNode[]; edges: MapEdge[] }
```

- 내용 글: `block`이 있고 그 블록이 살아 있으면 `scenario.finalText(블록)`(치환 포함), 아니면 `text`(치환 포함). 블록이 사라졌으면 「연결 끊김」.
- 조사 표시: `scenario.mapUsed: SvelteSet<string>` (`노드id:desc`, `판정id:cmd|ok|ng`), 실행 중만.

## 세이브 형식 (`SaveFile.maps?`, version 1 그대로)

```ts
SavedMap { i, n, nodes: [{ i, k: "p"|"o", n, x, y, d: SavedContent, c?: [{ i, s, ok, ng }] }], e: [[from, to]] }
SavedContent { x?: string; b?: [집합 번호, 블록 번호] }   // 빈 값은 생략
```

- 블록 연결은 저장할 때 블록 id → (집합 번호, 블록 번호)로, 열 때 거꾸로 바꾼다 (블록 id는 실행 중에만 있으므로).
- `maps`가 없는 예전 세이브는 빈 맵 목록으로 연다 (호환 규칙 추가 불필요, architecture.md에 기록).

## 파일

| 파일 | 할 일 |
| --- | --- |
| `src/lib/map/types.ts` | 위 타입, 저장 형식 타입 |
| `src/lib/map/maps.svelte.ts` | 맵·점·선·판정 추가/수정/삭제, 내용 글 구하기(`contentText`), 판정 명령 만들기(`checkCommand`), 조사 표시, 판정 형식 매크로 찾기, 세이브 변환(`packMaps`/`unpackMaps`) |
| `src/lib/map/layout.ts` | 자동 정렬(순수 함수): 장소를 장소끼리의 선 순서(BFS)로 가로로, 각 장소에 이어진 조사 대상을 그 아래 세로로, 어디에도 안 이어진 대상은 맨 아래 줄 |
| `src/lib/map/MapCanvas.svelte` | SVG 선 + HTML 점. 끌어서 이동(빈 곳)·휠(⌘/Ctrl+휠, 트랙패드 핀치) 확대·「전체 보기」. 편집이면 점 끌기, 「선 잇기」 모드 |
| `src/lib/map/ContentCard.svelte` | 내용 카드 하나 (진행: 눌러서 복사·복사됨·흐림 / 편집: 글 입력 + 「시나리오에서 고르기」·「연결 끊기」) |
| `src/lib/map/CheckCard.svelte` | 판정 하나 (진행: 명령 카드 + 변수 입력칸, 성공·실패 카드 / 편집: 기능 이름, 성공·실패 내용) |
| `src/lib/map/NodePanel.svelte` | 고른 점의 패널 (편집: 이름·종류·연결된 점·지우기, 서술, 판정 목록 / 진행: 카드만) |
| `src/lib/map/BlockPicker.svelte` | 시나리오의 줄·그룹을 검색해 고르는 창 (모든 집합, 그림 제외) |
| `src/lib/map/MapPage.svelte` | 「조사 맵」 페이지: 맵 목록(추가·이름·지우기), 판정 형식, 편집/진행, 캔버스 + 패널 |
| `src/lib/map/MapPlay.svelte` | 복사 페이지용: 맵 고르기 + 캔버스(보기) + 패널(진행) |
| `src/routes/+page.svelte` | 왼쪽 메뉴에 「조사 맵」 |
| `src/lib/play/CopyPage.svelte`, `ScenarioCopyPanel.svelte` | 시나리오 패널 머리에 「문장 / 조사 맵」 전환, `layout.copyView` |
| `src/lib/scenario/state.svelte.ts` | `maps`, `mapUsed`, reset·serialize·restore, 치환 범위에 맵 연결 블록·직접 쓴 글 추가 |
| `src/lib/scenario/ScenarioPrep.svelte` | 「저장 안 된 변경」 감지에 맵 포함 |
| `src/lib/layout.svelte.ts` | `copyView`, `checkMacroId` 저장 |

## 판정 명령

`checkMacroId`(없으면 이름이 「기능 판정」인 매크로, 그것도 없으면 `CC<={수치} 【{기능}】`)의 본문을 쓴다.
`{기능}` 변수에는 판정의 기능 이름을 넣고, 나머지 변수는 판정 카드의 입력칸으로 보여 그 매크로의 `values`(마지막 값)에 저장한다
— 채팅 매크로와 같은 값을 공유한다. 비어 있는 칸이 있으면 복사하지 않고 그 칸으로 안내한다(채팅 매크로와 같은 동작).

## 이름 치환

`refreshSubstitutions`가 지금 집합 문장 + 모든 그룹만 치환한다. 맵에 연결된 다른 집합의 문장과 맵에 직접 쓴 글도 넣는다.
직접 쓴 글은 글 → 치환 결과 `Map`(`substitutedFree`)으로 둔다. 맵 내용이 바뀌면 다시 계산(디바운스, ScenarioPrep의 기존 효과에 맵 스냅샷 추가).

## 헌법 점검

- 이모지 없음, Lucide(`Waypoints`, `MapPin`, `Search` 등), 초록 포인트, 앱 자체 컨트롤(Select·Switch·ConfirmButton). 지우기는 두 번 누르기.
- 새 의존성 없음. 큰 데이터 없음.
- 세이브: 가볍게(빈 값 생략), 예전 세이브 열림.
- 라이트·다크 모두 화면 확인.
