import "./words.css";

import type { Metadata } from "next";
import { Suspense } from "react";

import CollectionHeading from "@/components/CollectionHeading";
import ResearchNav from "@/components/ResearchNav";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { concordanceWords } from "@/lib/concordance-data";
import { buildPageMetadata } from "@/lib/site";

import ConcordanceBrowser, { WordList } from "./ConcordanceBrowser";

export const metadata: Metadata = buildPageMetadata({
  title: "词语索引",
  description:
    "分查《庄子》全本和选段精读的字词出现次数、段落数、篇数与上下文，可输入任意字词。",
  path: "/concordance",
});

export default function ConcordancePage() {
  const words = { full: concordanceWords("full"), study: concordanceWords("study") };
  return (
    <div className="research word-leaf" data-inquiry-copy="">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd("词语索引", "/concordance") }}
      />
      <CollectionHeading title="词语索引" subtitle="一字在何篇，一语见几回？点词查用例，或自选字词。" art="bamboo" />
      <ResearchNav current="concordance" />
      <Suspense fallback={<WordList rows={words.full.slice(0, 20)} scope="full" />}>
        <ConcordanceBrowser words={words} />
      </Suspense>
    </div>
  );
}
