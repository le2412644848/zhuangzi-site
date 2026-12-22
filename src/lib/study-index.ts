import bounds from "../../public/data/passage-bounds.json";

/** 构建期从精读正文提取。检索、篇末关联和天头互证都只需要这一份。 */
export interface SlimChapter {
  id: string;
  title: string;
  category: string;
  passages: { id: string; o: string; t: string; c?: string[] }[];
}

export interface RelatedPassage {
  chapterId: string;
  chapterTitle: string;
  passageId: string;
  original: string;
  concept?: string;
}

async function fetchStudyIndex(): Promise<SlimChapter[]> {
  const res = await fetch("/data/search-index.json");
  if (!res.ok) throw new Error(`search index ${res.status}`);
  const chapters: SlimChapter[] = await res.json();
  // 旧缓存可能只含部分节，不能把丢失的原文当作没有命中。
  const expected = Object.entries(bounds);
  if (!Array.isArray(chapters) || chapters.length !== expected.length || !chapters.every((ch, i) =>
    ch.id === expected[i]![0] && typeof ch.title === "string" && ch.title &&
    typeof ch.category === "string" && ch.category && Array.isArray(ch.passages) &&
    ch.passages.length === expected[i]![1][0] && ch.passages.every((p, j) =>
      p.id === `${ch.id}-${j + 1}` && typeof p.o === "string" && p.o && typeof p.t === "string" &&
      Array.isArray(p.c) && p.c.every((tag) => typeof tag === "string")
    )
  ) || chapters.reduce((n, ch) => n + ch.passages.length, 0) !== 161) throw new Error("incomplete search index");
  return chapters;
}

let pending: Promise<SlimChapter[]> | null = null;

export function loadStudyIndex() {
  // 无版本号的 JSON 失败时，尝试同一内容的哈希模块；不再打包 33 篇的整套译注。
  pending ??= fetchStudyIndex()
    .catch(async () => (await import("../../public/data/search-index.json")).default)
    .catch((error) => {
      pending = null;
      throw error;
    });
  return pending;
}

export function relatedByConcept(chapters: SlimChapter[]) {
  const groups = new Map<string, RelatedPassage[]>();
  for (const chapter of chapters) {
    for (const passage of chapter.passages) {
      // 合录节常以「庄子曰：……」起笔。只截取一段连续原文，让互证链接也能逐字高亮。
      const excerpt = passage.o.split(/…+|\.{3,}/u).reduce((a, b) => a.length >= b.length ? a : b);
      const item = {
        chapterId: chapter.id, chapterTitle: chapter.title, passageId: passage.id,
        original: Array.from(excerpt.trim()).slice(0, 80).join(""),
      };
      for (const tag of passage.c ?? []) {
        const list = groups.get(tag) ?? [];
        list.push(item);
        groups.set(tag, list);
      }
    }
  }
  return groups;
}

export async function relatedPassages(chapterId: string, limit: number, tags?: string[]) {
  const groups = relatedByConcept(await loadStudyIndex());
  const found = new Map<string, RelatedPassage>();
  for (const tag of tags ?? groups.keys()) {
    const passages = groups.get(tag);
    if (!passages?.some((p) => p.chapterId === chapterId)) continue;
    for (const p of passages) {
      if (p.chapterId === chapterId || found.has(p.passageId)) continue;
      found.set(p.passageId, { ...p, concept: tag });
      if (found.size === limit) return [...found.values()];
    }
  }
  return [...found.values()];
}
