import "server-only";

import { chapters } from "@/data/chapters";
import { chaptersMeta } from "@/data/chapters/metadata";
import { concepts } from "@/data/concepts";
import { words } from "@/data/concordance.json";
import edition from "@/data/edition.json";
import type { Concept } from "@/lib/chapters";
import { distribution, type Edition, prepareCorpus } from "@/lib/frequency";
import { readingText } from "@/lib/reading-text";

// 旧词表只提供词头，不复用其 count（精读节数）或旧位置表。
const headwords = [...new Set([...words.map((w) => w.word), ...concepts.map((c) => c.name)])];
export const concordanceWordCount = headwords.length;
export const fullCorpus = prepareCorpus(edition.flatMap((ch) => ch.paragraphs.map((p) => ({
  chapterId: ch.id, passageId: p.id, original: readingText(p.text), source: p.text,
}))));
const studyCorpus = prepareCorpus(chapters.flatMap((ch) => ch.passages.map((p) => ({
  chapterId: ch.id, passageId: p.id, original: p.original,
}))));

// 未在原文中连用的概念名也可编选例句。概念页和对读台必须指向同一处原字。
const readings: Record<string, [id: string, phrase: string][]> = {
  qiwu: [["02-qiwu-lun-t10", "彼亦一是非，此亦一是非"], ["02-qiwu-lun-t17", "天地与我并生"], ["02-qiwu-lun-t31", "周与胡蝶，则必有分矣"]],
  wudai: [["01-xiaoyao-you-t7", "犹有所待者也"]],
  xiaoda: [["01-xiaoyao-you-t6", "此小大之辩也"]],
  dao: [["03-yangsheng-zhu-t2", "臣之所好者，道也"], ["06-dazong-shi-t9", "夫道，有情有信"], ["22-zhibeiyou-t20", "道不可闻，闻而非也"]],
  qi: [["04-renjian-shi-t9", "气也者，虚而待物者也"], ["18-zhile-t6", "气变而有形"]],
  you: [["01-xiaoyao-you-t7", "以游无穷者"], ["04-renjian-shi-t17", "且夫乘物以游心"], ["17-qiushui-t27", "鯈鱼出游从容"]],
  wuwei: [["01-xiaoyao-you-t16", "彷徨乎无为其侧"], ["06-dazong-shi-t9", "无为无形"]],
  wuyong: [["01-xiaoyao-you-t16", "患其无用"], ["04-renjian-shi-t30", "而莫知无用之用也"]],
};

export function conceptExamples(concept: Concept) {
  const stats = distribution(fullCorpus, concept.name);
  const selected = readings[concept.id]?.map(([id, phrase]) => {
    const row = fullCorpus.find((p) => p.row.passageId === id)?.row;
    if (!row?.original.includes(phrase) || (stats.total && !phrase.includes(concept.name))) {
      throw new Error(`概念选句未找到：${id}「${phrase}」`);
    }
    return { row, phrase };
  });
  const samples = selected ?? stats.matches.slice(0, 3).map(({ row }) => ({ row, phrase: concept.name }));
  return { ...stats, samples, curated: !!selected };
}

export interface ConcordanceWord {
  word: string;
  total: number;
  sections: number;
  chapters: number;
}

function statistics(scope: Edition) {
  const corpus = scope === "full" ? fullCorpus : studyCorpus;
  return headwords.map((word) => {
    const { total, chapters, matches } = distribution(corpus, word);
    return { word, total, sections: matches.length, chapters };
  }).sort((a, b) => b.total - a.total || b.sections - a.sections);
}

export function concordanceWords(scope: Edition): ConcordanceWord[] {
  return statistics(scope).map(({ word, total, sections, chapters }) =>
    ({ word, total, sections, chapters: chapters.size }));
}

export interface HeatmapRow {
  word: string;
  total: number[];
  sections: number[];
}

// 两种排行会有不同的前五十名。只传两份榜单的并集与逐篇数字，不传段落。
export function heatmapRows(scope: Edition, limit = 50): HeatmapRow[] {
  const rows = statistics(scope);
  const bySection = [...rows].sort((a, b) => b.sections - a.sections);
  const keep = new Set([...rows.slice(0, limit), ...bySection.slice(0, limit)]);
  return rows.filter((r) => keep.has(r)).map(({ word, chapters }) => ({
    word,
    total: chaptersMeta.map((ch) => chapters.get(ch.id)?.count ?? 0),
    sections: chaptersMeta.map((ch) => chapters.get(ch.id)?.sections ?? 0),
  }));
}
