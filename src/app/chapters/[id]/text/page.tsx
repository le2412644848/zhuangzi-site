import "../reader.css";
import "./slips.css";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectionPopoverLazy } from "@/components/ChapterLazyIslands";
import CollectionJsonLd from "@/components/CollectionJsonLd";
import KeyboardNav from "@/components/KeyboardNav";
import ReadingEnd from "@/components/ReadingEnd";
import StaticBlock from "@/components/StaticBlock";
import { chaptersMeta } from "@/data/chapters/metadata";
import { innerReadings, jishiUrl } from "@/data/inner";
import { getAdjacentChapters } from "@/lib/chapters";
import { getEdition } from "@/lib/edition";
import { chapterParallels } from "@/lib/parallels";
import { buildPageMetadata, canonicalUrl, CONTENT_LAST_MODIFIED, SITE_URL } from "@/lib/site";
import { registerStaticBlocks, staticBlocksRev } from "@/lib/static-html";

import { textBlocks } from "./blocks";
import { chapterSlips } from "./slips";
import { TextBody, type TextSection } from "./TextActions";
import WordSlips from "./WordSlips";

type Props = { params: Promise<{ id: string }> };

export const generateStaticParams = () => chaptersMeta.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const chapter = chaptersMeta.find((ch) => ch.id === id);
  if (!chapter) notFound();
  const reading = innerReadings[id];
  return buildPageMetadata({
    title: `${chapter.title} · 全本原文`,
    type: "article",
    description: reading
      ? `《庄子·${chapter.title}》全本原文，逐段试译、句读与随文笺。${reading.prompt} 查古注、异文，另有选段精读 ${chapter.passageCount} 节。`
      : `《庄子·${chapter.title}》全篇原文与异文。据中文维基文库分段，简繁对照，另有选段精读。`,
    path: `/chapters/${id}/text`,
  });
}

export default async function TextPage({ params }: Props) {
  const { id } = await params;
  const chapter = chaptersMeta.find((ch) => ch.id === id);
  if (!chapter) notFound();
  const { paragraphs, revision } = getEdition(id);
  const { prev, next } = getAdjacentChapters(id);
  const prevUrl = prev ? `/chapters/${prev.id}/text/` : null;
  const nextUrl = next ? `/chapters/${next.id}/text/` : null;
  const path = `/chapters/${id}/text`;
  const src = `${path}/blocks.json`;
  const url = canonicalUrl(path);
  const name = `${chapter.title} · 全本原文`;
  const parallels = chapterParallels(id);
  const sections = paragraphs.map<TextSection>((p) => {
    const label = [...p.display].slice(0, 12).join("");
    const source = [...p.source].slice(0, 12).join("");
    return [p.id, p.variants.length, parallels.has(p.id), label, source === label ? null : source];
  });
  const slips = chapterSlips(id);
  const sheet = slips && innerReadings[id] ? `${path}/slips.json` : undefined;
  registerStaticBlocks(src, textBlocks(chapter, parallels, slips));
  const rev = staticBlocksRev(src);
  return (
    <div className="chapter-content-container text-reader mx-auto pb-24" data-slips={sheet}>
      <CollectionJsonLd path={path} data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Chapter",
            "@id": `${url}#chapter`,
            name, url, position: chapter.order,
            inLanguage: "zh-Hans",
            dateModified: CONTENT_LAST_MODIFIED,
            isPartOf: { "@id": `${SITE_URL}/#book` },
            isBasedOn: revision,
            license: "https://creativecommons.org/licenses/by-sa/4.0/",
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
              { "@type": "ListItem", position: 2, name: "篇章目录", item: canonicalUrl("/chapters") },
              { "@type": "ListItem", position: 3, name, item: url },
            ],
          },
        ],
      }} />
      <SelectionPopoverLazy chapterId={id} chapterTitle={chapter.title} />
      <TextBody key={id} chapterId={id} title={chapter.title} src={src} rev={rev} sections={sections}>
        <StaticBlock src={src} id="head" rev={rev} />
        {slips && sheet && (
          <WordSlips src={sheet} title={chapter.title} jishi={jishiUrl(innerReadings[id]!.leaf)}
            count={Object.values(slips.entries).reduce((sum, list) => sum + list.length, 0)} />
        )}
      </TextBody>
      <ReadingEnd key={id} id={id} title={chapter.title} full />
      <p className="edition-credit">
        <a href={revision}>中文维基文库贡献者 · 本篇修订版</a>
        <Link href="/attributions/#edition" prefetch={false}>分段与简化字版 · CC BY-SA 4.0</Link>
      </p>
      <nav className="flex justify-between mt-10" aria-label="全本翻篇">
        {prevUrl && <Link prefetch={false} href={prevUrl}>← {prev?.title}</Link>}
        {nextUrl && <Link prefetch={false} href={nextUrl} className="ml-auto">{next?.title} →</Link>}
      </nav>
      <KeyboardNav prevUrl={prevUrl} nextUrl={nextUrl} />
    </div>
  );
}
