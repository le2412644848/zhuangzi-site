import "./catalog.css";

import type { Metadata } from "next";
import Link from "next/link";

import { ChapterProgressBadges } from "@/components/ChapterProgressBadge";
import StaticBlock from "@/components/StaticBlock";
import { chaptersMeta } from "@/data/chapters/metadata";
import { volumes } from "@/lib/chapters";
import { buildPageMetadata, canonicalUrl, SITE_URL } from "@/lib/site";
import { jsonLdString, registerStaticBlocks, staticBlocksRev } from "@/lib/static-html";

import CatalogView from "./CatalogView";
import { CHAPTER_LIST_SRC as SRC, chapterListBlocks } from "./list-blocks";

export const metadata: Metadata = buildPageMetadata({
  title: "篇章",
  description:
    "《庄子》三十三篇总览 — 内篇七篇、外篇十五篇、杂篇十一篇，逐篇附题解、段落数与核心概念，可直接进入全文与注疏。",
  path: "/chapters",
});

/**
 * 整书结构化数据。
 *
 * 根布局只声明了 Book 实体本身（@id = #book），没有列出组成部分；
 * 搜索引擎因此无法把 33 个章节页理解为同一部书的篇目。
 * hasPart 放在本页（书的自然主页）而不是根布局 —— 否则 33 条 Chapter
 * 会被塞进全部 83 个页面的 JSON-LD，白白增加每页体积。
 */
const bookJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Book",
      "@id": `${SITE_URL}/#book`,
      name: "庄子",
      alternateName: ["南华真经", "莊子"],
      inLanguage: ["zh-Hans", "zh-Hant"],
      url: canonicalUrl("/chapters"),
      author: {
        "@type": "Person",
        name: "庄周",
        alternateName: "庄子",
        sameAs: "https://www.wikidata.org/wiki/Q4700",
      },
      hasPart: chaptersMeta.map((ch) => ({
        "@type": "Chapter",
        "@id": canonicalUrl(`/chapters/${ch.id}/text`),
        name: ch.title,
        position: ch.order,
        description: ch.summary,
        isPartOf: { "@id": `${SITE_URL}/#book` },
        url: canonicalUrl(`/chapters/${ch.id}/text`),
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: "篇章", item: canonicalUrl("/chapters") },
      ],
    },
  ],
};

export default function ChaptersPage() {
  registerStaticBlocks(SRC, { ...chapterListBlocks(), ld: jsonLdString(bookJsonLd) });
  const rev = staticBlocksRev(SRC);
  return (
    <>
      <StaticBlock src={SRC} rev={rev} id="ld" as="script" type="application/ld+json" ssrOnly />
      <div className="chapter-catalog">
        <header className="catalog-header">
          <h1>篇章目录</h1>
          <nav aria-label="分卷索引">
            {volumes.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>)}
            <Link href="/search/" prefetch={false}>全文检索</Link>
          </nav>
          <CatalogView />
        </header>
        <StaticBlock src={SRC} rev={rev} id="body" />
      </div>
      <ChapterProgressBadges />
    </>
  );
}
