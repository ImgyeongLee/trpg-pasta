// 표정 자르기: 정사각형 칸을 이미지 안에 두고, 그 부분만 작게 줄여 저장한다 (→ 015 FR-011, FR-012).

/** 저장하는 이미지의 최대 한 변 (참고용 카드에 충분한 크기) */
export const OUTPUT_SIZE = 384;

/** 자르기 칸 (원본 이미지 픽셀) */
export interface CropRect {
  x: number;
  y: number;
  size: number;
}

/** 처음 자르기 칸: 위쪽 가운데. 스탠딩은 보통 세로로 길고 얼굴이 위에 있다. */
export function initialCrop(width: number, height: number): CropRect {
  const size = Math.max(1, Math.round(Math.min(width, height) * (height > width * 1.2 ? 0.55 : 0.8)));
  return clampCrop({ x: Math.round((width - size) / 2), y: Math.round(height * 0.04), size }, width, height);
}

/** 칸이 이미지 밖으로 나가지 않게 맞춘다. */
export function clampCrop(rect: CropRect, width: number, height: number): CropRect {
  const size = Math.max(16, Math.min(rect.size, width, height));
  return {
    size,
    x: Math.min(Math.max(0, rect.x), width - size),
    y: Math.min(Math.max(0, rect.y), height - size),
  };
}

/** 칸을 이미지 크기에 대한 비율로 (앞 장에서 맞춘 칸을 다음 장에 이어 쓸 때) */
export interface RelativeCrop {
  x: number;
  y: number;
  size: number;
}

export function toRelative(rect: CropRect, width: number, height: number): RelativeCrop {
  return { x: rect.x / width, y: rect.y / height, size: rect.size / Math.min(width, height) };
}

/** 비율로 기억한 칸을 이 이미지에 맞춘다. 같은 크기의 이미지면 똑같은 자리다. */
export function fromRelative(rel: RelativeCrop, width: number, height: number): CropRect {
  return clampCrop({ x: Math.round(rel.x * width), y: Math.round(rel.y * height), size: Math.round(rel.size * Math.min(width, height)) }, width, height);
}

/** 파일을 이미지로 읽는다 (화면에 보일 blob URL 포함). 이미지가 아니면 오류. */
export async function readImage(blob: Blob): Promise<{ img: HTMLImageElement; url: string }> {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("이미지를 읽을 수 없습니다");
  }
  return { img, url };
}

/** 칸 부분만 잘라 OUTPUT_SIZE 이하 정사각형으로 줄인다. WebP를 못 만들면 PNG로 (투명 배경 유지). */
export async function cropToBlob(img: HTMLImageElement, rect: CropRect): Promise<{ blob: Blob; ext: "webp" | "png" }> {
  const out = Math.max(1, Math.min(OUTPUT_SIZE, Math.round(rect.size)));
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이미지를 자를 수 없습니다");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, rect.x, rect.y, rect.size, rect.size, 0, 0, out, out);
  const toBlob = (type: string, quality?: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob("image/webp", 0.9);
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const png = await toBlob("image/png");
  if (!png) throw new Error("이미지를 자를 수 없습니다");
  return { blob: png, ext: "png" };
}
