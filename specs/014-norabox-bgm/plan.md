# 014 · BGM 정리와 Norabox 방 만들기 — 계획

- **스펙**: [spec.md](spec.md)
- **상태**: 확정

## 요약

블록 공통 상태에 `bgm?: { videoId, memo? }`를 더하고, GM 메모가 지나는 길(세이브·편집기 줄 정보·줄 아래 칸·현재 줄 막대·복사 카드·줄 찾기)을 그대로 따라 BGM을 넣는다.
「브금방 만들기」는 모든 집합의 BGM을 순서대로 모아 `{ s: [[영상 ID, 곡 메모], …] }` JSON을 만들고, 압축(deflate-raw)해 base64url로 바꾼 뒤
`https://norabox.app/import/trpg-pasta#v1.<데이터>`를 opener 플러그인으로 기본 브라우저에 연다. 앱은 네트워크 요청을 하지 않는다.

## 헌법 점검

| 항목                                                                   | 확인                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 이모지 없음, Lucide 아이콘 (`$lib/icons`)                              | `Music` 아이콘 추가 (Svelte 묶음 + 편집기 SVG 문자열)                 |
| 포인트 색 초록 토큰, 색 hex 직접 쓰지 않음                             | BGM 칸은 `--accent-soft` 계열 토큰                                    |
| 기본 컨트롤 대신 자체 컴포넌트 (Select·Switch·ConfirmButton·TagPicker) | 입력칸은 기존 `.input`, 확인은 앱 확인 창(`dialog.ask`)               |
| 라이트·다크 모두 확인                                                  | 화면 확인에서 둘 다                                                   |
| 성능: 집합 전환·입력 지연·시작 시간에 영향 없음                        | 줄 정보에 필드 하나, 장식 하나. 압축은 버튼을 누를 때만               |
| 자동 저장 없음, 세이브 경량, 예전 세이브 호환                          | 블록 키 `bg` 하나 (있을 때만). 없으면 BGM 없음으로 읽음               |
| 오프라인 기본, 파일 경로는 Rust 대화상자                               | 헌법 4장 예외(2026-12-21)대로: 브라우저로 주소만 연다, 직접 통신 없음 |
| 새 의존성: 버전 고정, AGPL과 호환                                      | 없음 (압축은 웹뷰의 `CompressionStream`)                              |

## 바꿀 곳

| 파일 / 모듈                                    | 바꾸는 내용                                                                                                                                                                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/scenario/types.ts`                    | `Bgm` 타입, `BlockState.bgm?`, `SavedBlock.bg?: [string, string?]`                                                                                                                                                |
| `src/lib/scenario/bgm.ts` (새)                 | `parseVideoId`(유튜브 영상 링크·ID → 11자 ID), `collectBgm`(집합 순서 → 줄 순서, 곡 메모 「집합 이름 · 메모」), `noraboxImportUrl`(압축·base64url), 상수 `NORABOX_ORIGIN`·`MAX_BGM_SEND`(100)·`MAX_BGM_MEMO`(300) |
| `src/lib/scenario/state.svelte.ts`             | `packBlock`/`unpackBlock`에 `bg`, `setBgm`(집합 되돌리기 기록), `mergeWithPrevious`·`makeGroup`·`unwrapGroup`에서 BGM 옮기기, `Filter`에 `"bgm"`, `notice`(잠깐 보이는 안내 한 줄)                                |
| `src/lib/scenario/editor/SectionEditor.svelte` | `metaOf`에 `bgm`, 줄 합치기에서 BGM 옮기기 + 되살린 줄의 BGM을 윗줄에서 거두기, 다시 그리기 효과에 `b.bgm`                                                                                                        |
| `src/lib/scenario/editor/decorations.ts`       | `LineMeta.bgm`, 줄 아래 BGM 칸(`BelowWidget` 종류 `bgm`)                                                                                                                                                          |
| `src/lib/scenario/editor/icons.ts`             | `music` SVG 문자열                                                                                                                                                                                                |
| `src/lib/scenario/editor/GroupCard.svelte`     | 그룹 카드 안 BGM 칸                                                                                                                                                                                               |
| `src/lib/scenario/editor/LineBar.svelte`       | 「BGM」 버튼, BGM 칸 열기                                                                                                                                                                                         |
| `src/lib/scenario/BgmEditor.svelte` (새)       | 링크·메모 입력, Enter 저장, 잘못된 링크 안내, 「떼기」                                                                                                                                                            |
| `src/lib/scenario/CopyRow.svelte`              | 복사 카드 안 BGM 칸 (복사 안 됨)                                                                                                                                                                                  |
| `src/lib/scenario/ScenarioPrep.svelte`         | 줄 찾기 칩 「BGM」, 윗줄 「브금방 만들기」 버튼                                                                                                                                                           |
| `src/lib/scenario/NoraboxButton.svelte` (새)   | 곡 수 확인 창 → 주소 만들기 → `openUrl`                                                                                                                                                                           |
| `src/lib/icons.ts`                             | `Music`                                                                                                                                                                                                           |
| `src-tauri/capabilities/default.json`          | opener 허용 주소에 가져오기 페이지                                                                                                                                                                                |

## 데이터 모델·세이브 형식

- 타입: `Bgm { videoId: string /* 11자 */; memo?: string }`. 블록 공통 `bgm?: Bgm` (문장·그룹. 그림 줄에는 달지 않음).
- 세이브 키: 블록에 `bg: [영상 ID]` 또는 `bg: [영상 ID, 메모]` (BGM이 있을 때만).
- 예전 세이브: `bg`가 없으면 BGM 없음. 변환 규칙 추가 없음. 읽을 때 영상 ID가 11자 형식이 아니면 버린다.

## 넘기는 형식 (Norabox와의 약속, v1)

- 주소: `https://norabox.app/import/trpg-pasta#v1.<base64url>` (패딩 없음). 개발 빌드(`import.meta.env.DEV`)에서는 `http://localhost:3000`.
- `<base64url>` = UTF-8 JSON을 `CompressionStream("deflate-raw")`로 압축한 바이트.
- JSON: `{ "s": [["<영상 ID 11자>", "<곡 메모, 0~300자>"], …] }`, 1~100곡, 순서 = 방 플레이리스트 순서. 다른 필드는 넣지 않는다.
- Norabox는 이 형식만 받고 나머지는 버린다 (Norabox 쪽 검사·로그인 확인·방 만들기는 Norabox 저장소).

## Tauri 명령·권한

- 새 명령 없음. 프런트엔드에서 `@tauri-apps/plugin-opener`의 `openUrl`.
- `capabilities/default.json`의 `opener:allow-open-url`에 `https://norabox.app/import/trpg-pasta#*`, `http://localhost:3000/import/trpg-pasta#*` 추가 (opener는 주소 전체를 glob으로 맞춘다).

## 대안과 고른 이유

- Norabox API에 직접 보내고 받은 번호로 열기 → 고르지 않음. 앱이 네트워크를 쓰고, Norabox에 로그인 없이 쓰는 저장 API가 생겨 남용 막기가 필요하다. 데스크탑 앱은 비밀 키를 숨길 수 없어 「앱만 쓸 수 있는 API」도 만들 수 없다.
- 쿼리(`?d=`)로 넘기기 → 고르지 않음. 쿼리는 서버 로그·리퍼러에 남는다. `#` 뒤는 브라우저가 서버로 보내지 않는다.
- 클립보드에 복사해 Norabox에 붙여 넣기 → 한 단계가 늘어난다. 주소가 너무 길어 열리지 않는 환경이 확인되면 그때 대안으로 더한다.

## 위험

- 주소 길이: 100곡 × 메모 300자면 압축해도 수십 KB가 될 수 있다. 브라우저는 받지만 Windows에서 기본 브라우저로 넘길 때 잘릴 수 있다. 곡 메모를 300자로 자르고, 만든 주소가 32,000자를 넘으면 보내지 않고 메모를 줄이라고 알린다.
- 줄 합치기 되돌리기(⌘Z)는 편집기 기록으로 묻어 둔 블록을 되살린다. 아래 줄 BGM을 윗줄로 옮겼다면, 그 줄이 되살아날 때 윗줄에서 같은 BGM을 거둬 두 번 생기지 않게 한다.

## 검증 계획

- 자동: `npm run check` (오류·경고 0). Rust는 건드리지 않음.
- 화면: 개발 서버 + Playwright WebKit(invoke 흉내)으로 BGM 달기·떼기·합치기·되돌리기, 복사 카드, 줄 찾기, 라이트·다크. `openUrl` 호출 인자를 가로채 주소를 풀어 내용 확인.
- AC-001~003, 006, 008: 화면에서. AC-004, 005: 가로챈 주소를 풀어 순서·메모·다른 필드 없음 확인. AC-007: 저장 → 다시 열기, BGM 없는 예전 세이브 열기.
