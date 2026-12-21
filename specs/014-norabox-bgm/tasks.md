# 014 · BGM 정리와 Norabox 방 만들기 — 작업

- **스펙**: [spec.md](spec.md) · **계획**: [plan.md](plan.md)

작업은 위에서부터 순서대로. 끝낸 것은 `[x]`로 바꾸고, 하다가 바뀐 것은 계획·스펙에도 반영한다.

## 1. 데이터

- [x] T001 `types.ts`: `Bgm`, `BlockState.bgm?`, `SavedBlock.bg?` (FR-001, FR-030) — 확인: `npm run check`
- [x] T002 `bgm.ts`: `parseVideoId`, `collectBgm`, `noraboxImportUrl`, 상수 (FR-003, FR-020~025) — 확인: 화면 검증에서 링크 형식별 결과, 주소 풀어 보기
- [x] T003 `state.svelte.ts`: 세이브 `bg`, `setBgm`(되돌리기 기록), 합치기·그룹 묶기·풀기에서 BGM, `Filter "bgm"`, `notice` (FR-002, FR-005, FR-006, FR-030) — 확인: AC-003, AC-007

## 2. 화면

- [x] T010 아이콘 `Music` (Svelte 묶음, 편집기 SVG) — 확인: 화면
- [x] T011 편집기 줄 아래 BGM 칸, 그룹 카드 BGM 칸 (FR-004) — 확인: AC-001
- [x] T012 `SectionEditor`: 줄 정보·합치기·되살린 줄 처리·다시 그리기 (FR-005) — 확인: AC-003
- [x] T013 `BgmEditor` + 현재 줄 막대 「BGM」 (FR-001~003) — 확인: AC-001, AC-002
- [x] T014 줄 찾기 칩 「BGM」 (FR-006) — 확인: 칩을 누르면 다음 BGM 줄로
- [x] T015 복사 카드 BGM 칸 (FR-010) — 확인: AC-008
- [x] T016 `NoraboxButton` + 윗줄 배치 + `capabilities` (FR-020~025, NFR-001) — 확인: AC-004~006

## 3. 검증

- [x] T090 `npm run check` 오류·경고 0
- [x] T092 화면에서 AC-001~008 확인 (라이트·다크)
- [x] T093 BGM 없는 예전 세이브 열기 확인

## 4. 마무리

- [x] T095 spec.md 상태 「구현됨」, 결정 기록 추가
- [x] T096 architecture.md(데이터 모델·세이브 키·권한), README 기능 설명 갱신
