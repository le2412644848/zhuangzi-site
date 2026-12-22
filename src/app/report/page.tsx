import "./report.css";

import type { Metadata } from "next";

import { buildPageMetadata } from "@/lib/site";

import { journalChapters, journalConcepts } from "./catalog";
import ReadingReport from "./ReadingReport";

export const metadata: Metadata = buildPageMetadata({
  title: "南华读书图 · 阅读报告",
  description:
    "展读本机的私人读书手卷、思想年鉴与三十三篇研读印谱，回到全本、精读与历次手记。",
  path: "/report",
  index: false,
});

export default function ReportPage() {
  return <ReadingReport chapters={journalChapters()} concepts={journalConcepts()} />;
}
