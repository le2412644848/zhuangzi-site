import "./desk.css";

import type { Metadata } from "next";
import { Suspense } from "react";

import CollectionHeading from "@/components/CollectionHeading";
import ResearchNav from "@/components/ResearchNav";
import { buildPageMetadata } from "@/lib/site";

import ComparisonDesk from "./ComparisonDesk";
import { deskGuides } from "./guides";

export const metadata: Metadata = buildPageMetadata({
  title: "跨篇对读台",
  description: "从《庄子》全本与选段精读中展读两三段原文，对照字句，留一则共同札记。札记只在本机保存。",
  path: "/desk",
  index: false,
});

export default function DeskPage() {
  return (
    <div className="research desk-leaf" data-inquiry-copy="">
      <CollectionHeading title="跨篇对读台" subtitle="把两三段原文放在一起读，留一则共同札记。" art="bamboo" />
      <ResearchNav current="desk" />
      <Suspense fallback={<p role="status">正在展卷…</p>}>
        <ComparisonDesk guides={deskGuides()} />
      </Suspense>
    </div>
  );
}
