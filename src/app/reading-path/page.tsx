import "./today.css";

import type { Metadata } from "next";

import CollectionHeading from "@/components/CollectionHeading";
import { chapterTitles } from "@/lib/chapter-lookup";
import { buildPageMetadata } from "@/lib/site";

import { readingTopics } from "./chapter-map";
import TodayReading from "./TodayReading";

export const metadata: Metadata = buildPageMetadata({
  title: "今日如何读庄子",
  description: "按今天的时间、兴趣和阅读基础，选一句、一则寓言、一条问读或一篇全本，也可从上次的书签接着读。",
  path: "/reading-path",
  index: false,
});

export default function ReadingPathPage() {
  return (
    <div className="today-leaf" data-inquiry-copy="">
      <CollectionHeading title="今日如何读庄子" subtitle="一刻有一刻的读法。选一句也好，展一卷也好。" art="plum" />
      <TodayReading topics={readingTopics()} titles={chapterTitles} />
    </div>
  );
}
