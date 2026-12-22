import "server-only";

import { chapters } from "@/data/chapters";
import { parallelPhrases } from "@/data/parallels";
import { getEdition } from "@/lib/edition";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { locateText } from "@/lib/reading-text";

export interface ParallelLink {
  targetId: string;
  href: string;
  label: string;
  phrase: string;
}

// 对读比检索严格：只容许标点差别，不用异体字、典故别名或省略号拼出证文。
function letters(text: string) {
  return text.replace(/…|\.{3,}/g, "\0").replace(/[\p{P}\s]/gu, "");
}

function row(id: string, text: string) {
  return { id, text, key: letters(text) };
}

function uniqueMatch(rows: ReturnType<typeof row>[], phrase: string) {
  const key = letters(phrase);
  const hits = rows.filter((r) => r.key.includes(key));
  const hit = hits[0];
  if (!hit || hits.length !== 1 || hit.key.indexOf(key) !== hit.key.lastIndexOf(key)) {
    throw new Error(`对读引句须唯一：${rows[0]?.id} 所在篇「${phrase}」`);
  }
  const range = locateText(hit.text, phrase);
  if (!range || letters(hit.text.slice(...range)) !== key) {
    throw new Error(`对读高亮与原句不符：${hit.id}「${phrase}」`);
  }
  return hit.id;
}

/** 两个方向共用同一条证文，只输出链接，不在读本之间搬运译注。 */
export function chapterParallels(id: string) {
  const chapter = chapters.find((ch) => ch.id === id);
  const phrases = parallelPhrases[id];
  if (!chapter || !phrases) throw new Error(`缺少对读索引：${id}`);
  const study = chapter.passages.map((p) => row(p.id, p.original));
  const full = getEdition(id).paragraphs.map((p) => row(p.id, p.display));
  const links = new Map<string, ParallelLink[]>();
  function add(from: string, to: string, phrase: string) {
    const list = links.get(from) ?? [];
    list.push({ targetId: to, href: passageHref(id, to, phrase), label: passageLabel(id, to), phrase });
    links.set(from, list);
  }
  for (const phrase of phrases) {
    const a = uniqueMatch(study, phrase);
    const b = uniqueMatch(full, phrase);
    add(a, b, phrase);
    add(b, a, phrase);
  }
  return links;
}
