// 스탠딩 저장소 (→ specs/015). 캐릭터 목록은 앱 데이터의 portraits.json(load_data/save_data)에 바로 저장하고,
// 자른 이미지는 portraits/<파일> 로 따로 둔다. 본 창만 쓰고, 따로 띄운 창은 읽기만 한다 (두 창이 덮어쓰지 않게).
// 이 모듈은 「스탠딩」 페이지나 따로 띄운 창을 열 때만 읽힌다 (앱 시작에 영향 없음).
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { SvelteMap } from "svelte/reactivity";
import type { Character, Portrait, StoredPortraits } from "./types";

const STORE = "portraits";
/** 본 창이 목록을 저장한 뒤 보내는 이벤트. 따로 띄운 창은 이걸 받고 목록을 다시 읽는다. */
export const CHANGED_EVENT = "portraits:changed";

/** 가나다순 비교: 앞의 @는 빼고, 숫자는 크기대로 (「표정 2」 < 「표정 10」) */
const collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
const sortKey = (name: string) => name.replace(/^@+/, "");

/** 화면에 보일 카드 순서 (가나다순이면 정렬한 사본, 아니면 저장된 순서) */
export function orderedPortraits(character: Character): Portrait[] {
  if (character.sort !== "name") return character.portraits;
  return [...character.portraits].sort((a, b) => collator.compare(sortKey(a.name), sortKey(b.name)));
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const mime = (name: string) => (name.endsWith(".webp") ? "image/webp" : "image/png");

class PortraitState {
  characters = $state<Character[]>([]);
  loaded = $state(false);
  error = $state<string | null>(null);

  /** 이미지 파일 이름 → blob URL. 한 번 읽은 이미지는 다시 읽지 않는다. */
  readonly #urls = new SvelteMap<string, string>();
  readonly #reading = new Set<string>();
  #loading: Promise<void> | null = null;
  #writer = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // 본 창에서 불러온 뒤의 변경을 잠시 모았다가 저장하고, 다른 창에 알린다.
    $effect.root(() => {
      $effect(() => {
        if (!this.loaded || !this.#writer) return;
        const contents = JSON.stringify({ version: 1, characters: this.characters } satisfies StoredPortraits);
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => {
          invoke("save_data", { name: STORE, contents }).then(
            () => {
              this.error = null;
              emit(CHANGED_EVENT).catch(() => {});
            },
            (e) => (this.error = `스탠딩 저장 실패: ${e}`),
          );
        }, 300);
      });
    });
  }

  /** 처음 한 번 목록을 읽는다. `writer`: 본 창이면 true (고친 것을 저장함) */
  load(writer: boolean): Promise<void> {
    this.#writer ||= writer;
    this.#loading ??= this.reload();
    return this.#loading;
  }

  /** 목록을 다시 읽는다 (따로 띄운 창이 변경 알림을 받았을 때). */
  async reload() {
    try {
      const raw = await invoke<string | null>("load_data", { name: STORE });
      const data = raw ? (JSON.parse(raw) as StoredPortraits) : null;
      this.characters = (data?.characters ?? []).map((c) => ({ id: c.id, name: c.name, portraits: c.portraits ?? [], sort: c.sort === "name" ? "name" : undefined }));
      this.error = null;
    } catch (e) {
      this.error = `스탠딩을 불러오지 못했습니다: ${e}`;
    }
    this.loaded = true;
    this.#forgetUnused();
  }

  character(id: string | null | undefined): Character | undefined {
    return this.characters.find((c) => c.id === id);
  }

  /** 이미지 blob URL (아직 안 읽었으면 undefined — `want`로 읽게 한다) */
  url(image: string): string | undefined {
    return this.#urls.get(image);
  }

  /** 보이는 캐릭터의 이미지만 읽는다. 이미 읽었거나 읽는 중이면 넘어간다. */
  want(images: string[]) {
    for (const name of images) {
      if (this.#urls.has(name) || this.#reading.has(name)) continue;
      this.#reading.add(name);
      invoke<ArrayBuffer>("load_portrait_image", { name })
        .then((bytes) => this.#urls.set(name, URL.createObjectURL(new Blob([bytes], { type: mime(name) }))))
        .catch((e) => console.warn("스탠딩 이미지를 읽지 못했습니다:", name, e))
        .finally(() => this.#reading.delete(name));
    }
  }

  /** 목록에 없는 이미지의 blob URL을 놓아 준다 (메모리) */
  #forgetUnused() {
    const used = new Set(this.characters.flatMap((c) => c.portraits.map((p) => p.image)));
    for (const [name, url] of this.#urls) {
      if (used.has(name)) continue;
      URL.revokeObjectURL(url);
      this.#urls.delete(name);
    }
  }

  async #writeImage(blob: Blob, ext: "webp" | "png"): Promise<string> {
    const image = `${newId()}.${ext}`;
    await invoke("save_portrait_image", new Uint8Array(await blob.arrayBuffer()), { headers: { "x-file-name": image } });
    this.#urls.set(image, URL.createObjectURL(blob));
    return image;
  }

  #deleteImages(images: string[]) {
    if (!images.length) return;
    invoke("delete_portrait_images", { names: images }).catch((e) => console.warn("스탠딩 이미지를 지우지 못했습니다:", e));
    for (const name of images) {
      const url = this.#urls.get(name);
      if (url) URL.revokeObjectURL(url);
      this.#urls.delete(name);
    }
  }

  // ── 고치기 (본 창에서만) ──

  addCharacter(name: string): string {
    const character: Character = { id: newId(), name: name.trim() || "새 캐릭터", portraits: [] };
    this.characters.push(character);
    return character.id;
  }

  renameCharacter(character: Character, name: string) {
    character.name = name;
  }

  removeCharacter(character: Character) {
    this.characters = this.characters.filter((c) => c !== character);
    this.#deleteImages(character.portraits.map((p) => p.image));
  }

  /** 자른 이미지를 저장하고 카드를 맨 뒤에 더한다. */
  async addPortrait(character: Character, name: string, blob: Blob, ext: "webp" | "png") {
    const image = await this.#writeImage(blob, ext);
    character.portraits.push({ id: newId(), name, image });
  }

  /** 다시 자른 이미지로 바꾼다 (새 파일을 쓰고 옛 파일은 지움). */
  async replaceImage(portrait: Portrait, blob: Blob, ext: "webp" | "png") {
    const old = portrait.image;
    portrait.image = await this.#writeImage(blob, ext);
    this.#deleteImages([old]);
  }

  renamePortrait(portrait: Portrait, name: string) {
    portrait.name = name;
  }

  movePortrait(character: Character, portrait: Portrait, step: -1 | 1) {
    const list = character.portraits;
    const i = list.indexOf(portrait);
    const j = i + step;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
  }

  /** 끌어다 놓기: 카드를 직접 순서의 `to` 자리로 옮긴다 (옮기기 전 목록 기준 위치). */
  movePortraitTo(character: Character, portrait: Portrait, to: number) {
    const list = character.portraits;
    const from = list.indexOf(portrait);
    if (from < 0) return;
    const target = Math.max(0, Math.min(list.length - 1, from < to ? to - 1 : to));
    if (target === from) return;
    list.splice(from, 1);
    list.splice(target, 0, portrait);
  }

  setSort(character: Character, sort: "custom" | "name") {
    character.sort = sort === "name" ? "name" : undefined;
  }

  removePortrait(character: Character, portrait: Portrait) {
    character.portraits = character.portraits.filter((p) => p !== portrait);
    this.#deleteImages([portrait.image]);
  }
}

export const portraits = new PortraitState();
