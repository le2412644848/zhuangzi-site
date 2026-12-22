import { isTextPassage, passageLabel, validChapter, validPassage } from "./passage-number";

const STORAGE_KEY = "zhuangzi-reading-progress";
const HISTORY_KEY = "reading_history";
const OLD_HISTORY_KEY = "zhuangzi-reading-history";

export interface Visit {
  chapterId: string;
  chapterTitle: string;
  timestamp: number;
  full?: boolean;
}

export interface ProgressEntry extends Visit {
  passageId: string;
  scrollTop: number;
  readingDays?: number[];
  completedAt?: number;
  completionUpdatedAt?: number;
}

export type ReadingShelf = Record<string, { full?: ProgressEntry; study?: ProgressEntry }>;

export function validRecordTime(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && Number.isFinite(new Date(value).getTime());
}

function validVisit(value: unknown): value is Visit {
  if (!value || typeof value !== "object") return false;
  const v = value as Visit;
  return validChapter(v.chapterId) && (v.full === undefined || typeof v.full === "boolean")
    && typeof v.chapterTitle === "string" && validRecordTime(v.timestamp);
}

function mergeVisits(visits: unknown[]): Visit[] {
  const unique = new Map<string, Visit>();
  for (const v of visits) {
    if (!validVisit(v) || (unique.get(v.chapterId)?.timestamp ?? -1) >= v.timestamp) continue;
    // 旧版每次打开都写 progress:100，不能据此补记读毕。
    unique.set(v.chapterId, {
      chapterId: v.chapterId, chapterTitle: v.chapterTitle, timestamp: v.timestamp, full: v.full === true,
    });
  }
  return [...unique.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export function getReadingHistory(): Visit[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? localStorage.getItem(OLD_HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? mergeVisits(parsed) : [];
  } catch {
    return [];
  }
}

function storeHistory(visits: Visit[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(visits));
    window.dispatchEvent(new Event("reading-recorded"));
    return true;
  } catch { return false; }
}

export function clearRecent() {
  storeHistory([]);
}

export function recordReading(chapterId: string, chapterTitle: string, full = false) {
  storeHistory(mergeVisits([{ chapterId, chapterTitle, full, timestamp: Date.now() }, ...getReadingHistory()]));
}

export function readingPath(chapterId: string, full = false) {
  return `/chapters/${chapterId}/${full ? "text/" : ""}`;
}

// 旧精读位置仍按 chapterId 存放。全本必须有独立的续读点，避免互相覆盖。
function keyOf(chapterId: string, full: boolean) {
  return full ? `${chapterId}::text` : chapterId;
}

function validProgress(value: unknown): value is ProgressEntry {
  if (!validVisit(value)) return false;
  const { passageId, chapterId, full, completedAt, completionUpdatedAt, readingDays } = value as ProgressEntry;
  return (passageId === "" || (validPassage(chapterId, passageId) && isTextPassage(passageId) === !!full)) &&
    (completedAt === undefined || validRecordTime(completedAt)) &&
    (readingDays === undefined || (Array.isArray(readingDays) &&
      readingDays.every((day) => Number.isSafeInteger(day) && day >= 0 && day <= 100_000_000))) &&
    (completionUpdatedAt === undefined || Number.isFinite(completionUpdatedAt));
}

function getAll(): Record<string, ProgressEntry> {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return Object.fromEntries(Object.entries(stored).filter(
      (pair): pair is [string, ProgressEntry] => validProgress(pair[1]) && pair[0] === keyOf(pair[1].chapterId, !!pair[1].full)
    ));
  } catch {
    return {};
  }
}

function writeAll(entries: Record<string, ProgressEntry>): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

// 以本地年月日计算日序号，不把夏令时切换当作少读了一天。
function localDay(time: number) {
  const date = new Date(time);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function recordedDays(entry?: ProgressEntry) {
  if (!entry) return [];
  if (entry.readingDays) return entry.readingDays;
  const saved = entry.passageId ? [localDay(entry.timestamp)] : [];
  if (entry.completedAt) saved.push(localDay(entry.completedAt));
  return saved;
}

export function readingStreak(shelf: ReadingShelf) {
  const active = new Set(Object.values(shelf).flatMap((row) => [...recordedDays(row.full), ...recordedDays(row.study)]));
  const today = localDay(Date.now());
  const last = active.has(today) ? today : today - 1;
  let count = 0;
  while (active.has(last - count)) count++;
  return count;
}

export function saveProgress(chapterId: string, chapterTitle: string, passageId: string) {
  if (!validPassage(chapterId, passageId)) return false;
  const full = isTextPassage(passageId);
  const key = keyOf(chapterId, full);
  const all = getAll();
  const timestamp = Date.now();
  all[key] = {
    ...all[key], chapterId, chapterTitle, full, passageId, scrollTop: window.scrollY, timestamp,
    readingDays: [...new Set([...recordedDays(all[key]), localDay(timestamp)])],
  };
  if (!writeAll(all)) return false;
  window.dispatchEvent(new Event("reading-recorded"));
  return true;
}

export function getProgress(chapterId: string, full = false): ProgressEntry | null {
  return getAll()[keyOf(chapterId, full)] ?? null;
}

export function setFinished(chapterId: string, chapterTitle: string, full: boolean, finished: boolean) {
  const all = getAll();
  const key = keyOf(chapterId, full);
  const now = Date.now();
  const entry: ProgressEntry = all[key] ?? {
    chapterId, chapterTitle, full, timestamp: now, passageId: "", scrollTop: 0,
  };
  if (finished) {
    entry.completedAt = now;
    entry.readingDays = [...new Set([...recordedDays(entry), localDay(now)])];
  } else delete entry.completedAt;
  entry.completionUpdatedAt = now;
  all[key] = entry;
  return writeAll(all);
}

/** Get all reading progress entries, sorted by most recent */
export function getAllProgress(): ProgressEntry[] {
  const all = getAll();
  return Object.values(all).sort((a, b) => b.timestamp - a.timestamp);
}

/** 浏览、续读与读毕是不同的记录。选段读毕不能盖全篇的印。 */
export function getReadingShelf(): ReadingShelf {
  const shelf: ReadingShelf = {};
  for (const entry of getAllProgress()) {
    if (!entry.passageId && !entry.completedAt) continue;
    const row = shelf[entry.chapterId] ??= {};
    row[entry.full ? "full" : "study"] = entry;
  }
  return shelf;
}

export function progressLabel(entry: ProgressEntry) {
  if (entry.completedAt) return entry.full ? "全篇读毕" : "选段读毕";
  return passageLabel(entry.chapterId, entry.passageId);
}

/** 两个读本各按位置和落印时间合并。预览只算真正会变动的记录。 */
export function mergeReadingData(visits: unknown[], progress: unknown[], preview = false) {
  const result = { visits: 0, progress: 0, merged: 0, skipped: 0, invalid: 0 };
  const history = new Map(getReadingHistory().map((v) => [v.chapterId, v]));
  for (const visit of visits) {
    if (!validVisit(visit)) { result.invalid++; continue; }
    const old = history.get(visit.chapterId);
    if (old && old.timestamp >= visit.timestamp) { result.skipped++; continue; }
    if (old) result.merged++;
    history.set(visit.chapterId, visit);
    result.visits++;
  }
  const all = getAll();
  for (const entry of progress) {
    if (!validProgress(entry)) { result.invalid++; continue; }
    const key = keyOf(entry.chapterId, !!entry.full);
    const current = all[key];
    const position = !current || (entry.passageId && (!current.passageId || entry.timestamp > current.timestamp)) ? entry : current;
    const changedAt = (p: ProgressEntry) => p.completionUpdatedAt ?? p.completedAt ?? 0;
    const status = !current || changedAt(entry) > changedAt(current) ? entry : current;
    const days = new Set(recordedDays(current));
    const before = days.size;
    for (const day of recordedDays(entry)) days.add(day);
    if (current && position === current && status === current && before === days.size) {
      result.skipped++;
      continue;
    }
    if (current) result.merged++;
    all[key] = { ...position, completionUpdatedAt: changedAt(status), readingDays: [...days] };
    if (status.completedAt) all[key].completedAt = status.completedAt;
    else delete all[key].completedAt;
    result.progress++;
  }
  if (!preview) {
    if (result.visits && !storeHistory(mergeVisits([...history.values()]))) throw new Error("Cannot store visits");
    if (result.progress && !writeAll(all)) throw new Error("Cannot store progress");
  }
  return result;
}
