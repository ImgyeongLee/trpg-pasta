// GM 메모 다루기: 추가·지우기·열기, 열어 둔 메모. (서식·세이브 변환은 format.ts)

import { scenario } from "$lib/scenario/state.svelte";
import type { GmNote } from "./types";

export { HIGHLIGHTS, NOTE_COLORS, noteColor, plainText, sanitize, TEXT_COLORS } from "./format";

const newId = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** 열어 둔 메모, 편집 중인지, 메모마다의 스크롤 위치 (앱이 켜져 있는 동안만, 메모 페이지·복사 페이지가 함께 쓴다) */
export const noteView = $state<{ openId: string | null; editing: boolean; scroll: Record<string, number> }>({ openId: null, editing: false, scroll: {} });

/** 메모를 읽기 화면으로 연다 (「편집하기」를 눌러야 편집) */
export function open(id: string) {
  noteView.openId = id;
  noteView.editing = false;
}

export const openNote = (): GmNote | undefined => scenario.notes.find((n) => n.id === noteView.openId);

export function addNote(): GmNote {
  scenario.notes.unshift({ id: newId(), title: "", html: "", updatedAt: Date.now() });
  const note = scenario.notes[0];
  noteView.openId = note.id;
  noteView.editing = true; // 새 메모는 바로 쓴다
  return note;
}

export function removeNote(note: GmNote) {
  scenario.notes = scenario.notes.filter((n) => n.id !== note.id);
  if (noteView.openId === note.id) noteView.openId = null;
}

export function touch(note: GmNote) {
  note.updatedAt = Date.now();
}
