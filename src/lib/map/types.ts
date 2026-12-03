// 조사 맵: 장소·조사 대상을 점(노드), 그 사이를 선(엣지)으로 그린 그래프. (→ specs/012-investigation-map)

/** 점의 내용 글: 맵에 직접 쓴 글이거나, 시나리오 블록(줄·그룹)에 연결한 글 */
export interface MapContent {
  /** 직접 쓴 글. 블록에 연결했으면 연결할 때의 사본(블록이 지워졌을 때 보여줌) */
  text: string;
  /** 연결한 시나리오 블록 id (실행 중에만 쓰는 id) */
  block?: number;
}

/** 판정 하나: 기능 이름으로 판정 명령을 만들고, 결과에 따라 성공·실패 묘사를 붙여 넣는다 */
export interface MapCheck {
  id: string;
  skill: string;
  success: MapContent;
  failure: MapContent;
}

export type MapNodeKind = "place" | "object";

export interface MapNode {
  id: string;
  kind: MapNodeKind;
  name: string;
  /** 점 가운데 좌표 (맵 좌표, px) */
  x: number;
  y: number;
  description: MapContent;
  checks: MapCheck[];
  /** GM 메모 (복사되지 않는 참고용) */
  note?: string;
}

/** 두 점을 잇는 선 (방향 없음) */
export interface MapEdge {
  id: string;
  from: string;
  to: string;
}

export interface InvMap {
  id: string;
  name: string;
  nodes: MapNode[];
  edges: MapEdge[];
}

// ── 세이브 형식 (짧은 키, 빈 값은 생략) ──

/** x: 직접 쓴 글, b: 연결한 블록의 [집합 번호, 블록 번호] */
export interface SavedContent {
  x?: string;
  b?: [number, number];
}

export interface SavedCheck {
  i: string;
  s: string;
  ok?: SavedContent;
  ng?: SavedContent;
}

export interface SavedNode {
  i: string;
  /** p 장소 / o 조사 대상 */
  k: "p" | "o";
  n: string;
  x: number;
  y: number;
  d?: SavedContent;
  c?: SavedCheck[];
  /** GM 메모 */
  m?: string;
}

export interface SavedMap {
  i: string;
  n: string;
  nodes: SavedNode[];
  /** [from, to] */
  e: [string, string][];
}
