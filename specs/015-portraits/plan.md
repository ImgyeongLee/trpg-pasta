# 015 · 스탠딩 모아보기 — 계획

- **스펙**: [spec.md](spec.md)
- **상태**: 확정

## 요약

캐릭터 목록(이름·카드 순서·키워드)은 매크로처럼 앱 데이터 폴더의 `portraits.json`(`save_data`/`load_data`)에 바로 저장하고,
자른 이미지는 같은 폴더의 `portraits/<이미지 id>.<png|webp>` 파일로 따로 둔다 (JSON을 가볍게, 캐릭터를 열 때 그 캐릭터의 이미지만 읽음).
자르기는 프런트엔드 캔버스에서 하고 결과(최대 384px 정사각형)만 Rust로 보낸다.
「따로 띄우기」는 Rust가 라벨 `portraits`인 두 번째 창(늘 위, 크기 조절)을 `/portraits` 페이지(`prerender`, 빌드에 `portraits.html`)로 연다. 이 페이지는 스탠딩 코드만 읽는다 (본 창 코드를 읽지 않음, NFR-001).
본 창이 목록을 저장하면 Tauri 이벤트 `portraits:changed`를 보내고, 따로 띄운 창은 목록을 다시 읽는다.

## 헌법 점검

| 항목                                                                   | 확인 |
| ---------------------------------------------------------------------- | ---- |
| 이모지 없음, Lucide 아이콘 (`$lib/icons`)                              | 예 (Images, Contact, PictureInPicture2, Crop, Upload 등 추가) |
| 포인트 색 초록 토큰, 색 hex 직접 쓰지 않음                             | 예 |
| 기본 컨트롤 대신 자체 컴포넌트 (Select·Switch·ConfirmButton·TagPicker) | 예 (지우기 ConfirmButton, 편집 Switch) |
| 라이트·다크 모두 확인                                                  | 화면 확인에서 둘 다 |
| 성능: 집합 전환·입력 지연·시작 시간에 영향 없음                        | 페이지를 처음 열 때 목록을 읽고, 이미지는 보이는 캐릭터 것만 읽어 blob URL로 캐시 |
| 자동 저장 없음, 세이브 경량, 예전 세이브 호환                          | 시나리오 세이브와 무관 (매크로처럼 앱 데이터에 바로 저장 — 009와 같은 예외). 세이브 형식 변경 없음 |
| 오프라인 기본, 파일 경로는 Rust 대화상자                               | 이미지는 웹뷰 파일 고르기·끌어다 놓기로 **읽기만**, 쓰기는 Rust가 앱 데이터 폴더 안 정해진 곳에만 |
| 새 의존성: 버전 고정, AGPL과 호환                                      | 새 의존성 없음 |

## 바꿀 곳

| 파일 / 모듈 | 바꾸는 내용 |
| --- | --- |
| `src-tauri/src/portraits.rs` (새) | 이미지 파일 쓰기·읽기·지우기 (id 검사), 따로 띄운 창 열기 (저장된 위치가 화면 밖이면 가운데) |
| `src-tauri/src/lib.rs` | 명령 등록, 본 창이 닫히면 따로 띄운 창도 닫기 |
| `src-tauri/capabilities/default.json` | `windows`에 `portraits` 추가 (클립보드·늘 위·이벤트를 그 창에서도) |
| `src/lib/portraits/types.ts` (새) | `Character`, `Portrait`, 저장 형식 |
| `src/lib/portraits/keyword.ts` (새) | 파일 이름 → 키워드 규칙 (FR-020) |
| `src/lib/portraits/crop.ts` (새) | 처음 자르기 칸, 캔버스로 잘라 줄이기 (webp가 안 되면 png) |
| `src/lib/portraits/state.svelte.ts` (새) | 목록 불러오기·저장(300ms 모아서)·변경 알림, 이미지 blob URL 캐시, 캐릭터·카드 추가/고치기/지우기/순서 |
| `src/lib/portraits/Cropper.svelte` (새) | 정사각형 자르기 칸 (끌어 옮기기·모서리로 크기, 바깥은 어둡게) |
| `src/lib/portraits/CropQueue.svelte` (새) | 여러 장 차례로 자르기 창 (이대로·남은 것 모두 이대로·건너뛰기, 이름 미리보기) |
| `src/lib/portraits/PortraitBoard.svelte` (새) | 캐릭터 드롭다운(공용 `Select`, 8명 이상이면 찾기 칸) + 카드 격자 + 카드 크기. 본 창·따로 띄운 창 공용 (`overlay`면 편집 없음). 편집의 끌어다 놓기는 포인터 이벤트(창 전체에서 듣기 — 카드 요소가 옮겨지면 캡처가 풀림)로, 놓일 자리는 격자의 줄·칸으로 잼 |
| `src/lib/portraits/PortraitsPage.svelte` (새) | 본 창 페이지: 머리(올리기·편집·따로 띄우기) + 보드 + 끌어다 놓기 |
| `src/lib/portraits/PortraitWindow.svelte` (새) | 따로 띄운 창 화면: 보드(overlay) + 고정 핀, 창 위치·크기 기억 |
| `src/routes/+page.svelte` | 메뉴에 「스탠딩」 (페이지는 동적 import로 처음 열 때만 읽음) |
| `src/routes/portraits/` (새) | 따로 띄운 창 페이지 (`PortraitWindow`만) |
| `src/lib/icons.ts` | 아이콘 추가 |

## 데이터 모델·세이브 형식

- 타입: `Portrait { id; name; image }`(`image` = 이미지 파일 이름 `<id>.<png|webp>`), `Character { id; name; portraits: Portrait[] }`.
- `portraits.json`: `{ version: 1, characters: Character[] }`. 시나리오 세이브(`.trpgsave`)는 바뀌지 않는다.
- 창 상태(localStorage, 창마다 따로): `trpg.portraits` = `{ main: { characterId, size }, overlay: { characterId, size, pinned, x, y, w, h } }`.
- 다시 자르면 새 이미지 파일을 쓰고 옛 파일은 지운다 (파일 이름이 바뀌어 캐시 문제가 없음).

## Tauri 명령·권한

- `save_portrait_image` (본문 = 이미지 바이트, 헤더 `x-file-name`) → 앱 데이터 `portraits/` 에 씀. 이름은 `[a-z0-9-]{1,40}\.(png|webp)`만.
- `load_portrait_image(name)` → 바이트 (`ipc::Response`).
- `delete_portrait_images(names)`.
- `open_portraits_window(x?, y?, w, h, pinned)` → 이미 열려 있으면 앞으로. 저장된 자리가 어느 모니터와도 겹치지 않으면 가운데에 연다.
- `close_portraits_window()`, `portraits_window_open() -> bool` → 본 창 「따로 띄우기」 토글. 창이 열리고 없어질 때 `portraits:window` 이벤트(열림 여부).
- `capabilities/default.json`: `"windows": ["main", "portraits"]`. 새 플러그인 권한은 없다 (이벤트·창 크기 읽기는 `core:default`에 있음).

## 대안과 고른 이유

- 이미지를 `portraits.json` 안에 data URL로 → 수백 장이면 JSON이 수십 MB가 되어 저장할 때마다 다시 씀. 고르지 않음.
- asset 프로토콜(`convertFileSrc`)로 파일을 바로 `<img>`에 → Cargo 기능·보안 범위 설정이 늘어남. 이미지가 작고 캐릭터별로만 읽으므로 명령으로 충분.
- 따로 띄운 창을 JS(`WebviewWindow`)로 만들기 → 창 만들기 권한을 웹뷰에 열어야 함. Rust 명령 하나로 열면 권한이 좁다.
- `BroadcastChannel`로 창 사이 동기화 → 창마다 웹뷰가 따로라 보장되지 않음. Tauri 이벤트를 씀.

## 위험

- WebKit 캔버스가 WebP 인코딩을 못 하면 PNG로 저장 (크기가 조금 큼). `toBlob` 결과 형식으로 확장자를 정한다.
- 본 창만 목록을 쓴다 (따로 띄운 창은 읽기만) → 두 창이 동시에 써서 덮어쓰는 일이 없다.
- 본 창을 닫으면 따로 띄운 창도 닫는다 (앱이 창 하나만 남은 채 떠 있지 않게).

## 검증 계획

- 자동: `npm run check`, `cargo test`(이미지 이름 검사), `cargo clippy`, 키워드 규칙은 node로 표 검사.
- 화면 (Playwright + WebKit, `invoke` 흉내): 캐릭터 만들기 → 이미지 3장 한꺼번에 올리기 → 자르기 칸 옮기고 이대로 / 남은 것 모두 이대로 → 카드 이름·복사 → 편집에서 이름·순서·다시 자르기·지우기 → 다시 불러오기. 창 라벨을 `portraits`로 흉내 내 따로 띄운 창 화면(탭 전환·복사, 편집 버튼 없음). 라이트·다크.
- 실제 앱(`npm run tauri dev`)에서 따로 띄운 창이 위에 남는지·크기 조절·자리 기억 (AC-005)은 사용자 확인이 필요할 수 있다.
- AC-001 ↔ 올리기 흐름, AC-002 ↔ 자른 이미지 크기·위치, AC-003 ↔ 클립보드 흉내, AC-004 ↔ portraits 라벨 화면, AC-006 ↔ 저장된 JSON으로 다시 열기.
