// 그룹 태그: 프리셋(핸드아웃·성공 판정·실패 판정·GM 정보) + 사람이 만든 태그(이름·색).
// 만든 태그는 이 컴퓨터(localStorage)에 두고, 세이브 파일에도 쓰인 것만 함께 넣어 다른 곳에서 열어도 보이게 한다.
// 프리셋은 이름·색과 모아보기(핸드아웃 제외)만 바꿀 수 있고(이 컴퓨터에만 저장), 역할(핸드아웃 늘 모으기·GM 정보 복사 제외)은 id로 정해져 그대로다.

export interface GroupTag {
  id: string;
  name: string;
  /** #rrggbb */
  color: string;
  preset?: boolean;
  /** 채팅 매크로 아래 모아보기에 이 태그 그룹을 모은다 (핸드아웃은 늘 모이므로 쓰지 않음) */
  collect?: boolean;
  /** GM만 보는 태그: 이 태그가 붙은 그룹은 복사되지 않고 텍스트 내보내기에서도 빠진다 (GM용으로 뽑을 때만 ※ GM:) */
  secret?: boolean;
}

export const PRESET_TAGS: GroupTag[] = [
  { id: "handout", name: "핸드아웃", color: "#e2b100", preset: true },
  { id: "success", name: "성공 판정", color: "#78c43a", preset: true },
  { id: "failure", name: "실패 판정", color: "#ee6fa0", preset: true },
  { id: "gm", name: "GM 정보", color: "#3b82d6", preset: true, secret: true },
];

/** 핸드아웃 태그 id (채팅 매크로 아래에 모아 보이는 태그) */
export const HANDOUT_TAG = "handout";

/** GM 정보 태그 id */
export const GM_TAG = "gm";

/** 새 태그에 고를 수 있는 색 */
export const TAG_SWATCHES = ["#e2b100", "#78c43a", "#ee6fa0", "#f08a3c", "#e5534b", "#2fb3a3", "#3d8bfd", "#9b7be0", "#a8806a", "#8a939b"];

export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

const KEY = "trpg.groupTags";
const PRESET_KEY = "trpg.presetTags";

/** 프리셋 태그의 바꾼 이름·색·모아보기 (id → 바꾼 값) */
type PresetOverrides = Record<string, { name?: string; color?: string; collect?: boolean }>;

function loadOverrides(): PresetOverrides {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESET_KEY) ?? "{}");
    const out: PresetOverrides = {};
    for (const t of PRESET_TAGS) {
      const o = raw?.[t.id];
      if (!o) continue;
      const v: { name?: string; color?: string; collect?: boolean } = {};
      if (typeof o.name === "string" && o.name.trim()) v.name = o.name.trim();
      if (typeof o.color === "string" && isHexColor(o.color)) v.color = o.color;
      if (o.collect === true && t.id !== HANDOUT_TAG) v.collect = true;
      if (v.name || v.color || v.collect) out[t.id] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function load(): GroupTag[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((t) => t && typeof t.id === "string" && typeof t.name === "string" && isHexColor(t.color)) : [];
  } catch {
    return [];
  }
}

class TagStore {
  custom = $state<GroupTag[]>(load());
  overrides = $state<PresetOverrides>(loadOverrides());
  presets = $derived(PRESET_TAGS.map((t) => ({ ...t, ...this.overrides[t.id] })));
  all = $derived([...this.presets, ...this.custom]);

  /** 프리셋의 이름·색을 바꿨는지 (「기본값으로」를 보일지) */
  isEdited(id: string): boolean {
    const o = this.overrides[id];
    return !!(o?.name || o?.color);
  }

  /** 프리셋 태그를 처음 이름·색으로 (모아보기 설정은 그대로 둔다) */
  resetPreset(id: string) {
    this.#setOverride(id, { collect: this.overrides[id]?.collect });
  }

  /** 프리셋의 바꾼 값을 정리해 저장한다 (빈 값은 빼고, 아무것도 없으면 항목째 지운다) */
  #setOverride(id: string, o: { name?: string; color?: string; collect?: boolean }) {
    const clean = { ...(o.name ? { name: o.name } : {}), ...(o.color ? { color: o.color } : {}), ...(o.collect ? { collect: true } : {}) };
    const { [id]: _, ...rest } = this.overrides;
    this.overrides = Object.keys(clean).length ? { ...rest, [id]: clean } : rest;
    this.#saveOverrides();
  }

  get(id: string | undefined): GroupTag | undefined {
    return id ? this.all.find((t) => t.id === id) : undefined;
  }

  add(name: string, color: string, collect = false): string {
    const tag: GroupTag = { id: `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim(), color };
    if (collect) tag.collect = true;
    this.custom.push(tag);
    this.#save();
    return tag.id;
  }

  update(id: string, patch: { name?: string; color?: string; collect?: boolean }) {
    const preset = PRESET_TAGS.find((t) => t.id === id);
    if (preset) {
      // 기본값과 같은 값은 따로 두지 않는다. 핸드아웃은 늘 모이므로 모아보기를 두지 않는다.
      const o = { ...this.overrides[id] };
      if (patch.name?.trim()) o.name = patch.name.trim() === preset.name ? undefined : patch.name.trim();
      if (patch.color && isHexColor(patch.color)) o.color = patch.color.toLowerCase() === preset.color ? undefined : patch.color.toLowerCase();
      if (patch.collect !== undefined && id !== HANDOUT_TAG) o.collect = patch.collect;
      this.#setOverride(id, o);
      return;
    }
    const tag = this.custom.find((t) => t.id === id);
    if (!tag) return;
    if (patch.name?.trim()) tag.name = patch.name.trim();
    if (patch.color && isHexColor(patch.color)) tag.color = patch.color;
    if (patch.collect !== undefined) tag.collect = patch.collect || undefined;
    this.#save();
  }

  /** 태그를 지운다. 이 태그가 붙어 있던 그룹은 「태그 없음」으로 보인다. */
  remove(id: string) {
    this.custom = this.custom.filter((t) => t.id !== id);
    this.#save();
  }

  /** 세이브 파일에 들어 있던 태그 중 이 컴퓨터에 없는 것을 더한다. */
  adopt(tags: GroupTag[] | undefined) {
    let changed = false;
    for (const t of tags ?? []) {
      if (this.get(t.id) || !t.name || !isHexColor(t.color)) continue;
      this.custom.push({ id: t.id, name: t.name, color: t.color, ...(t.collect ? { collect: true } : {}) });
      changed = true;
    }
    if (changed) this.#save();
  }

  #saveOverrides() {
    try {
      localStorage.setItem(PRESET_KEY, JSON.stringify(this.overrides));
    } catch {
      // 저장 실패는 무시 (이번 실행 동안은 그대로 쓴다)
    }
  }

  #save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.custom));
    } catch {
      // 저장 실패는 무시 (이번 실행 동안은 그대로 쓴다)
    }
  }
}

export const tags = new TagStore();

/** 채팅 매크로 아래에 모아 보이는 태그인지: 핸드아웃은 늘, 그 밖의 태그(프리셋 포함)는 「모아보기」를 켰을 때 */
export function isCollected(tag: GroupTag): boolean {
  return tag.id === HANDOUT_TAG || !!tag.collect;
}

/** GM만 보는 그룹인지 (복사·내보내기에서 빠짐) */
export function isSecret(block: { type: string; tag?: string }): boolean {
  return block.type === "group" && !!tags.get(block.tag)?.secret;
}
