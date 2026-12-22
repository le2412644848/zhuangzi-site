"use client";

import { useEffect, useState } from "react";

import { chapterOf, deskHref, deskKey, validSelection } from "./desk";
import { getHighlights, inkSource, legacyHighlights, mergeHighlights, storeHighlights } from "./highlights";
import { passageHref, passageLabel, validPassage } from "./passage-number";
import { getAllProgress, getReadingHistory, mergeReadingData, validRecordTime } from "./reading-progress";

export interface Manuscript {
  text: string;
  createdAt: number;
  previous?: { text: string; createdAt: number }[];
}

interface NoteLocation {
  passageId: string;
  chapterId: string;
}

export type Annotation = Manuscript & NoteLocation;
export type DeskNote = Manuscript & { passages: string[] };

const STORAGE_KEY = "zhuangzi-annotations";
const DESK_NOTES = "zhuangzi-desk-notes";

function revise(text: string, current?: Manuscript): Manuscript {
  return {
    text,
    createdAt: Date.now(),
    ...(current ? {
      previous: [{ text: current.text, createdAt: current.createdAt }, ...(current.previous ?? [])],
    } : {}),
  };
}

export function getAnnotations(strict = false): Record<string, Annotation> {
  if (typeof window === "undefined") return {};
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const notes: Record<string, Annotation> | null = data ? JSON.parse(data) : null;
    if (data === null) return {};
    if (!notes || typeof notes !== "object" || Array.isArray(notes)) throw new Error("Invalid local notes");
    const result: Record<string, Annotation> = {};
    for (const [key, note] of Object.entries(notes)) {
      if (!validDraft(note) || !validPassage(note.chapterId, note.passageId) ||
        key !== `${note.chapterId}::${note.passageId}`) continue;
      // 一条坏旧稿不应让整份批注或同篇其他手记打不开。
      if (Array.isArray(note.previous)) note.previous = note.previous.filter(validDraft);
      else delete note.previous;
      result[key] = note;
    }
    return result;
  } catch (error) {
    if (strict) throw error;
    return {};
  }
}

export function saveAnnotation(
  chapterId: string,
  passageId: string,
  text: string
) {
  if (!validPassage(chapterId, passageId)) throw new Error("Invalid passage");
  const annotations = getAnnotations(true);
  const key = `${chapterId}::${passageId}`;
  const current = annotations[key];
  if (current?.text === text) return current;
  annotations[key] = { passageId, chapterId, ...revise(text, current) };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(annotations));
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
  return annotations[key];
}

export function deleteAnnotation(chapterId: string, passageId: string) {
  const annotations = getAnnotations(true);
  const key = `${chapterId}::${passageId}`;
  delete annotations[key];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(annotations));
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
}

export function getAnnotation(chapterId: string, passageId: string): Annotation | null {
  const annotations = getAnnotations();
  const key = `${chapterId}::${passageId}`;
  return annotations[key] || null;
}

/** React hook for annotations */
export function useAnnotation(chapterId: string, passageId: string) {
  const [annotation, setAnnotation] = useState<Annotation | null>(null);

  useEffect(() => {
    const refresh = () => setAnnotation(getAnnotation(chapterId, passageId));
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("zhuangzi:inscribed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("zhuangzi:inscribed", refresh);
    };
  }, [chapterId, passageId]);

  const save = (text: string) => {
    const result = saveAnnotation(chapterId, passageId, text);
    setAnnotation(result);
  };

  const remove = () => {
    deleteAnnotation(chapterId, passageId);
    setAnnotation(null);
  };

  return { annotation, save, remove };
}

/** Export all annotations as a shareable JSON string */
export function exportAnnotations(): string {
  return JSON.stringify(getAnnotations());
}

function validDraft(value: unknown): value is Pick<Manuscript, "text" | "createdAt"> {
  return !!value && typeof value === "object" && "text" in value && typeof value.text === "string" &&
    "createdAt" in value && validRecordTime(value.createdAt);
}

function validDeskDraft(value: unknown): boolean {
  return validDraft(value) && !!value.text.trim();
}

function mergeManuscripts<T extends object>(
  into: Record<string, Manuscript & T>,
  data: unknown,
  address: (key: string, note: Manuscript & T) => T | null,
  acceptDraft: (draft: unknown) => boolean = validDraft,
) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid manuscripts");
  let changed = 0;
  let conflicts = 0;
  let merged = 0;
  let skipped = 0;
  let invalid = 0;
  for (const [key, incoming] of Object.entries(data as Record<string, Manuscript & T>)) {
    const target = acceptDraft(incoming) && address(key, incoming);
    if (!target || (incoming.previous !== undefined && !Array.isArray(incoming.previous))) {
      invalid++;
      continue;
    }
    const local = into[key];
    // 同时写下的两份不同文字也要保留。稳定排序让同刻的本机稿在前，不用导入日期重写年鉴。
    const drafts = new Map<string, Pick<Manuscript, "text" | "createdAt">>();
    const collect = (note: Manuscript) => {
      for (const draft of [note, ...(note.previous ?? [])]) {
        // 旧稿也可能按时间排成正文，必须用相同规则校验。
        if (!acceptDraft(draft)) { invalid++; continue; }
        const { text, createdAt } = draft;
        drafts.set(`${createdAt}:${text}`, { text, createdAt });
      }
    };
    if (local) collect(local);
    const before = drafts.size;
    collect(incoming);
    if (before === drafts.size) { skipped++; continue; }
    const [latest, ...previous] = [...drafts.values()].sort((a, b) => b.createdAt - a.createdAt);
    into[key] = { ...target, ...latest!, ...(previous.length ? { previous } : {}) };
    changed++;
    if (local) merged++;
    if (local && local.text !== incoming.text) conflicts++;
  }
  return { changed, conflicts, merged, skipped, invalid };
}

function mergeAnnotations(into: Record<string, Annotation>, data: unknown) {
  return mergeManuscripts<NoteLocation>(into, data, (key, { chapterId, passageId }) =>
    validPassage(chapterId, passageId) && key === `${chapterId}::${passageId}` ? { chapterId, passageId } : null);
}

function mergeDeskNotes(into: Record<string, DeskNote>, data: unknown) {
  return mergeManuscripts<{ passages: string[] }>(into, data, (key, { passages }) =>
    validSelection(passages, 2) && deskKey(passages) === key
      ? { passages: into[key]?.passages ?? passages } : null, validDeskDraft);
}

// 锁减少交错写入，但另一标签页拿到锁时，localStorage 的副本仍可能没有更新。
export async function withDeskWrite<T>(write: () => T): Promise<T> {
  return navigator.locks ? navigator.locks.request(DESK_NOTES, write) : write();
}

function readDesk() {
  const notes: Record<string, DeskNote> = {};
  const sources = new Map<string, string[]>();
  const collect = (note: DeskNote) => {
    if (!validDeskDraft(note) || (note.previous !== undefined &&
        (!Array.isArray(note.previous) || !note.previous.every(validDraft)))) {
      throw new Error("Invalid local desk note");
    }
    const key = deskKey(note.passages);
    if (notes[key]) mergeDeskNotes(notes, { [key]: note });
    else notes[key] = note;
    return key;
  };

  // 每次落笔用独立的键。并发的两稿都可读；同刻时按键稳定排序，不依赖浏览器枚举顺序。
  const branches: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const name = localStorage.key(i);
    if (name?.startsWith(`${DESK_NOTES}:`)) branches.push(name);
  }
  for (const name of branches.sort()) {
    const raw = localStorage.getItem(name);
    if (raw === null) continue;
    const key = collect(JSON.parse(raw));
    const group = sources.get(key) ?? [];
    group.push(name);
    sources.set(key, group);
  }

  // 兼读旧的整本记录，不因查阅或预览备份而迁移、改写它。
  const legacy: Record<string, DeskNote> = JSON.parse(localStorage.getItem(DESK_NOTES) ?? "{}");
  if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) throw new Error("Invalid local desk notes");
  for (const [key, note] of Object.entries(legacy)) {
    if (collect(note) !== key) throw new Error("Invalid local desk key");
  }
  return { notes, sources, legacy };
}

function storeDeskNote(note: DeskNote, sources: string[] = []) {
  // 新稿含已读的全部旧稿。先写成功，再收起本次确实合入的分支，不动尚未读到的并发稿。
  const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
  localStorage.setItem(`${DESK_NOTES}:${id}`, JSON.stringify(note));
  for (const name of sources) localStorage.removeItem(name);
}

export function getDeskNotes(): Record<string, DeskNote> {
  return readDesk().notes;
}

export function saveDeskNote(ids: string[], text: string) {
  const key = deskKey(ids);
  const { notes, sources } = readDesk();
  const current = notes[key];
  if (!text.trim()) throw new Error("Empty note");
  if (current?.text === text.trim()) return current;
  const note = { passages: ids, ...revise(text.trim(), current) };
  storeDeskNote(note, sources.get(key));
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
  return note;
}

export function deleteDeskNote(ids: string[]) {
  const key = deskKey(ids);
  const { sources, legacy } = readDesk();
  if (legacy[key]) {
    delete legacy[key];
    localStorage.setItem(DESK_NOTES, JSON.stringify(legacy));
  }
  for (const name of sources.get(key) ?? []) localStorage.removeItem(name);
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
}

export function importAnnotations(json: string): number {
  try {
    const existing = getAnnotations(true);
    const { changed } = mergeAnnotations(existing, JSON.parse(json));
    if (changed) localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    return changed;
  } catch {
    return 0;
  }
}

/** 与书斋同步链接一致，只把读者主动分享的这一稿放进片段，不随 HTTP 请求发出。 */
export function getShareableAnnotationUrl(chapterId: string, passageId: string, text: string): string {
  const params = new URLSearchParams({
    ch: chapterId,
    p: passageId,
    a: text,
  });
  return `${window.location.origin}/annotations/#${params.toString()}`;
}

/** 兼读旧版查询参数。URLSearchParams 已经解码，含百分号的原文不再二次处理。 */
export function parseSharedAnnotation(source?: string) {
  if (source === undefined && typeof window === "undefined") return null;
  const params = new URLSearchParams(source ?? (window.location.hash.slice(1) || window.location.search));
  const ch = params.get("ch");
  const p = params.get("p");
  const a = params.get("a");
  if (ch && p && a && validPassage(ch, p)) {
    return { chapterId: ch, passageId: p, text: a };
  }
  return null;
}

const BOOKMARK_KEY = "zhuangzi-bookmarks";

export interface Bookmark {
  chapterId: string;
  passageId: string;
  chapterTitle: string;
  preview: string;
  createdAt: number;
}

function validBookmark(b: Bookmark) {
  return !!b && validPassage(b.chapterId, b.passageId) && typeof b.preview === "string" &&
    (b.chapterTitle === undefined || typeof b.chapterTitle === "string") && validRecordTime(b.createdAt);
}

export function getBookmarks(strict = false): Bookmark[] {
  if (typeof window === "undefined") return [];
  try {
    const data = localStorage.getItem(BOOKMARK_KEY);
    const bookmarks = data ? JSON.parse(data) : null;
    if (data === null) return [];
    if (!Array.isArray(bookmarks)) throw new Error("Invalid local bookmarks");
    return bookmarks.filter(validBookmark);
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}

export function toggleBookmark(chapterId: string, passageId: string, chapterTitle: string, preview: string): boolean {
  if (!validPassage(chapterId, passageId)) throw new Error("Invalid passage");
  const bookmarks = getBookmarks(true);
  const idx = bookmarks.findIndex((b) => b.chapterId === chapterId && b.passageId === passageId);
  if (idx >= 0) {
    bookmarks.splice(idx, 1);
  } else {
    bookmarks.push({ chapterId, passageId, chapterTitle, preview: [...preview].slice(0, 100).join(""), createdAt: Date.now() });
  }
  localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
  return idx < 0;
}

export function isBookmarked(chapterId: string, passageId: string): boolean {
  return getBookmarks().some((b) => b.chapterId === chapterId && b.passageId === passageId);
}

function mergeBookmarks(into: Bookmark[], data: unknown) {
  if (!Array.isArray(data)) throw new Error("Invalid bookmarks");
  const known = new Set(into.map((b) => `${b.chapterId}::${b.passageId}`));
  const before = into.length;
  let invalid = 0;
  for (const b of data) {
    if (!validBookmark(b)) { invalid++; continue; }
    const key = `${b.chapterId}::${b.passageId}`;
    if (known.has(key)) continue;
    into.push(b);
    known.add(key);
  }
  const added = into.length - before;
  return { added, invalid, skipped: data.length - added - invalid };
}

export function importBookmarks(json: string): number {
  try {
    const existing = getBookmarks(true);
    const { added: count } = mergeBookmarks(existing, JSON.parse(json));
    if (count) localStorage.setItem(BOOKMARK_KEY, JSON.stringify(existing));
    return count;
  } catch {
    return 0;
  }
}

/** 一键导出批注、收藏及两个读本的续读与读毕状态。 */
export function exportUserData(): string {
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    annotations: getAnnotations(true),
    comparisons: getDeskNotes(),
    bookmarks: getBookmarks(true),
    highlights: getHighlights(),
    visits: getReadingHistory(),
    progress: getAllProgress(),
  });
}

export interface ImportResult {
  added: number;
  merged: number;
  skipped: number;
  invalid: number;
  annotations: number;
  comparisons: number;
  conflicts: number;
  bookmarks: number;
  highlights: number;
  visits: number;
  progress: number;
}

/** 备份与同步共用校验和合并。预览不落盘；确认时重新读取本机稿，避免覆盖另一标签页的新笔记。 */
export function importUserData(json: string, preview = false): ImportResult | null {
  const notes = getAnnotations(true);
  const desk = readDesk();
  const comparisons = { ...desk.notes };
  const saved = getBookmarks(true);
  const ink = getHighlights();
  let data: Record<string, unknown>;
  let writings, groups, clippings, marks;
  try {
    data = JSON.parse(json);
    if (!data || (data.version !== undefined && data.version !== 1) ||
      !["annotations", "comparisons", "bookmarks", "highlights", "visits", "progress"].some((k) => data[k] !== undefined) ||
      (data.visits !== undefined && !Array.isArray(data.visits)) ||
      (data.progress !== undefined && !Array.isArray(data.progress))) return null;
    writings = mergeAnnotations(notes, data.annotations === undefined ? {} : data.annotations);
    groups = mergeDeskNotes(comparisons, data.comparisons === undefined ? {} : data.comparisons);
    clippings = mergeBookmarks(saved, data.bookmarks === undefined ? [] : data.bookmarks);
    marks = mergeHighlights(ink, data.highlights === undefined ? legacyHighlights(data.annotations) : data.highlights);
  } catch {
    return null;
  }
  const activity = mergeReadingData(data.visits ?? [], data.progress ?? [], preview);
  const merged = writings.merged + groups.merged + activity.merged;
  const result = {
    annotations: writings.changed, comparisons: groups.changed, conflicts: writings.conflicts + groups.conflicts,
    bookmarks: clippings.added, highlights: marks.added,
    visits: activity.visits, progress: activity.progress, merged,
    added: writings.changed + groups.changed + clippings.added + marks.added + activity.visits + activity.progress - merged,
    skipped: writings.skipped + groups.skipped + clippings.skipped + marks.skipped + activity.skipped,
    invalid: writings.invalid + groups.invalid + clippings.invalid + marks.invalid + activity.invalid,
  };
  if (preview) return result;
  if (result.annotations) localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  for (const [key, note] of Object.entries(comparisons)) {
    if (note !== desk.notes[key]) storeDeskNote(note, desk.sources.get(key));
  }
  if (result.bookmarks) localStorage.setItem(BOOKMARK_KEY, JSON.stringify(saved));
  if (result.highlights) storeHighlights(ink);
  window.dispatchEvent(new Event("zhuangzi:inscribed"));
  return result;
}

/**
 * 导出带 YAML Frontmatter 的 Obsidian 兼容 Markdown 札记
 */
export function exportObsidianMarkdown(
  chapterTitleLookup: (id: string) => string
): string {
  const bookmarks = getBookmarks();
  const annotations = getAnnotations();
  const highlights = Object.entries(getHighlights());
  const comparisons = Object.values(getDeskNotes());
  const today = new Date().toISOString().slice(0, 10);

  const chapterIds = Array.from(
    new Set([
      ...bookmarks.map((b) => b.chapterId),
      ...Object.values(annotations).map((a) => a.chapterId),
      ...highlights.map(([key]) => key.split("::")[0]!),
    ])
  );

  let md = `---
title: 《南华全书》研读札记
date: ${today}
tags:
  - 庄子
  - 南华真经
  - 读书笔记
---

# 《南华全书》研读札记与藏修朱批

> 「乘天地之正，而御六气之辩，以游无穷者，彼且恶乎待哉！」
> 本札记由「《庄子》数字典藏 · 我的书斋」自动汇纂导出，兼容 Obsidian / Notion / Logseq 格式。

`;

  if (comparisons.length) {
    md += "## 对读札记\n\n";
    for (const note of comparisons) {
      const labels = note.passages.map((id) => {
        const chapter = chapterOf(id);
        return `《${chapterTitleLookup(chapter)}》${passageLabel(chapter, id)}`;
      });
      md += `### [${labels.join(" · ")}](${deskHref(note.passages)})\n\n`;
      for (const draft of [note, ...(note.previous ?? [])]) {
        md += `${draft === note ? "札记" : "旧稿"}（${new Date(draft.createdAt).toLocaleString("zh-CN")}）\n\n> ${draft.text.replaceAll("\n", "\n> ")}\n\n`;
      }
    }
  }

  if (!chapterIds.length && !comparisons.length) {
    md += `*书斋暂无收藏或批注记录。*\n`;
    return md;
  }

  for (const chId of chapterIds) {
    const title = chapterTitleLookup(chId);
    const chBookmarks = bookmarks.filter((b) => b.chapterId === chId);
    const chAnnotations = Object.values(annotations).filter((a) => a.chapterId === chId);

    md += `\n## 《${title}》\n\n`;
    const marks = highlights.filter(([key]) => key.startsWith(`${chId}::`));
    if (marks.length) {
      md += "### 朱笔圈点\n\n";
      for (const [key, items] of marks) {
        const id = key.split("::")[1]!;
        for (const item of items) {
          const { href, label } = inkSource(chId, id, item.translation);
          md += `- [${passageLabel(chId, id)}](${href})${item.translation ? `（${label}）` : ""}：${item.text}\n`;
        }
      }
      md += "\n";
    }

    if (chBookmarks.length > 0) {
      md += `### 📌 妙句摘藏（${chBookmarks.length} 条）\n\n`;
      chBookmarks.forEach((b) => {
        const dateStr = new Date(b.createdAt).toLocaleDateString("zh-CN");
        md += `> ${b.preview}……\n\n`;
        md += `- 收藏于 ${dateStr} · [${passageLabel(b.chapterId, b.passageId)}](${passageHref(b.chapterId, b.passageId)})\n\n`;
      });
    }

    if (chAnnotations.length > 0) {
      md += `### ✍️ 朱笔眉批（${chAnnotations.length} 条）\n\n`;
      chAnnotations.forEach((a) => {
        const dateStr = new Date(a.createdAt).toLocaleDateString("zh-CN");
        md += `- **批注**（${dateStr}） · [${passageLabel(a.chapterId, a.passageId)}](${passageHref(a.chapterId, a.passageId)})：\n`;
        md += `  > ${a.text}\n\n`;
        for (const draft of a.previous ?? []) {
          md += `  - 旧稿（${new Date(draft.createdAt).toLocaleDateString("zh-CN")}）：${draft.text}\n\n`;
        }
      });
    }
  }

  return md;
}

/** 跨端同步码前缀 */
export const SYNC_CODE_PREFIX = "ZZSYNC1:";

function utf8ToBase64(str: string): string {
  return btoa(
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16))
    )
  );
}

function base64ToUtf8(b64: string): string {
  return decodeURIComponent(
    Array.prototype.map
      .call(atob(b64), (c: string) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
}

/**
 * 将 bookmarks、annotations 以及 reading history 打包为零后端跨端同步码
 */
export function encodeSyncCode(): string {
  if (typeof window === "undefined") return "";
  try {
    const bookmarks = getBookmarks(true);
    const annotations = getAnnotations(true);
    const payload = {
      v: 1,
      t: Date.now(),
      bm: bookmarks,
      an: annotations,
      desk: getDeskNotes(),
      ink: getHighlights(),
      hi: getReadingHistory(),
      progress: getAllProgress(),
    };
    const json = JSON.stringify(payload);
    return `${SYNC_CODE_PREFIX}${utf8ToBase64(json)}`;
  } catch {
    return "";
  }
}

/**
 * 解码并合并跨端同步码，自动合入 bookmarks、annotations 与 reading history
 */
export function decodeAndImportSyncCode(code: string, preview = false): ImportResult | null {
  if (typeof window === "undefined") return null;
  let backup;
  try {
    let cleanCode = code.trim();
    if (cleanCode.startsWith(SYNC_CODE_PREFIX)) {
      cleanCode = cleanCode.slice(SYNC_CODE_PREFIX.length);
    }
    const json = base64ToUtf8(cleanCode);
    const data = JSON.parse(json);
    if (data?.v !== 1) return null;
    backup = JSON.stringify({
      version: 1, bookmarks: data.bm, annotations: data.an, comparisons: data.desk, highlights: data.ink,
      visits: data.hi, progress: data.progress,
    });
  } catch {
    return null;
  }
  return importUserData(backup, preview);
}
