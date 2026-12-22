import { fables } from "@/data/fables.json";
import { pairings } from "@/data/pairings";
import { allusions } from "@/lib/allusions";
import { deskHref } from "@/lib/desk";
import { inquiries } from "@/lib/inquiries";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { searchKey } from "@/lib/reading-text";

import { chapters, concepts, quotes } from "../../public/data/catalog-index.json";

export { chapters, concepts };

export interface CatalogItem {
  id: string;
  kind: "篇名" | "概念" | "寓言" | "名句" | "问读" | "对读";
  title: string;
  detail: string;
  href: string;
}

interface Entry extends CatalogItem {
  terms?: string[];
  description?: string;
}

const entries: Entry[] = [
  ...chapters.map((ch): Entry => ({
    id: `ch-${ch.id}`, kind: "篇名", title: ch.title, detail: `${ch.category} · 全本原文`,
    href: passageHref(ch.id, `${ch.id}-t1`), terms: [ch.category], description: ch.summary,
  })),
  ...concepts.map((c): Entry => ({
    id: `concept-${c.id}`, kind: "概念", title: c.name, detail: c.summary,
    href: `/concepts/${c.id}/`, terms: c.id === "shengsi" ? ["生死"] : [],
  })),
  ...fables.map((f): Entry => ({
    id: f.id, kind: "寓言", title: f.name, detail: `《${f.chapter}》· ${passageLabel(f.chapterId, f.passageId)}`,
    href: passageHref(f.chapterId, f.passageId, f.anchor),
    terms: [...f.keywords, f.anchor, f.fullAnchor ?? ""], description: `${f.summary} ${f.moral}`,
  })),
  ...quotes.map((q): Entry => ({
    id: q.id, kind: "名句", title: q.text, detail: `《${q.chapter}》· ${passageLabel(q.chapterId, q.passageId)} · ${q.theme}`,
    href: passageHref(q.chapterId, q.passageId, q.text), terms: [q.theme], description: q.explanation,
  })),
  ...inquiries.map((q): Entry => ({
    id: `route-${q.id}`, kind: "问读", title: q.title, detail: q.name,
    href: q.path, terms: [q.name], description: q.description,
  })),
  ...pairings.map((p, index): Entry => ({
    id: `desk-${index}`, kind: "对读", title: p.title, detail: p.label,
    href: deskHref(p.lines.map((line) => line.id)), terms: p.terms,
  })),
];

// 编辑部的题签不是原文。命令台、键入联想与结果页用同一排序，正文另走 search()。
const catalog = entries.map((item) => ({
  item, title: searchKey(item.title), terms: item.terms?.filter(Boolean).map((s) => searchKey(s)) ?? [],
  description: searchKey(item.description ?? item.detail),
}));

export function catalogMatches(query: string, includeDescriptions = false): CatalogItem[] {
  const key = searchKey(query);
  if (!key) return [];
  const tale = allusions.get(key);
  const topic = key.includes("无用") || key.includes("材与不材") ? "无用" :
    key.includes("无为") ? "无为" : "";
  const results: { item: CatalogItem; score: number }[] = [];
  for (const { item, title, terms, description } of catalog) {
    let score = 0;
    if (key === title || item.id === tale?.id || (item.kind === "篇名" && key === `庄子${title}`)) score = 6;
    else if (title.includes(key)) score = 5;
    else if (terms.includes(key) || (title.length >= 2 && key.includes(title))) score = 4;
    else if (terms.some((t) => t.includes(key) || (t.length >= 2 && key.includes(t)))) score = 3;
    else if (topic && (title === topic || terms.some((t) => t.includes(topic)))) score = 2;
    else if (includeDescriptions && description.includes(key)) score = 1;
    if (score) results.push({ item, score });
  }
  return results.sort((a, b) => b.score - a.score).map((r) => r.item);
}
