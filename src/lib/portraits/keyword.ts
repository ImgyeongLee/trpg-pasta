/**
 * 파일 이름 → 카드 이름(키워드). 확장자를 빼고, `@`가 없으면 앞에 붙이고 있으면 그대로 둔다 (→ 015 FR-020).
 * macOS 파일 이름은 한글이 자모로 나뉜 형태(NFD)일 수 있어, 코코포리아에 붙여 넣었을 때 같은 글자로 맞도록 NFC로 바꾼다.
 */
export function keywordFromFile(fileName: string): string {
  const base = fileName.normalize("NFC").replace(/\.[^./\\]+$/, "").trim();
  if (!base) return "@";
  return base.includes("@") ? base : `@${base}`;
}
