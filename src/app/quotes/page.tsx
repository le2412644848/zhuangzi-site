import type { Metadata } from "next";
import Link from "next/link";

import CollectionHeading from "@/components/CollectionHeading";
import CollectionJsonLd from "@/components/CollectionJsonLd";
import FilterableList from "@/components/FilterableList";
import quotesData from "@/data/quotes.json";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { buildPageMetadata, canonicalUrl, SITE_NAME, SITE_URL } from "@/lib/site";

const TITLE = "名句精选";
const DESCRIPTION =
  "《庄子》名句精选，按逍遥、齐物、养生、处世、生死、真知等十类主题编排，每句附出处篇章与白话释义。";
const URL_PATH = "/quotes";

interface Quote {
  id: string;
  text: string;
  chapter: string;
  chapterId: string;
  passageId: string;
  theme: string;
  explanation: string;
  translation?: string;
  usage?: string;
}

const quotes = (quotesData as { quotes: Quote[] }).quotes;

const quotesJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${canonicalUrl(URL_PATH)}#collection`,
      name: `${TITLE} — ${SITE_NAME}`,
      description: DESCRIPTION,
      inLanguage: "zh-Hans",
      url: canonicalUrl(URL_PATH),
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: quotes.length,
        itemListElement: quotes.map((q, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "Quotation",
            "@id": `${canonicalUrl(URL_PATH)}#${q.id}`,
            text: q.text,
            inLanguage: "zh-Hans",
            about: q.theme,
            description: q.explanation,
            isBasedOn: {
              "@type": "Chapter",
              name: q.chapter,
              url: SITE_URL + passageHref(q.chapterId, q.passageId),
            },
          },
        })),
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: TITLE, item: canonicalUrl(URL_PATH) },
      ],
    },
  ],
};

const themes = [
  "逍遥自由", "认知局限", "生死观", "处世智慧",
  "无用之用", "自然无为", "齐物平等", "养生之道", "批判仁义",
];

const themeOptions = themes.map((t) => ({
  value: t,
  count: quotes.filter((q) => q.theme === t).length,
}));

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: URL_PATH,
});

export default function QuotesPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {/* 名句用 Quotation 类型标注，并通过 isBasedOn 指回所属篇章 */}
      <CollectionJsonLd path={URL_PATH} data={quotesJsonLd} />
      <CollectionHeading title={TITLE} subtitle="按主题读名句，点击篇名回到原文。" art="plum" />

      {/* 卡片 server 直出（每句带锚点：章节页原文的名句标记跳转目标）；主题筛选是唯一的客户端岛 */}
      <FilterableList
        options={themeOptions}
        total={quotes.length}
        countTemplate="共 {n} 句"
        groupLabel="按主题筛选名句"
        listClassName="quote-list flex flex-col gap-5"
      >
        {quotes.map((q) => (
          <div
            key={q.id}
            id={q.id}
            data-keys={q.theme}
            className="card p-5 sm:p-7"
          >
            <div className="flex items-center justify-between mb-3">
              <Link
                href={passageHref(q.chapterId, q.passageId, q.text)}
                prefetch={false}
                className="text-sm font-medium text-[var(--seal)] tracking-widest hover:underline underline-offset-4"
              >
                {q.chapter} · {passageLabel(q.chapterId, q.passageId)}
              </Link>
              <span className="tag">{q.theme}</span>
            </div>
            <blockquote className="text-lg sm:text-xl leading-[1.9] tracking-wide mb-4">
              {q.text}
            </blockquote>
            {q.translation && (
              <p className="text-sm text-[var(--text-secondary)] leading-[1.9] pl-3 border-l-2 border-[var(--border-light)] mb-3">
                {q.translation}
              </p>
            )}
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
              <span className="font-medium text-[var(--text-accent)]">本站解读</span>　{q.explanation}
            </p>
            {q.usage && (
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                <span className="font-medium text-[var(--text-accent)]">今日适用</span>　{q.usage}
              </p>
            )}
          </div>
        ))}
      </FilterableList>
    </div>
  );
}
