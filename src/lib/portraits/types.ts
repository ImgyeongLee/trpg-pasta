// 스탠딩 모아보기 (→ specs/015). 앱 데이터 폴더의 portraits.json에 바로 저장한다 (시나리오 세이브와 별개).

/** 표정 하나: 카드 이름(@키워드)과 자른 이미지 파일 */
export interface Portrait {
  id: string;
  /** 코코포리아 채팅 끝에 붙이는 키워드 (예: `@웃음`). 카드를 누르면 이 글자가 복사된다 */
  name: string;
  /** 앱 데이터 `portraits/` 안의 파일 이름 (`<id>.png|webp`) */
  image: string;
}

export interface Character {
  id: string;
  name: string;
  /** 카드 순서 (끌어다 놓아 정한 순서). 가나다순으로 보일 때도 이 순서는 그대로 둔다 */
  portraits: Portrait[];
  /** 카드 정렬: 없으면 직접 순서, "name"이면 가나다순 (→ 015 FR-033) */
  sort?: "name";
}

export interface StoredPortraits {
  version: 1;
  characters: Character[];
}

export type CardSize = "sm" | "md" | "lg";
