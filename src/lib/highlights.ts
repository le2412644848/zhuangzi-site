import { isTextPassage, passageHref, validPassage } from "./passage-number";

export const INK_KEY = "zhuangzi-highlights";

// Old string-only entries have neither a layer nor a position. New offsets count
// code points, not UTF-16 units: the two scripts may use different planes.
export interface Ink {
  text: string;
  start?: number;
  translation?: boolean;
}

export type Highlights = Record<string, Ink[]>;

/** 译文摘录仍指向所在段，但打开的是译读层；旧字符串圈点不猜测出处。 */
export function inkSource(chapterId: string, passageId: string, translation: Ink["translation"]) {
  const href = passageHref(chapterId, passageId);
  if (!translation) return { href, label: translation === undefined ? "旧圈点" : "原文" };
  return {
    href: href.replace("#", "?ink=translation#"),
    label: isTextPassage(passageId) ? "本站试译" : "参考译文",
  };
}

export function sameInk(a: Ink, b: Ink) {
  return a.start === b.start && a.translation === b.translation && a.text === b.text;
}

export function mergeHighlights(into: Highlights, data: unknown) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid highlights");
  let added = 0;
  let skipped = 0;
  let invalid = 0;
  for (const [key, items] of Object.entries(data)) {
    const [chapter, id] = key.split("::");
    if (!chapter || !id || !validPassage(chapter, id) || key !== `${chapter}::${id}` || !Array.isArray(items)) {
      invalid += Array.isArray(items) ? Math.max(items.length, 1) : 1;
      continue;
    }
    for (const value of items) {
      const mark: Ink = typeof value === "string" ? { text: value } : value;
      if (typeof mark?.text !== "string" || !mark.text.trim() ||
        (mark.start !== undefined && (!Number.isSafeInteger(mark.start) || mark.start < 0)) ||
        (mark.translation !== undefined && typeof mark.translation !== "boolean")) {
        invalid++;
        continue;
      }
      const list = into[key] ??= [];
      if (list.some((other) => sameInk(mark, other) || (mark.start === undefined && mark.text === other.text))) {
        skipped++;
      } else {
        list.push(mark);
        added++;
      }
    }
  }
  return { added, skipped, invalid };
}

// 旧备份仅带批注。只识别当时工具追加的独立一行，不从历史稿复活已撤销的标记。
export function legacyHighlights(notes: unknown) {
  const legacy: Record<string, string[]> = {};
  if (!notes || typeof notes !== "object") return legacy;
  for (const [key, note] of Object.entries(notes)) {
    if (typeof note?.text !== "string" || key !== `${note.chapterId}::${note.passageId}` ||
      !validPassage(note.chapterId, note.passageId)) continue;
    const matches = note.text.matchAll(/^【朱笔圈点】「(.+?)」$/gm);
    for (const [, text] of matches) (legacy[key] ??= []).push(text);
  }
  return legacy;
}

export function getHighlights(): Highlights {
  const marks: Highlights = {};
  const raw = localStorage.getItem(INK_KEY);
  if (raw === null) {
    const notes = localStorage.getItem("zhuangzi-annotations");
    if (notes?.includes("【朱笔圈点】")) mergeHighlights(marks, legacyHighlights(JSON.parse(notes)));
  } else mergeHighlights(marks, JSON.parse(raw));
  return marks;
}

export function storeHighlights(marks: Highlights) {
  localStorage.setItem(INK_KEY, JSON.stringify(marks));
  window.dispatchEvent(new Event("zhuangzi:highlights-updated"));
}

export function changeHighlight(key: string, mark: Ink, remove: boolean) {
  const [chapter, id] = key.split("::");
  if (!chapter || !id || !validPassage(chapter, id) || key !== `${chapter}::${id}`) throw new Error("Invalid passage");
  const marks = getHighlights();
  const list = (marks[key] ?? []).filter((item) => !sameInk(item, mark));
  if (!remove) list.push(mark);
  if (list.length) marks[key] = list;
  else delete marks[key];
  storeHighlights(marks);
}
