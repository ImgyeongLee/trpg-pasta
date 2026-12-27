# 구조 (Architecture)

지금 코드가 어떻게 생겼는지 요약한다. 계획(plan)을 쓸 때 기준으로 삼고, 구조가 바뀌면 이 문서도 고친다.

## 기술 스택

| 층              | 사용                                                        |
| --------------- | ----------------------------------------------------------- |
| 데스크탑 껍데기 | Tauri 2 (플러그인: clipboard-manager, dialog, opener)       |
| 백엔드          | Rust (regex, flate2, reqwest + rustls, serde)               |
| 프론트엔드      | Svelte 5 (runes) + SvelteKit (adapter-static, SPA) + Vite 8 |
| 편집기          | CodeMirror 6 (`@codemirror/state`·`view`·`commands`)        |
| PDF             | pdfjs-dist 5.7.284 legacy 빌드, 문서마다 전용 워커          |
| 아이콘·글꼴     | `@lucide/svelte`, Pretendard 가변 글꼴 (dynamic subset)     |

## 폴더 지도

```
src-tauri/src/
  lib.rs              Tauri 명령 등록
  scenario/           글 → 문장 블록 (segment: 문장 나누기, layout: PDF 줄 → 문단·쪽수·머리글, plain: 텍스트, filters, vocab)
  josa.rs             이름 치환 + 조사 교정, 라벨 찾기
  session.rs          세이브 (gzip, sessions/ 폴더, 세이브 파일 내보내기·열기)
  export.rs           텍스트·그림 내보내기 (경로는 Rust 대화상자로)
  gdocs.rs            구글 문서 공개 링크 → 텍스트 / PDF
  store.rs            작은 JSON 저장 (macros.json)

src/
  routes/+page.svelte 앱 껍데기: 왼쪽 메뉴, 편집 페이지 ↔ 복사 페이지, ⌘S, 닫기 경고
  app.css             색·글꼴 토큰 (라이트/다크). 다크는 OS가 다크이고 `data-theme="light"`가 아닐 때, 또는 `<html data-theme="dark">`일 때
  lib/icons.ts        Lucide 아이콘 묶음
  lib/layout.svelte.ts 화면 배치 설정 (localStorage)
  lib/ui/             자체 컨트롤: Select(searchAt개 이상이면 찾기 칸, 목록 높이는 창 안까지), Switch, ConfirmButton, Splitter, PinButton, ThemeButton, DialogHost(dialog.svelte.ts)
  lib/scenario/
    state.svelte.ts   시나리오 상태의 중심 (ScenarioState): 불러오기·집합·그룹·치환·세이브 직렬화·되돌리기
    types.ts          블록·세이브 형식 타입
    tags.svelte.ts    그룹 태그 (프리셋 + 만든 태그). 프리셋은 이름·색·모아보기(핸드아웃 제외)만 덮어쓸 수 있고(`overrides`), 역할은 id로 정해짐. `isCollected`: 채팅 매크로 아래에 모을 태그 (핸드아웃 + `collect`를 켠 태그, 프리셋 포함)
    session.svelte.ts 세이브 목록·저장·열기, 저장 안 됨 표시
    export.svelte.ts  텍스트 만들기, 그림 파일 이름
    quotes.ts         대사 바깥 따옴표 떼기 (복사 페이지 「따옴표 빼고 복사」)
    pdf.ts, pdf.worker.ts, pdf-layout.ts, stream-polyfill.ts   PDF 읽기·그림 잘라내기
    gdocs.ts          구글 문서 가져오기
    bgm.ts            줄 BGM: 유튜브 링크 → 영상 ID(`parseVideoId`), 집합 → 줄 순서로 모으기(`collectBgm`), Norabox 가져오기 주소 만들기(`noraboxImportUrl`)
    ScenarioPrep.svelte  편집 페이지 (윗줄, 줄 찾기 칩, 집합 목록, 이름 치환 패널, 원본 보기)
    editor/           CodeMirror 편집기 (SectionEditor, lines, decorations, LineBar, GroupCard, api)
    viewer/           원본 보기 (PdfViewer, GdocViewer, TextViewer, match, sync)
    bookmarks.ts      책갈피 공용 (목록에 보일 첫머리, Tab을 누른 채 화살표를 읽는 TabChord)
    TagPicker, CopyRow, BookmarkMenu, NoteEditor, SpeakerTag, ImageView, SectionList, RulesPanel, ExportMenu, ImportPanel
    BgmEditor, BgmNote, NoraboxButton   줄 BGM 달기 칸, 줄 아래 BGM 칸(복사 카드·그룹 카드 공통), 「브금방 만들기」
  lib/play/           복사 페이지 (CopyPage, ScenarioCopyPanel: 카드 키(`블록 id` 또는 펼친 그룹의 `블록 id:줄`)로 고르고, 집합마다 보던 위치를 모듈 변수에 기억, GroupList). 그룹 펼침·줄 복사 표시는 `scenario.expandedGroups`·`usedLines` (실행 중만)
  lib/macros/         채팅 매크로 (state, template, MacroBoard, MacroList, MacroCard)
  lib/portraits/      스탠딩 모아보기 (015): types, keyword(파일 이름 → @키워드, NFC), crop(처음 칸·캔버스로 잘라 줄이기), state.svelte(폴더 목록 저장·판 1 변환·변경 알림·이미지 blob URL 캐시·폴더 내보내기·가져오기), view.svelte(창마다 보기 상태), ImportCharacters(다른 폴더에서 불러오기), Cropper·CropQueue(자르기), PortraitBoard(캐릭터 드롭다운 + 카드, 본 창·작은 창 공용), PortraitsPage(본 창), PortraitWindow(따로 띄운 창). 본 창의 +page는 이 페이지를 동적 import로 처음 열 때만 읽는다
  routes/portraits/   따로 띄운 스탠딩 창이 여는 페이지 (`prerender` → 빌드에 `portraits.html`). 본 창 코드를 읽지 않는다
  lib/notes/          GM 메모 (types, format: 팔레트·HTML 정리·세이브 변환, notes.svelte: 추가·지우기·열어 둔 메모와 읽기/편집 상태(noteView), RichEditor: contenteditable + execCommand, NotesBoard: 스티커 카드형/목록형 + 열린 메모(읽기 화면 ↔ 「편집하기」), NotesPage). 메모 데이터는 `scenario.notes`. 글자색은 `<font color="팔레트 hex">`, 형광펜은 `background-color`로 저장하고 `app.css`의 전역 `.rich-content` 규칙이 `--ink-*`·`--hl-*` 토큰으로 테마 색을 입힘 (편집기·읽기 화면·카드 미리보기 공통)
  lib/map/            조사 맵 (types, save: 세이브 변환, maps.svelte: 맵 조작·내용 글·판정 명령·조사 표시, layout: 자동 정렬, MapCanvas: SVG 선 + HTML 점, NodePanel·ContentCard·CheckCard·BlockPicker, MapPage: 조사 맵 페이지, MapPlay: 복사 페이지용). 맵 데이터는 `scenario.maps`
```

## 데이터 모델

```ts
Section { id, label, range: { from, to, unit: "쪽" | "줄" }, blocks: Block[] }

Block =
  | SentenceBlock { type: "sentence", text, kind: "narration" | "dialogue" | "heading", hasEllipsis, warnings, page }
  | ImageBlock    { type: "image", imageId, caption, page }
  | GroupBlock    { type: "group", text /* 여러 줄 */, title?, tag?, page }
// 모든 블록 공통: id, used(복사함), note?(GM 메모), speaker?(화자), bgm?: { videoId /* 유튜브 11자 */, memo? }  (그림 줄에는 없음)

GroupTag { id, name, color /* #rrggbb */, preset?, secret? /* GM 정보: 복사·내보내기 제외 */ }
```

- **블록 하나 = 복사 카드 하나.** 문장은 한 줄, 그룹은 여러 줄을 한 번에 복사한다.
- 블록 id는 실행 중에만 쓰는 숫자다. 세이브에는 id를 넣지 않는다.
- `ScenarioState`의 파생 값: `groups`(전체 그룹), `groupLabels`(「핸드아웃 2」 같은 이름), `imageNumbers`, `total`, `substituted`(현재 집합 + 모든 그룹의 치환 결과).

## 편집기 모델 (CodeMirror)

- 집합 하나 = 편집기 하나. **문서의 한 줄 = 블록 하나.** `lines.ts`의 `lineIds` StateField가 줄마다 블록 id를 들고, 변경이 생기면 줄 시작 위치를 따라 옮긴다 (줄을 합치면 아래 블록이 위에 흡수되고 메모가 옮겨진다).
- 그림·그룹 줄은 문서에서 자리표시 글자 하나(`IMAGE_CHAR` U+FFFC, `GROUP_CHAR` U+E000)이고, `decorations.ts`가 그 줄을 Svelte 컴포넌트(ImageView, GroupCard)를 띄운 블록 위젯으로 바꾼다. `protectImages`가 그 줄에 글자가 섞이거나 이웃 줄과 합쳐지는 것을 막는다. 그룹 위젯은 접힘 상태가 바뀌면 다른 위젯으로 비교되지만(`eq`) `updateDOM`으로 카드는 그대로 두어, 편집기가 줄 높이만 다시 잰다. 접기 버튼·미리보기는 `GroupFold.svelte`(편집기·복사 페이지·매크로 모음 공용).
- 줄 정보(종류·메모·화자·경고)는 편집기 밖(Svelte 상태)에 있고, `lineMeta` facet으로 읽어 `refreshMeta` 효과로 다시 그린다.
- 편집기 밖에서 블록이 바뀌면(집합 나누기·그룹 묶기·되돌리기·세이브 열기) 서명을 비교해 편집기 상태를 다시 만든다.
- 책갈피(→ 016)는 블록의 `bookmark`에 있고, `scenario.bookmarks`가 지금 집합 것을 줄 순서로 모은다. 편집기에서는 `bookmarkGutter`(맨 왼쪽)와 이름 위젯으로 보인다. 그림·그룹 줄은 줄 전체가 위젯이라 거터의 `widgetMarker`로 따로 그린다.
- 집합 복제(`duplicateSection`)는 집합을 통째로 깊은 복사(`$state.snapshot`)하고 집합·블록 id만 새로 준다. 그래서 블록에 새 서식이 생겨도 따로 손대지 않고 따라간다 (「복사함」만 지움). 순서 바꾸기는 `moveSection`이고, 맵의 연결 번호는 저장할 때 다시 계산하므로 손댈 것이 없다.
- 편집기 밖에서 편집기를 움직일 때는 `editor/api.svelte.ts`의 `editor.handle`(focus, jumpNext, jumpBookmark, deleteLines, selectAll)과 `focus.ts`의 `focusBlock`을 쓴다.

## PDF 추출

- `pdf.ts`의 `extractPage`가 쪽마다 `pdf-layout.ts`의 `extractLines`(글자 조각 → 줄)와 `findFigures`를 부르고, 그림 영역을 렌더링해 잘라낸 뒤(`renderAndCrop`) 줄·그림 위치를 Rust로 넘긴다.
- 정리 옵션 `extractImages`(「그림 추출」)가 꺼져 있으면 `extractPage`는 `findFigures`로 그림 영역 안 줄만 빼고 렌더링·잘라내기를 건너뛰어 그림 없이 넘긴다. 이 옵션은 프런트엔드에서만 쓰고 Rust `ProcessOptions`는 모르는 필드로 무시한다.
- `extractLines`는 단 경계를 먼저 찾는다: 쪽 너비 40%보다 오른쪽에서 줄 머리 조각 2개 이상이 같은 x(±3pt)에서 시작하고, 그 조각들이 놓인 높이에서 그 x를 가로지르는 조각이 없으면 단 경계. 단마다 따로 줄을 묶고 `PdfLine.column`(0부터)을 붙인다. Rust `build_units`는 단 순서로 읽고, 단마다 좌우 여백·줄 간격을 따로 재며, 단 사이와 단이 나뉜 쪽의 끝에서는 문단을 닫는다.
- `findFigures`는 연산자 목록을 한 번 훑는다.
  - 그림 연산자(`paintImageXObject`·인라인·반복·`paintImageMaskXObject`)의 영역 (24pt 미만, 글자 있는 쪽의 배경 그림은 뺌)
  - 칠한 경로(`constructPath`의 minMax 상자)를 서로 닿는 것끼리 묶어, 경로 8개 이상이고 안의 글자 수 ≤ 경로 수 × 2인 무리를 벡터 그림으로 본다 (배치도는 그림, 표·글상자는 글).
  - 그림 영역 안에 가운데가 들어가는 줄은 `covered`로 돌려주어 문장에서 뺀다.
- 원본 보기의 「그림 자르기」는 `cropRegion` → `scenario.addImage`(현재 줄 뒤, 집합 되돌리기 기록). 이 그림의 id는 `cut-n`이고 자동 추출 그림(`img-n`)과 같은 방식으로 `crops`에 기록된다.

## 저장 위치

| 무엇                 | 어디                                                       | 형식                                 |
| -------------------- | ---------------------------------------------------------- | ------------------------------------ |
| 작업 세이브          | 앱 데이터 폴더 `sessions/<id>.trpgsave` + `<id>.meta.json` | gzip JSON / JSON                     |
| 세이브 파일 내보내기 | 사용자가 고른 곳 `*.trpgsave`                              | gzip JSON (열 때는 일반 JSON도 받음) |
| 채팅 매크로          | 앱 데이터 폴더 `macros.json`                               | JSON                                 |
| 스탠딩 목록          | 앱 데이터 폴더 `portraits.json` (`{ version: 2, folders: [{ id, name, characters: [{ id, name, sort?: "name", portraits: [{ id, name, image }] }] }] }` — `portraits`는 직접 순서, `sort`가 있으면 가나다순으로 보여 줌. 폴더는 늘 하나 이상. 판 1 `{ version: 1, characters }`은 읽을 때 「기본 폴더」 하나로 바꿈. 시나리오와 무관. 본 창만 씀) | JSON |
| 스탠딩 이미지        | 앱 데이터 폴더 `portraits/<id>.png\|webp` (자른 정사각형, 최대 384px. WebKit은 WebP를 못 만들어 보통 PNG). 다른 폴더에서 복사한 캐릭터는 같은 파일을 함께 씀 — 지울 때는 어느 폴더도 쓰지 않는 것만 | 이미지 |
| 스탠딩 폴더 파일     | 사용자가 고른 곳 `*.trpgportraits` (폴더 하나 + 이미지. gzip(`TRPGPORT`, 판 1, 폴더 JSON `{ name, characters }`, 이미지 [이름, 바이트]…) — `portraits.rs`) | gzip 이진 |
| 스탠딩 보기 상태     | localStorage `trpg.portraits.main` / `trpg.portraits.overlay` (고른 폴더·캐릭터·카드 크기, 작은 창은 고정·자리·크기. 따로 띄울 때 본 창이 작은 창의 폴더·캐릭터를 지금 보던 것으로 적어 둠) | JSON |
| 화면 배치·복사 설정  | localStorage `trpg.layout` (테마·도구 줄 접기·「따옴표 빼고 복사」·복사 페이지 보기(문장/조사 맵/메모)·메모 보기·판정 형식 포함; `app.html`이 그리기 전에 테마를 읽음) | JSON                                 |
| 정리 옵션            | localStorage `trpg.scenario.options`                       | JSON                                 |
| 이름 치환 규칙       | localStorage `trpg.scenario.rules` (세이브에도 들어감)     | JSON                                 |
| 만든 태그            | localStorage `trpg.groupTags` (쓴 것은 세이브에도 들어감)  | JSON                                 |
| 기본 태그 이름·색·모아보기 | localStorage `trpg.presetTags` (이 컴퓨터에만, 바꾼 것만) | JSON                                 |

### 세이브 형식 (`SaveFile`, version 1)

`format`, `version`, `name`, `savedAt`, `source`(텍스트 원문 / PDF 지문 SHA-256·크기), `options`, `stats`, `rules`, `activeIndex`, `crops`(그림 id → [쪽, x, y, w, h]), `sections`, `notes`(GM 메모, 없으면 메모 없음: `i`·`t` 제목·`h` 정리된 HTML·`u` 고친 때·`c` 색(노랑이면 생략). 열 때 `sanitize`로 다시 정리), `maps`(조사 맵, 없으면 맵 없음: `i`·`n`, `nodes`[`i`, `k` p 장소/o 조사 대상, `n`, `x`, `y`, `d` 서술, `c` 판정[`i`, `s` 기능, `ok`, `ng`], `m` GM 메모], `e` 선 [from, to]. 내용은 `x` 직접 쓴 글(연결이면 그때의 사본) / `b` 연결한 블록 [집합 번호, 블록 번호]), `tags`(쓰인 만든 태그: `id`·`name`·`color`, 모아보기를 켰으면 `collect: true` — 없으면 꺼짐으로 읽으므로 예전 세이브도 그대로 열림).
블록은 짧은 키로 줄인다: `t` 종류(`s` 문장 / `i` 그림 / `g` 그룹), `x` 글, `k` 종류(`d` 대사 / `h` 제목), `w` 경고, `p` 쪽, `u` 복사함, `n` 메모, `s` 화자, `ti` 그룹 제목, `tg` 그룹 태그, `f` 그룹 접힘(접혔을 때만 1), `im` 그림 id, `c` 그림 설명, `bg` BGM(`[영상 ID]` 또는 `[영상 ID, 메모]`, 없으면 BGM 없음 — 예전 세이브도 그대로 열림), `bk` 책갈피(이름 없으면 `1`, 있으면 이름. 없으면 책갈피 없음).

**호환 규칙** (`unpackBlocks`): 예전 `t: "h"`(핸드아웃) → `핸드아웃` 태그 그룹, 예전 `k: "g"`(GM 정보 줄) → 이어진 줄끼리 `GM 정보` 태그 그룹. 형식을 바꾸면 여기에 규칙을 더한다.

## Tauri 명령 (IPC)

| 명령                                                                                                  | 하는 일                                                             |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `process_pdf_chunk`, `process_text_chunk`                                                             | 글 조각 → 문장·그림 블록 (조각 사이 이어지는 문장은 `Carry`로 넘김) |
| `apply_substitutions`, `detect_labels`                                                                | 이름 치환·조사 교정, 글 속 라벨(탐사자·PC1 …) 찾기                  |
| `load_data`, `save_data`                                                                              | 작은 JSON 저장 (매크로)                                             |
| `save_text_file`, `save_image_file`, `choose_export_folder`, `write_export_file`                      | 내보내기 (대화상자로 고른 경로에만)                                 |
| `save_session`, `list_sessions`, `load_session`, `delete_session`, `export_session`, `decode_session` | 세이브 (본문은 raw 바이너리 IPC)                                    |
| `fetch_google_doc`, `fetch_google_doc_pdf`                                                            | 구글 문서 공개 링크 → 텍스트 / PDF 바이트                           |
| `save_portrait_image`, `load_portrait_image`, `delete_portrait_images`                                | 스탠딩 이미지 쓰기(raw 바이트, `x-file-name`)·읽기·지우기. 이름은 `[a-z0-9-]{1,40}.(png\|webp)`만 |
| `export_portrait_folder`, `import_portrait_folder` | 스탠딩 폴더 하나를 이미지까지 묶어 저장 창으로 저장(본문 = 폴더 JSON, `x-file-name`) / 열기 창으로 고른 파일을 풀어 이미지를 쓰고 폴더 JSON을 돌려줌. 취소면 null |
| `open_portraits_window`                                                                               | 라벨 `portraits` 창을 `/portraits`로 연다 (늘 위, 크기 조절, 저장된 자리가 화면 밖이면 가운데). 이미 있으면 앞으로. 본 창이 닫히면 함께 닫힘 |
| `close_portraits_window`, `portraits_window_open` | 따로 띄운 창 닫기 / 열려 있는지 (본 창 「따로 띄우기」 토글). 열고 닫힐 때 이벤트 `portraits:window`(열림 여부)를 보냄 — 창의 닫기 단추로 닫아도 |

권한은 `src-tauri/capabilities/default.json` (창 `main`·`portraits` 공통. 클립보드 쓰기, 창 항상 위, 창 닫기, `https://docs.google.com/*` 열기, Norabox 가져오기 페이지 `https://norabox.app/import/trpg-pasta#*` 열기 — 개발용 `http://localhost:3000/import/trpg-pasta#*`).

### Norabox 연동 (014)

앱은 Norabox와 직접 통신하지 않는다. 「브금방 만들기」는 기본 브라우저로 `https://norabox.app/import/trpg-pasta#v1.<데이터>` 를 열 뿐이다.
`<데이터>` = `{"s": [[영상 ID, 메모], …]}` (1~100곡, 메모는 「집합 이름 · BGM 메모」) → `deflate-raw` 압축 → base64url(패딩 없음).
`#` 뒤는 서버로 전송되지 않는다. 방은 Norabox에서 로그인한 회원이 직접 눌러 만든다 (헌법 4장 예외).

### 창 사이 동기화 (015)

본 창이 `portraits.json`을 저장하면 Tauri 이벤트 `portraits:changed`를 보내고, 따로 띄운 창은 목록을 다시 읽는다 (이미지는 파일 이름이 같으면 캐시를 그대로 씀, 다시 자르면 새 파일 이름).
따로 띄운 창의 테마는 `trpg.layout`의 `storage` 이벤트를 받아 따라간다.
따로 띄운 창이 열리거나 닫히면 Rust가 `portraits:window`(true/false)를 보내고, 본 창의 「따로 띄우기」 단추가 그에 맞춰 「따로 띄운 창 닫기」로 바뀐다.

## 개발 환경 주의

- Node **22.12 이상** (Vite 8). `.nvmrc` 참고.
- 개발 서버는 **127.0.0.1:1440** (HMR 1441). 다른 프로젝트가 1420을 쓰고 있어서 옮겼다.
- macOS 14 WKWebView에는 ReadableStream 비동기 반복이 없어 pdf.js 앞에 `stream-polyfill.ts`를 넣는다 (메인 스레드 + 워커).
- pdf.js는 `vite.config.js`의 `optimizeDeps.include`에 넣어 둔다. 빠지면 첫 PDF를 놓을 때 Vite가 다시 읽으며 화면이 초기화된다.
- 화면 자동 확인은 Playwright 1.59.1 + WebKit으로 `http://127.0.0.1:1440`을 띄우고 `window.__TAURI_INTERNALS__.invoke`를 흉내 내서 한다 (1.62는 멈춤).
