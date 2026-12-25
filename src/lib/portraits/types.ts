// 스탠딩 모아보기 (→ specs/015). 앱 데이터 폴더의 portraits.json에 바로 저장한다 (시나리오 세이브와 별개).
// 캐릭터는 사용자가 만든 폴더에 나뉘어 들어 있다 (FR-050).

/** 표정 하나: 카드 이름(@키워드)과 자른 이미지 파일 */
export interface Portrait {
  id: string;
  /** 코코포리아 채팅 끝에 붙이는 키워드 (예: `@웃음`). 카드를 누르면 이 글자가 복사된다 */
  name: string;
  /** 앱 데이터 `portraits/` 안의 파일 이름 (`<id>.png|webp`). 여러 폴더가 같은 파일을 함께 쓸 수 있다 */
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

/** 캐릭터를 묶는 폴더 (시나리오·세션마다 하나씩 만들어 쓰는 식) */
export interface Folder {
  id: string;
  name: string;
  characters: Character[];
}

/** portraits.json. 판 1(폴더 없이 `characters`만)은 읽을 때 「기본 폴더」 하나로 바꾼다 */
export interface StoredPortraits {
  version: 2;
  folders: Folder[];
}

/** 폴더 파일(.trpgportraits) 속 폴더 JSON (이미지는 Rust가 따로 묶는다) */
export interface FolderFile {
  name: string;
  characters: Character[];
}

export type CardSize = "sm" | "md" | "lg";
