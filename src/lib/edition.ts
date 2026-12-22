import "server-only";

import edition from "@/data/edition.json";
import { readingText } from "@/lib/reading-text";

export const editionSize = edition.reduce((total, ch) => total + ch.paragraphs.length, 0);

export function getEdition(id: string) {
  const chapter = edition.find((ch) => ch.id === id);
  if (!chapter) throw new Error(`未收录底本：${id}`);
  const paragraphs = chapter.paragraphs.map(({ id, text, variants }) => ({
    id,
    source: text,
    display: readingText(text),
    variants: (variants ?? []) as [number, string, string][],
  }));
  return {
    paragraphs,
    sourceName: chapter.source,
    revision: `https://zh.wikisource.org/w/index.php?oldid=${chapter.revision}`,
    variantCount: paragraphs.reduce((sum, p) => sum + p.variants.length, 0),
  };
}
