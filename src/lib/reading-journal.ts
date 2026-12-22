import type { Annotation, Bookmark } from "./annotations";
import type { ChapterLite } from "./chapter-lookup";
import { isTextPassage, passageNumberFromId } from "./passage-number";
import { type ProgressEntry, type ReadingShelf, recordedDays, type Visit } from "./reading-progress";

export interface JournalChapter extends ChapterLite {
  order: number;
  fullCount: number;
  sourceName: string;
  plate: { passageId: string; quote: string; source: string; alt: string };
}

export type JournalLeaf = ReadingShelf[string] & {
  chapter: JournalChapter;
  visit?: Visit;
  notes: Annotation[];
  bookmarks: Bookmark[];
  latest: number;
};

interface Records {
  visits: Visit[];
  progress: ProgressEntry[];
  notes: Annotation[];
  bookmarks: Bookmark[];
}

function onPage(chapter: JournalChapter, id: string) {
  if (typeof id !== "string") return false;
  if (isTextPassage(id)) {
    return id.startsWith(`${chapter.id}-t`) && Number(id.slice(chapter.id.length + 2)) <= chapter.fullCount;
  }
  const number = passageNumberFromId(chapter.id, id);
  return !!number && number <= chapter.passageCount;
}

/** 按篇归卷。只读快照，不改写旧备份；没有时间的残缺记录不拿今天补齐。 */
export function journalLeaves(chapters: JournalChapter[], records: Records): JournalLeaf[] {
  const leaves = new Map<string, JournalLeaf>();
  for (const chapter of chapters) {
    leaves.set(chapter.id, { chapter, notes: [], bookmarks: [], latest: 0 });
  }
  for (const visit of records.visits) {
    const leaf = leaves.get(visit.chapterId);
    if (!leaf) continue;
    leaf.visit = visit;
    leaf.latest = visit.timestamp;
  }
  for (const entry of records.progress) {
    const leaf = leaves.get(entry.chapterId);
    if (!leaf || (entry.passageId && !onPage(leaf.chapter, entry.passageId))) continue;
    leaf[entry.full ? "full" : "study"] = entry;
    // 撤印操作本身不是续读，不把它当作最新一篇。
    leaf.latest = Math.max(leaf.latest, entry.passageId ? entry.timestamp : 0, entry.completedAt ?? 0);
  }
  for (const bookmark of records.bookmarks) {
    const leaf = leaves.get(bookmark.chapterId);
    if (!leaf || !onPage(leaf.chapter, bookmark.passageId)) continue;
    leaf.bookmarks.push(bookmark);
    leaf.latest = Math.max(leaf.latest, bookmark.createdAt);
  }
  for (const note of records.notes) {
    const leaf = leaves.get(note.chapterId);
    if (!leaf || !onPage(leaf.chapter, note.passageId)) continue;
    leaf.notes.push(note);
    leaf.latest = Math.max(leaf.latest, note.createdAt);
  }
  for (const leaf of leaves.values()) {
    leaf.notes.sort((a, b) => b.createdAt - a.createdAt);
    leaf.bookmarks.sort((a, b) => b.createdAt - a.createdAt);
  }
  return [...leaves.values()];
}

export interface ConceptIndex {
  labels: Record<string, string>;
  tags: Record<string, string[]>;
}

interface Place {
  chapter: JournalChapter;
  passageId: string;
}

interface Writing extends Place {
  drafts: { text: string; createdAt: number; current: boolean }[];
}

export interface JournalYear {
  year: number;
  days: Set<number>;
  chapters: Map<string, { chapter: JournalChapter; days: Set<number> }>;
  seals: { chapter: JournalChapter; full: boolean; date: number }[];
  visits: { chapter: JournalChapter; visit: Visit }[];
  clippings: { chapter: JournalChapter; item: Bookmark }[];
  writings: Map<string, Writing>;
  concepts: Map<string, Place[]>;
}

/** 仅按现存的日期归档：浏览只余各篇最近一次，撤印或删除的内容不另存副本。 */
export function journalYears(leaves: JournalLeaf[], index: ConceptIndex): JournalYear[] {
  const years = new Map<number, JournalYear>();
  function volume(year: number) {
    let book = years.get(year);
    if (!book) {
      book = {
        year, days: new Set(), chapters: new Map(), seals: [], visits: [], clippings: [],
        writings: new Map(), concepts: new Map(),
      };
      years.set(year, book);
    }
    return book;
  }
  const at = (timestamp: number) => volume(new Date(timestamp).getFullYear());
  const tagged = new Set<string>();
  function tag(book: JournalYear, chapter: JournalChapter, passageId: string) {
    const key = `${book.year}:${passageId}`;
    if (tagged.has(key)) return;
    tagged.add(key);
    for (const concept of index.tags[passageId] ?? []) {
      if (!index.labels[concept]) continue;
      const evidence = book.concepts.get(concept) ?? [];
      evidence.push({ chapter, passageId });
      book.concepts.set(concept, evidence);
    }
  }

  for (const { chapter, visit, full, study, bookmarks, notes } of leaves) {
    if (visit) at(visit.timestamp).visits.push({ chapter, visit });
    for (const entry of [full, study]) {
      if (!entry) continue;
      if (entry.completedAt) {
        at(entry.completedAt).seals.push({ chapter, full: !!entry.full, date: entry.completedAt });
      }
      for (const day of recordedDays(entry)) {
        // 日序号编码的是本地日历，不是 UTC 时间戳。再按本地时区转换会在西半球跨年。
        const year = new Date(day * 86400000).getUTCFullYear();
        if (day <= 0 || !Number.isFinite(year)) continue;
        const book = volume(year);
        const row = book.chapters.get(chapter.id) ?? { chapter, days: new Set<number>() };
        row.days.add(day);
        book.chapters.set(chapter.id, row);
        book.days.add(day);
      }
    }
    for (const item of bookmarks) {
      const book = at(item.createdAt);
      book.clippings.push({ chapter, item });
      tag(book, chapter, item.passageId);
    }
    for (const note of notes) {
      const { passageId } = note;
      // 存储时旧稿由近到远，展读则从初稿到新稿，跨年的每一稿归自己的年份。
      for (const draft of [note, ...(note.previous ?? [])].reverse()) {
        const book = at(draft.createdAt);
        const row: Writing = book.writings.get(passageId) ?? { chapter, passageId, drafts: [] };
        row.drafts.push({ text: draft.text, createdAt: draft.createdAt, current: draft === note });
        book.writings.set(passageId, row);
        tag(book, chapter, passageId);
      }
    }
  }
  return [...years.values()].sort((a, b) => b.year - a.year);
}
