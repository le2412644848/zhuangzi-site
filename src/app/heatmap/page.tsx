import "./heatmap.css";

import type { Metadata } from "next";

import CollectionHeading from "@/components/CollectionHeading";
import ResearchNav from "@/components/ResearchNav";
import { chaptersMeta } from "@/data/chapters/metadata";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { concordanceWordCount, heatmapRows } from "@/lib/concordance-data";
import { buildPageMetadata } from "@/lib/site";

import HeatmapTable from "./HeatmapTable";

export const metadata: Metadata = buildPageMetadata({
  title: "词频热图",
  description:
    "查《庄子》三十三篇全本和选段精读的字词分布，分别按出现次数与所见段数排列。",
  path: "/heatmap",
});

const chapters = chaptersMeta.map((m) => m.title);

export default function HeatmapPage() {
  return (
    <div className="research heat-leaf" data-inquiry-copy="">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd("词频热图", "/heatmap") }}
      />
      <CollectionHeading title="词频热图" subtitle={`从 ${concordanceWordCount} 个选录词目中，沿篇次看字词疏密。`} art="plum" />
      <ResearchNav current="heatmap" />
      <HeatmapTable rows={{ full: heatmapRows("full"), study: heatmapRows("study") }} chapters={chapters} />
    </div>
  );
}
