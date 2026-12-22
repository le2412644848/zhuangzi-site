import type { Metadata } from "next";
import Link from "next/link";

import CollectionHeading from "@/components/CollectionHeading";
import CollectionJsonLd from "@/components/CollectionJsonLd";
import FilterableList from "@/components/FilterableList";
import fablesData from "@/data/fables.json";
import { passageHref } from "@/lib/passage-number";
import { buildPageMetadata, canonicalUrl, SITE_NAME, SITE_URL } from "@/lib/site";

const TITLE = "寓言故事";
const DESCRIPTION =
  "庄子寓言故事集 — 鲲鹏、庖丁解牛、庄周梦蝶、井底之蛙、濠梁之辩、鼓盆而歌等经典寓言的原文、译文与寓意解读。";
const URL_PATH = "/fables";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: URL_PATH,
});

interface Fable {
  id: string;
  name: string;
  chapter: string;
  chapterId: string;
  passageId: string;
  anchor: string;
  summary: string;
  moral: string;
  keywords: string[];
}

const fables = (fablesData as { fables: Fable[] }).fables;

const keywordOptions = Array.from(new Set(fables.flatMap((f) => f.keywords)))
  .sort()
  .map((k) => ({ value: k, count: fables.filter((f) => f.keywords.includes(k)).length }));

const jsonLd = {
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
        numberOfItems: fables.length,
        itemListElement: fables.map((f, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: f.name,
          url: SITE_URL + passageHref(f.chapterId, f.passageId),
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

export default function FablesPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <CollectionJsonLd path={URL_PATH} data={jsonLd} />
      <CollectionHeading title={TITLE} subtitle="题名与寓意为本站编述，点开故事可核对原文。" art="pine" />

      {/* 卡片 server 直出；筛选按钮是唯一的客户端岛 */}
      <FilterableList
        options={keywordOptions}
        total={fables.length}
        countTemplate="共 {n} 则寓言"
        groupLabel="按关键词筛选寓言"
        listClassName="grid sm:grid-cols-2 gap-4"
      >
        {fables.map((f) => (
          <Link
            key={f.id}
            href={passageHref(f.chapterId, f.passageId, f.anchor)}
            prefetch={false}
            data-keys={f.keywords.join(" ")}
            className="card-interactive group p-5 flex flex-col gap-3"
          >
            <h2 className="text-xl font-semibold text-[var(--book-ink)] tracking-wide group-hover:text-[var(--seal)] transition-colors">
              {f.name}
            </h2>
            <p className="text-[15px] text-[var(--text-primary)] leading-loose flex-1">
              {f.summary}
            </p>
            <div className="flex items-baseline gap-2 text-sm text-[var(--text-secondary)] pt-3 border-t border-[var(--border-color)]">
              <span className="shrink-0 text-[var(--text-accent)]">{f.chapter}</span>
              <span className="opacity-30" aria-hidden="true">·</span>
              <span>{f.moral}</span>
            </div>
          </Link>
        ))}
      </FilterableList>
    </div>
  );
}
