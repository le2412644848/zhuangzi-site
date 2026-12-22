import type { Metadata } from "next";
import Link from "next/link";

import CollectionHeading from "@/components/CollectionHeading";
import CollectionJsonLd from "@/components/CollectionJsonLd";
import routesData from "@/data/reading-routes.json";
import { chapterTitles } from "@/lib/chapter-lookup";
import { inquiries } from "@/lib/inquiries";
import { buildPageMetadata, canonicalUrl, SITE_NAME, SITE_URL } from "@/lib/site";

import InquiryTeaser from "./InquiryTeaser";

export const metadata: Metadata = buildPageMetadata({
  title: "主题阅读路线",
  description:
    "《庄子》一问多篇：从庄周梦蝶、濠梁之辩、相忘于江湖、鼓盆而歌与有用无用五则问读循句读原文，或沿六条主题路线选篇。",
  path: "/reading-routes",
});

const themes = routesData.routes.filter((r) => !r.inquiry);
const routes = [...inquiries, ...themes];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${canonicalUrl("/reading-routes")}#collection`,
      name: `主题阅读路线 — ${SITE_NAME}`,
      inLanguage: "zh-Hans",
      url: canonicalUrl("/reading-routes"),
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: routes.length,
        itemListElement: routes.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: "name" in r ? `${r.name} · ${r.title}` : r.title,
          description: r.description,
          ...("path" in r ? { url: canonicalUrl(r.path) } : {}),
        })),
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: "主题阅读路线", item: canonicalUrl("/reading-routes") },
      ],
    },
  ],
};

export default function ReadingRoutesPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <CollectionJsonLd path="/reading-routes" data={jsonLd} />
      <CollectionHeading title="主题式阅读" subtitle="沿着一个问题，在几篇原文间往返。读到转折处，先写下自己的想法。" art="pine" />
      <InquiryTeaser illustrated />

      <h2 className="route-heading" id="themes">按主题选篇</h2>
      <div className="grid sm:grid-cols-2 gap-4">
        {themes.map((r) => (
          <div
            key={r.id}
            className="card p-6 flex flex-col gap-3"
          >
            {/* Color accent bar */}
            <div
              aria-hidden="true"
              className="w-10 h-1 rounded-full mb-1"
              style={{ backgroundColor: r.color }}
            />
            <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-wide">
              {r.title}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-loose flex-1">
              {r.description}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {r.chapters.map((ch) => (
                <Link
                  key={ch}
                  href={`/chapters/${ch}/text/`}
                  prefetch={false}
                  className="inline-flex items-center min-h-11 sm:min-h-8 text-sm px-2.5 rounded border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-accent)] hover:border-[var(--text-accent)]/40 hover:bg-[var(--hover-bg)] transition-colors"
                >
                  {chapterTitles[ch] || ch}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
