import "server-only";

import { readingTopics } from "@/app/reading-path/chapter-map";
import { concepts } from "@/data/concepts";
import { pairings } from "@/data/pairings";
import { conceptExamples, fullCorpus } from "@/lib/concordance-data";
import { deskKey } from "@/lib/desk";

import { deskPhrases } from "./phrases";

export type DeskGuides = Record<string, { title: string; quotes: Record<string, string> }>;

/** 链接只带段号。概念页逐字沿用标记，今日读法的路标则扩成所在句。 */
export function deskGuides(): DeskGuides {
  const guides: DeskGuides = {};
  const texts = new Map(fullCorpus.map(({ row }) => [row.passageId, row.original]));
  function add(title: string, lines: [string, string][], exact = false) {
    const key = deskKey(lines.map(([id]) => id));
    const quotes = Object.fromEntries(lines.map(([id, anchor]) => {
      const original = texts.get(id);
      const quote = exact ? anchor : original && deskPhrases(original).find((line) => line.includes(anchor));
      if (!quote || !original?.includes(quote)) throw new Error(`对读引句未找到：${id}「${anchor}」`);
      return [id, quote];
    }));
    guides[key] = { title, quotes };
  }
  for (const concept of concepts) {
    const { samples } = conceptExamples(concept);
    if (samples.length > 1) add(`对读「${concept.name}」`, samples.map(({ row, phrase }) => [row.passageId, phrase]), true);
  }
  for (const { courses } of readingTopics()) {
    for (const { focus, word, compare, question } of courses) add(question, [[focus, word], ...compare]);
  }
  // 今日读法可能也选中首页的同一组段落，沿用这组已经细选过的短引句。
  for (const { title, lines } of pairings) add(title, lines.map(({ id, quote }) => [id, quote]), true);
  return guides;
}
