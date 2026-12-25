// 스탠딩 저장소 (→ specs/015). 폴더·캐릭터 목록은 앱 데이터의 portraits.json(load_data/save_data)에 바로 저장하고,
// 자른 이미지는 portraits/<파일> 로 따로 둔다. 본 창만 쓰고, 따로 띄운 창은 읽기만 한다 (두 창이 덮어쓰지 않게).
// 시나리오와는 상관없다 (시나리오를 열지 않아도 쓸 수 있음 — FR-050).
// 이 모듈은 「스탠딩」 페이지나 따로 띄운 창을 열 때만 읽힌다 (앱 시작에 영향 없음).
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { SvelteMap } from "svelte/reactivity";
import type { Character, Folder, FolderFile, Portrait, StoredPortraits } from "./types";

const STORE = "portraits";
/** 본 창이 목록을 저장한 뒤 보내는 이벤트. 따로 띄운 창은 이걸 받고 목록을 다시 읽는다. */
export const CHANGED_EVENT = "portraits:changed";
/** 폴더가 하나도 없을 때(처음·예전 목록을 옮길 때) 만드는 폴더 이름 */
export const DEFAULT_FOLDER = "기본 폴더";
export const FOLDER_EXTENSION = "trpgportraits";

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
/** 앱이 만든 이미지 파일 이름만 (Rust `valid_image_name`과 같은 규칙) */
const IMAGE_NAME = /^[a-z0-9-]{1,40}\.(png|webp)$/;

/** 저장된(또는 가져온 파일의) 캐릭터 목록을 고르게 다듬는다. 모양이 틀린 것은 건너뛴다 */
function cleanCharacters(list: unknown): Character[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((c): c is Character => !!c && typeof c === "object" && typeof c.id === "string")
    .map((c) => ({
      id: c.id,
      name: String(c.name ?? ""),
      portraits: (Array.isArray(c.portraits) ? c.portraits : [])
        .filter((p) => p && typeof p.image === "string" && IMAGE_NAME.test(p.image))
        .map((p) => ({ id: String(p.id), name: String(p.name ?? ""), image: p.image })),
      ...(c.sort === "name" ? { sort: "name" as const } : {}),
    }));
}

/** portraits.json → 폴더 목록. 판 1(`characters`만)은 「기본 폴더」 하나로 옮긴다. 폴더는 늘 하나 이상 */
export function readStored(raw: string | null): Folder[] {
  const data = raw ? (JSON.parse(raw) as Partial<StoredPortraits> & { characters?: unknown }) : null;
  let folders: Folder[] = [];
  if (Array.isArray(data?.folders)) {
    folders = data.folders
      .filter((f) => f && typeof f.id === "string")
      .map((f) => ({ id: f.id, name: String(f.name ?? ""), characters: cleanCharacters(f.characters) }));
  } else if (data?.characters) {
    folders = [{ id: newId(), name: DEFAULT_FOLDER, characters: cleanCharacters(data.characters) }];
  }
  return folders.length ? folders : [{ id: newId(), name: DEFAULT_FOLDER, characters: [] }];
}

/** 다른 폴더·가져온 파일의 캐릭터를 새 id로 복사한다. 이미지 파일은 같은 것을 함께 쓴다 */
function copyCharacters(characters: Character[]): Character[] {
  return characters.map((c) => ({
    id: newId(),
    name: c.name,
    portraits: c.portraits.map((p) => ({ id: newId(), name: p.name, image: p.image })),
    ...(c.sort === "name" ? { sort: "name" as const } : {}),
  }));
}

/** 겹치지 않는 폴더 이름 (「이름」, 「이름 2」, 「이름 3」 …) */
function uniqueName(name: string, taken: string[]): string {
  if (!taken.includes(name)) return name;
  let n = 2;
  while (taken.includes(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

class PortraitState {
  folders = $state<Folder[]>([]);
  loaded = $state(false);
  error = $state<string | null>(null);

  /** 이미지 파일 이름 → blob URL. 한 번 읽은 이미지는 다시 읽지 않는다. */
  readonly #urls = new SvelteMap<string, string>();
  readonly #reading = new Set<string>();
  #loading: Promise<void> | null = null;
  /** 본 창이고 목록을 제대로 읽었으면 true (저장 effect가 이 값도 지켜봄) */
  #writer = $state(false);
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // 본 창에서 불러온 뒤의 변경을 잠시 모았다가 저장하고, 다른 창에 알린다.
    $effect.root(() => {
      $effect(() => {
        if (!this.loaded || !this.#writer) return;
        const contents = JSON.stringify({ version: 2, folders: this.folders } satisfies StoredPortraits);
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
    this.#loading ??= this.reload().then(() => {
      // 읽지 못한 목록을 빈 목록으로 덮어쓰지 않게, 읽기에 실패하면 본 창도 저장하지 않는다
      if (!this.error) this.#writer ||= writer;
    });
    return this.#loading;
  }

  /** 목록을 다시 읽는다 (따로 띄운 창이 변경 알림을 받았을 때). */
  async reload() {
    try {
      this.folders = readStored(await invoke<string | null>("load_data", { name: STORE }));
      this.error = null;
    } catch (e) {
      this.error = `스탠딩을 불러오지 못했습니다: ${e}`;
    }
    this.loaded = true;
    this.#forgetUnused();
  }

  folder(id: string | null | undefined): Folder | undefined {
    return this.folders.find((f) => f.id === id);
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

  #usedImages(): Set<string> {
    return new Set(this.folders.flatMap((f) => f.characters.flatMap((c) => c.portraits.map((p) => p.image))));
  }

  /** 목록에 없는 이미지의 blob URL을 놓아 준다 (메모리) */
  #forgetUnused() {
    const used = this.#usedImages();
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

  /** 목록에서 뺀 이미지 중 어느 폴더도 쓰지 않는 것만 지운다 (복사해 온 캐릭터는 같은 파일을 함께 씀) */
  #release(images: string[]) {
    const used = this.#usedImages();
    const unused = [...new Set(images)].filter((name) => !used.has(name));
    if (!unused.length) return;
    invoke("delete_portrait_images", { names: unused }).catch((e) => console.warn("스탠딩 이미지를 지우지 못했습니다:", e));
    for (const name of unused) {
      const url = this.#urls.get(name);
      if (url) URL.revokeObjectURL(url);
      this.#urls.delete(name);
    }
  }

  // ── 폴더 (본 창에서만) ──

  addFolder(name: string): string {
    const folder: Folder = { id: newId(), name: uniqueName(name.trim() || "새 폴더", this.folders.map((f) => f.name)), characters: [] };
    this.folders.push(folder);
    return folder.id;
  }

  renameFolder(folder: Folder, name: string) {
    folder.name = name;
  }

  /** 폴더와 그 안의 캐릭터를 지운다. 마지막 폴더였으면 빈 「기본 폴더」를 새로 둔다 */
  removeFolder(folder: Folder) {
    this.folders = this.folders.filter((f) => f !== folder);
    if (!this.folders.length) this.folders.push({ id: newId(), name: DEFAULT_FOLDER, characters: [] });
    this.#release(folder.characters.flatMap((c) => c.portraits.map((p) => p.image)));
  }

  /** 다른 폴더의 캐릭터를 복사해 맨 뒤에 더한다 (원래 폴더는 그대로). 더한 캐릭터를 돌려준다 */
  copyCharactersInto(folder: Folder, characters: Character[]): Character[] {
    const copies = copyCharacters(characters);
    folder.characters.push(...copies);
    return copies;
  }

  /** 폴더 하나를 이미지까지 한 파일로 저장한다 (저장 창). 저장한 경로, 취소하면 null */
  exportFolder(folder: Folder): Promise<string | null> {
    const file: FolderFile = { name: folder.name, characters: $state.snapshot(folder.characters) as Character[] };
    const fileName = `${(folder.name.trim() || "스탠딩").replace(/[\\/:*?"<>|]/g, "_")}.${FOLDER_EXTENSION}`;
    return invoke<string | null>("export_portrait_folder", new TextEncoder().encode(JSON.stringify(file)), {
      headers: { "x-file-name": encodeURIComponent(fileName) },
    });
  }

  /** 폴더 파일을 골라(열기 창) 새 폴더로 더한다. 새 폴더 id, 취소하면 null */
  async importFolder(): Promise<string | null> {
    const json = await invoke<string | null>("import_portrait_folder");
    if (json == null) return null;
    const file = JSON.parse(json) as Partial<FolderFile>;
    const characters = copyCharacters(cleanCharacters(file.characters));
    const name = uniqueName(String(file.name ?? "").trim() || "가져온 폴더", this.folders.map((f) => f.name));
    const folder: Folder = { id: newId(), name, characters };
    this.folders.push(folder);
    return folder.id;
  }

  // ── 캐릭터·카드 (본 창에서만) ──

  addCharacter(folder: Folder, name: string): string {
    const character: Character = { id: newId(), name: name.trim() || "새 캐릭터", portraits: [] };
    folder.characters.push(character);
    return character.id;
  }

  renameCharacter(character: Character, name: string) {
    character.name = name;
  }

  removeCharacter(folder: Folder, character: Character) {
    folder.characters = folder.characters.filter((c) => c !== character);
    this.#release(character.portraits.map((p) => p.image));
  }

  /** 자른 이미지를 저장하고 카드를 맨 뒤에 더한다. */
  async addPortrait(character: Character, name: string, blob: Blob, ext: "webp" | "png") {
    const image = await this.#writeImage(blob, ext);
    character.portraits.push({ id: newId(), name, image });
  }

  /** 다시 자른 이미지로 바꾼다 (새 파일을 쓰고, 옛 파일은 다른 폴더가 쓰지 않으면 지움). */
  async replaceImage(portrait: Portrait, blob: Blob, ext: "webp" | "png") {
    const old = portrait.image;
    portrait.image = await this.#writeImage(blob, ext);
    this.#release([old]);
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
    this.#release([portrait.image]);
  }
}

export const portraits = new PortraitState();
