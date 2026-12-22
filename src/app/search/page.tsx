import "./search.css";

import type { Metadata } from "next";
import { Suspense } from "react";

import CollectionHeading from "@/components/CollectionHeading";
import ResearchNav from "@/components/ResearchNav";
import StaticBlock from "@/components/StaticBlock";
import { buildPageMetadata } from "@/lib/site";
import { registerStaticBlocks } from "@/lib/static-html";

import SearchResults from "./SearchResults";

export const metadata: Metadata = buildPageMetadata({
  title: "南华会通 · 全文搜索",
  description:
    "检索三十三篇全本和选段精读，循篇名、寓言、名句、概念与问读查到原段，逐字核对用例。",
  path: "/search",
  index: false,
});

export default function SearchPage() {
  registerStaticBlocks("/search", {
    reserve: `if(/[?&]q=[^&]/.test(location.search))document.documentElement.dataset.searching=""`,
  });
  return (
    <div className="research search-leaf" data-inquiry-copy="">
      <CollectionHeading title="南华会通" subtitle="循一句原文，寻它在三十三篇中的回声。" art="pine" />
      <ResearchNav current="search" />

      {/* useSearchParams 需要 Suspense 边界；标题区由 server 直出，不随之退化成 fallback */}
      {/* 带查询词进入时先把结果区撑到一屏高：结果由客户端渲染，否则页脚会被结果列表整体推走（CLS） */}
      <StaticBlock src="/search" id="reserve" as="script" ssrOnly />
      <div className="[html[data-searching]_&]:min-h-screen">
      <Suspense
        fallback={
          <p className="py-12 text-center text-sm text-[var(--text-muted)] animate-pulse">正在加载搜索…</p>
        }
      >
        <SearchResults />
      </Suspense>
      </div>
    </div>
  );
}
