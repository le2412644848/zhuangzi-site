import "server-only";

import { sceneTarget } from "@/app/chapters/illustrations";
import { chapters } from "@/data/chapters";
import { chaptersMeta } from "@/data/chapters/metadata";
import { concepts } from "@/data/concepts";
import { getEdition } from "@/lib/edition";
import { chapterParallels } from "@/lib/parallels";
import type { ConceptIndex, JournalChapter } from "@/lib/reading-journal";
import { locateText } from "@/lib/reading-text";

// 只把题画、段数和锚点带到书斋，不打包两种读本的正文。
export function journalChapters(): JournalChapter[] {
  return chaptersMeta.map(({ id, title, order, category, passageCount }) => {
    const { paragraphs, sourceName } = getEdition(id);
    const passages = paragraphs.map((p) => ({ id: p.id, original: p.display }));
    const scene = sceneTarget({ order, title, passages }, true);
    const text = paragraphs[scene.index]!.source;
    const range = locateText(text, scene.text);
    if (!range) throw new Error(`手卷题画缺少底本原字：${scene.id}`);
    return {
      id, title, order, category, passageCount, sourceName, fullCount: paragraphs.length,
      plate: { passageId: scene.id, quote: scene.text, source: text.slice(...range), alt: scene.description },
    };
  });
}

// 概念是精读节的编辑标签。全本只从有证文的对读节取相关标签，不按篇名推给整篇。
export function journalConcepts(): ConceptIndex {
  const labels = Object.fromEntries(concepts.map(({ id, name }) => [id, name]));
  const tags: Record<string, string[]> = {};
  for (const chapter of chapters) {
    const links = chapterParallels(chapter.id);
    for (const { id, concepts } of chapter.passages) {
      tags[id] = [...new Set(concepts)];
      for (const { targetId } of links.get(id) ?? []) {
        tags[targetId] = [...new Set([...(tags[targetId] ?? []), ...concepts])];
      }
    }
  }
  return { labels, tags };
}
