import SourceExcerpt from "@/components/SourceExcerpt";
import { chapters } from "@/data/chapters";
import { concepts } from "@/data/concepts";
import { chapterTitles } from "@/lib/chapter-lookup";
import type { Concept } from "@/lib/chapters";
import { conceptExamples } from "@/lib/concordance-data";
import { deskHref } from "@/lib/desk";
import { frequencyHref, literalSearchHref } from "@/lib/frequency";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { canonicalUrl, SITE_URL } from "@/lib/site";
import { internalHref, jsonLdString, renderStatic } from "@/lib/static-html";

export const conceptBlocksSrc = (id: string) => `/concepts/${id}/blocks.json`;

export function conceptJsonLd(concept: Concept): string {
  const conceptUrl = canonicalUrl(`/concepts/${concept.id}`);
  const { samples } = conceptExamples(concept);
  const subjectChapters = [...new Set(samples.map(({ row }) => row.chapterId))];
  return jsonLdString({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTerm",
        "@id": `${conceptUrl}#term`,
        name: concept.name,
        description: concept.summary,
        inLanguage: "zh-Hans",
        inDefinedTermSet: {
          "@type": "DefinedTermSet",
          "@id": `${SITE_URL}/concepts/#termset`,
          name: "庄子核心概念",
          url: canonicalUrl("/concepts"),
        },
        url: conceptUrl,
        mainEntityOfPage: { "@type": "WebPage", "@id": conceptUrl },
        subjectOf: subjectChapters.map((id) => ({
          "@type": "Chapter",
          name: chapterTitles[id],
          url: canonicalUrl(`/chapters/${id}/text`),
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${conceptUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
          { "@type": "ListItem", position: 2, name: "核心概念", item: canonicalUrl("/concepts") },
          { "@type": "ListItem", position: 3, name: concept.name, item: conceptUrl },
        ],
      },
    ],
  });
}

/** 概念页正文（纯静态；站内链接为普通 <a>，由 StaticBlock 委托 SPA 导航） */
export function conceptBlocks(concept: Concept): Record<string, string> {
  const { samples, curated, total, matches, chapters: byChapter } = conceptExamples(concept);
  const study = chapters.map((ch) => ({
    id: ch.id, title: ch.title, passages: ch.passages.filter((p) => p.concepts.includes(concept.id)),
  })).filter((ch) => ch.passages.length);
  const relatedConcepts = concept.relatedConcepts
    .map((cid) => concepts.find((c) => c.id === cid))
    .filter((c): c is Concept => !!c && c.id !== concept.id);

  const body = renderStatic(
    <article className="concept-leaf" data-inquiry-copy="">
      <header>
        <a href={internalHref("/concepts")}>← 全部概念</a>
        <a href={`/search/?q=${encodeURIComponent(concept.name)}`}>会通检索 →</a>
      </header>
      <div className="collection-heading bamboo">
        <h1>{concept.name}</h1>
        <p>{concept.summary}</p>
      </div>
      <details>
        <summary>概念解读 · 本站导读</summary>
        {concept.description?.split("\n\n").map((para, i) => <p key={i}>{para}</p>)}
      </details>
      <section className="concept-text">
        <h2>全本字面用例</h2>
        <p className="concept-count">
          {`${total} 次 · ${matches.length} 段 · ${byChapter.size} 篇`}
          {!!total && <a href={frequencyHref(concept.name, "full")}>看逐篇分布 →</a>}
        </p>
        <p>{total
          ? "只计简繁合并后的连续字词，不代表每一处都取此义。"
          : `正文未连用「${concept.name}」。下列是编者选来理解这一概念的原句，不作字面命中。`}</p>
        <h3>{curated ? "编者选句" : "原文摘示"}</h3>
        {samples.map(({ row, phrase }) => (
          <a className="concept-example" key={row.passageId} href={passageHref(row.chapterId, row.passageId, phrase)}>
            <small>{`《${chapterTitles[row.chapterId]}》${passageLabel(row.chapterId, row.passageId)}`}</small>
            <blockquote>
              <SourceExcerpt original={row.original} source={row.source} phrase={phrase} before={16} after={30} />
            </blockquote>
          </a>
        ))}
        <nav>
          {!!total && <a href={literalSearchHref(concept.name, "full")}>{`查全部 ${matches.length} 段 →`}</a>}
          {samples.length > 1 && <a href={deskHref(samples.map(({ row }) => row.passageId))}>并排对读选句 →</a>}
        </nav>
      </section>
      {study.length > 0 && (
        <details className="concept-study">
          <summary>{`编辑关联 · 精读 ${study.reduce((n, ch) => n + ch.passages.length, 0)} 节`}</summary>
          <p>按旧录的思想标签归入，不一定出现题中原字。展开篇名可逐节回读原文及参考译注。</p>
          {study.map((ch) => (
            <details key={ch.id}>
              <summary>{`《${ch.title}》 · ${ch.passages.length} 节`}</summary>
              {ch.passages.map((p) => (
                <a key={p.id} href={passageHref(ch.id, p.id)}>
                  <small>{passageLabel(ch.id, p.id)}</small>
                  {Array.from(p.original).slice(0, 48).join("")}{Array.from(p.original).length > 48 && "…"}
                </a>
              ))}
            </details>
          ))}
        </details>
      )}
      <nav aria-label="相关概念">
        <span>相关概念</span>
        {relatedConcepts.map((c) => <a key={c.id} href={`/concepts/${c.id}/`}>{c.name}</a>)}
      </nav>
      <nav aria-label="延伸阅读">
        <span>延伸阅读</span>
        {concept.relatedChapters.map((id) =>
          <a key={id} href={passageHref(id, `${id}-t1`)}>{chapterTitles[id]}</a>
        )}
      </nav>
    </article>
  );
  return { body };
}
