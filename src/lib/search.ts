import { allusions } from "@/lib/allusions";
import { type Edition, occurrences, termKey } from "@/lib/frequency";
import { isTextPassage } from "@/lib/passage-number";
import { canPrefetch, onCacheIdle } from "@/lib/prefetch";
import { literalKey, locateText, readingText, searchKey } from "@/lib/reading-text";
import { loadStudyIndex, type SlimChapter } from "@/lib/study-index";

export type { SlimChapter };

export interface SearchResult {
  chapterId: string;
  chapterTitle: string;
  chapterCategory: string;
  passageId: string;
  original: string;
  source?: string;
  occurrences: number;
  translation: string;
  commentary: string;
  matchField: "original" | "allusion" | "variant" | "related";
  matchText: string;
  variant?: string;
  score: number;
}

// ——— Lazy-init cache: only build when first search is triggered ———
export interface SearchItem {
  chapterId: string;
  chapterTitle: string;
  chapterCategory: string;
  passageId: string;
  index: number;
  original: string;
  source?: string;
  translation: string;
  commentary: string;
  concepts: string[];
  searchText: string;
  variants?: [number, string, string][];
}

let studyIndex: Promise<SearchItem[]> | null = null;
let textIndex: Promise<SearchItem[]> | null = null;

function loadTextIndex(): Promise<SearchItem[]> {
  // 按需使用同一份底本，异文单独标示，不与正文拼接。
  textIndex ??= import("@/data/edition.json").then(({ default: chapters }) =>
    chapters.flatMap((chapter, i) =>
      chapter.paragraphs.map((p, index) => {
        const original = readingText(p.text);
        return {
          chapterId: chapter.id, chapterTitle: readingText(chapter.source),
          chapterCategory: i < 7 ? "内篇" : i < 22 ? "外篇" : "杂篇",
          passageId: p.id, index, original, source: p.text, searchText: original,
          variants: (p.variants ?? []) as [number, string, string][],
          translation: "", commentary: "", concepts: [],
        };
      })
    )
  ).catch((error) => {
    textIndex = null;
    throw error;
  });
  return textIndex;
}

interface FullChapter {
  id: string;
  title: string;
  category: string;
  passages: {
    id: string;
    original: string;
    translation: string;
    commentary?: string;
    concepts?: string[];
  }[];
}

/** 精简索引 → 检索条目（不带注疏：搜索只匹配原文，结果卡片也不展示注疏） */
export function slimToItems(data: SlimChapter[]): SearchItem[] {
  return data.flatMap((ch) =>
    ch.passages.map((p, i) => ({
      chapterId: ch.id,
      chapterTitle: ch.title,
      chapterCategory: ch.category,
      passageId: p.id,
      index: i,
      original: p.o,
      translation: p.t,
      commentary: "",
      concepts: p.c ?? [],
      searchText: p.o,
    }))
  );
}

/** 全量篇章数据 → 检索条目 */
export function fullToItems(chapters: FullChapter[]): SearchItem[] {
  return chapters.flatMap((ch) =>
    ch.passages.map((p, i) => ({
      chapterId: ch.id,
      chapterTitle: ch.title,
      chapterCategory: ch.category,
      passageId: p.id,
      index: i,
      original: p.original,
      translation: p.translation,
      commentary: p.commentary || "",
      concepts: p.concepts || [],
      // 只索引原文：搜索命中正文本身，译文/注疏不参与匹配
      // （结果卡片仍展示对应译文，方便对照阅读）
      searchText: p.original,
    }))
  );
}

function ensureIndex() {
  studyIndex ??= loadStudyIndex().then(slimToItems).catch((error) => {
    studyIndex = null;
    throw error;
  });
  return studyIndex;
}

export function loadPassages(edition: Edition) {
  return edition === "full" ? loadTextIndex() : ensureIndex();
}

// 空白检索页和单读本查询不会自然请求两份数据。等 SW 能接住请求，再补齐尚未读过的一份。
export function prepareOfflineSearch() {
  return onCacheIdle(() => {
    if (canPrefetch()) void Promise.allSettled([loadPassages("full"), loadPassages("study")]);
  });
}

/**
 * 查询 → 双字 gram 序列（去除标点与空白）。
 * 中文检索按「双字共现」匹配，比单字命中精准、比整串包含宽容。
 */
export function buildGrams(query: string): string[] {
  const clean = Array.from(searchKey(query));
  const grams = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    grams.add(clean[i]! + clean[i + 1]!);
  }
  return [...grams];
}

/** 命中位置加分：越靠前分越高 */
function positionBonus(text: string, s: string): number {
  const idx = text.indexOf(s);
  return idx < 0 ? 0 : Math.max(0, 100 - Math.floor(idx / 50));
}

type Hit = Pick<SearchResult, "matchField" | "matchText" | "score" | "variant"> & { item: SearchItem };

// 每次只取一条有出处的异文，命中后回指正文原字，不把不同版本拼成新句。
function variantHit(item: SearchItem, query: string, key: string): Hit | null {
  if (!item.variants?.length) return null;
  const chars = [...item.original];
  for (const [at, lemma, alternate] of item.variants) {
    const other = readingText(alternate);
    if (!key.includes(searchKey(other))) continue;
    const before = chars.slice(0, at).join("");
    const after = chars.slice(at + [...lemma].length).join("");
    const range = locateText(before + other + after, query);
    if (!range || range[0] >= before.length + other.length || range[1] <= before.length) continue;
    const end = range[1] - other.length + readingText(lemma).length;
    const matchText = item.original.slice(range[0], end);
    return { item, score: 950, matchField: "variant", matchText, variant: `「${lemma}」一作「${alternate}」` };
  }
  return null;
}

/**
 * 核心匹配（纯函数，可测试）：
 *  - 单字/双字查询：直接子串包含（fuse.js 对中文单字召回差的历史问题）
 *  - 三字及以上：要求每个双字 gram 都出现（AND 共现），按命中位置评分
 *  - 完整查询串连续命中者大幅加分（精确匹配优先）
 * 注：searchText 只含原文（见 ensureIndex），匹配天然限定在原文域。
 */
export function matchItems(items: SearchItem[], query: string): Hit[] {
  const q = searchKey(query);
  if (!q) return [];
  const literal = termKey(query);
  const grams = buildGrams(q);
  const out: Hit[] = [];
  const tale = allusions.get(q);

  for (const item of items) {
    const text = searchKey(item.searchText);

    // 「学鸠」等词组会改变单字检索键，不能因此漏掉确实含「学」的段落。
    if ((text.includes(q) || (literal && literalKey(item.searchText).includes(literal))) && locateText(item.searchText, query)) {
      out.push({ item, score: 1000 + positionBonus(text, q), matchField: "original", matchText: query });
      continue;
    }
    const anchor = q === "游刃有余" ? "游刃必有余地" :
      (isTextPassage(item.passageId) ? tale?.fullAnchor ?? tale?.anchor : tale?.anchor);
    if (anchor && (!tale || tale.chapterId === item.chapterId) && locateText(item.searchText, anchor)) {
      out.push({ item, score: tale?.passageId === item.passageId ? 900 : 850, matchField: "allusion", matchText: anchor });
      continue;
    }
    const variant = variantHit(item, query, q);
    if (variant) {
      out.push(variant);
      continue;
    }
    if (grams.length < 2) continue;

    if (grams.every((g) => text.includes(g) && locateText(item.searchText, g))) {
      const score = grams.reduce((sum, g) => sum + positionBonus(text, g), 0) / grams.length;
      out.push({ item, score, matchField: "related", matchText: grams[0]! });
    }
  }

  return out.sort((a, b) => b.score - a.score);
}

export interface SearchFilters {
  category?: string;
  concept?: string;
  scope?: "study" | "full" | "all";
  limit?: number;
}

export async function search(
  query: string,
  filters?: SearchFilters
): Promise<SearchResult[]> {
  if (!searchKey(query)) return [];
  const term = termKey(query);
  const [study, full] = await Promise.all([
    filters?.scope === "full" ? [] : ensureIndex(),
    filters?.scope === "study" ? [] : loadTextIndex(),
  ]);
  let results = matchItems([...study, ...full], query);

  // Apply filters
  if (filters) {
    if (filters.category) {
      results = results.filter((r) => r.item.chapterCategory === filters.category);
    }
    if (filters.concept) {
      results = results.filter((r) => filters.concept && r.item.concepts.includes(filters.concept));
    }
  }

  return results.slice(0, filters?.limit ?? 50).map((r) => {
    const item = r.item;
    return {
      chapterId: item.chapterId,
      chapterTitle: item.chapterTitle,
      chapterCategory: item.chapterCategory,
      passageId: item.passageId,
      original: item.original,
      ...(item.source ? { source: item.source } : {}),
      occurrences: term ? occurrences(literalKey(item.original), term) : 0,
      translation: item.translation,
      commentary: item.commentary,
      matchField: r.matchField,
      matchText: r.matchText,
      ...(r.variant ? { variant: r.variant } : {}),
      score: r.score,
    };
  });
}
