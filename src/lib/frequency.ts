import { literalKey } from "./reading-text";

export type Edition = "full" | "study";

export function termKey(input: string) {
  const term = literalKey(input.trim());
  return /^\p{Script=Han}+$/u.test(term) ? term : "";
}

/** 已经归一的原文与词头。按起字位置计数，叠字允许重叠；永远不拼接相邻段。 */
export function occurrences(text: string, term: string) {
  if (!term) return 0;
  let n = 0;
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) n++;
  return n;
}

export interface TextRow {
  chapterId: string;
  passageId: string;
  original: string;
  source?: string;
}

export function prepareCorpus<T extends TextRow>(rows: T[]) {
  return rows.map((row) => ({ row, text: literalKey(row.original) }));
}

export function distribution<T extends TextRow>(corpus: { row: T; text: string }[], query: string) {
  const term = termKey(query);
  const matches: { row: T; count: number }[] = [];
  const chapters = new Map<string, { count: number; sections: number }>();
  let total = 0;
  for (const { row, text } of corpus) {
    const count = occurrences(text, term);
    if (!count) continue;
    const chapter = chapters.get(row.chapterId) ?? { count: 0, sections: 0 };
    chapter.count += count;
    chapter.sections++;
    chapters.set(row.chapterId, chapter);
    matches.push({ row, count });
    total += count;
  }
  return { total, matches, chapters };
}

export function literalSearchHref(word: string, scope: Edition, chapterId?: string) {
  const params = new URLSearchParams({ q: word, scope, mode: "literal" });
  if (chapterId) params.set("chapter", chapterId);
  return `/search/?${params}`;
}

export function frequencyHref(word: string, scope: Edition) {
  return `/concordance/?${new URLSearchParams({ q: word, scope })}`;
}
