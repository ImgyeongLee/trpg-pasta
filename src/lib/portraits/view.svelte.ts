// 창마다 따로 기억하는 보기 상태 (고른 캐릭터·카드 크기, 따로 띄운 창은 고정·자리까지). localStorage, 창마다 다른 키.
import type { CardSize } from "./types";

export interface PortraitView {
  characterId: string | null;
  size: CardSize;
  /** 따로 띄운 창: 늘 위에 고정 */
  pinned: boolean;
  /** 따로 띄운 창의 자리·크기 (논리 픽셀) */
  x?: number;
  y?: number;
  width: number;
  height: number;
}

const DEFAULTS: PortraitView = { characterId: null, size: "md", pinned: true, width: 360, height: 520 };
const SIZES: CardSize[] = ["sm", "md", "lg"];

function read(key: string): PortraitView {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<PortraitView>;
    const view = { ...DEFAULTS, ...saved };
    if (!SIZES.includes(view.size)) view.size = DEFAULTS.size;
    return view;
  } catch {
    return { ...DEFAULTS };
  }
}

const views: Partial<Record<"main" | "overlay", PortraitView>> = {};

/** `which`: main(본 창의 스탠딩 페이지) / overlay(따로 띄운 창). 창마다 하나만 만든다. */
export function portraitView(which: "main" | "overlay"): PortraitView {
  return (views[which] ??= create(which));
}

function create(which: "main" | "overlay"): PortraitView {
  const key = `trpg.portraits.${which}`;
  const view = $state(read(key));
  $effect.root(() => {
    $effect(() => {
      localStorage.setItem(key, JSON.stringify(view));
    });
  });
  return view;
}

/** 따로 띄운 창을 열 때 쓸 자리 (본 창이 읽는다) */
export const overlayPlace = () => read("trpg.portraits.overlay");
