import "./home.css";

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import DailyPassage from "@/components/DailyPassage";
import ReadingHistoryWidget from "@/components/ReadingHistory";
import SearchBar from "@/components/SearchBar";
import StaticBlock from "@/components/StaticBlock";
import { chaptersMeta } from "@/data/chapters/metadata";
import { concepts } from "@/data/concepts";
import { quotes } from "@/data/quotes.json";
import { volumes } from "@/lib/chapters";
import { buildDailyPool } from "@/lib/daily";
import { editionSize } from "@/lib/edition";
import { buildLandscapeScript } from "@/lib/landscapes";
import { passageHref } from "@/lib/passage-number";
import { canonicalUrl } from "@/lib/site";
import { registerStaticBlocks } from "@/lib/static-html";

import Handscroll from "./Handscroll";
import InquiryTeaser from "./reading-routes/InquiryTeaser";
import ReadingActions from "./ReadingActions";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/") },
};

const frontispiece = quotes.find((q) => q.id === "q020")!;
const featured = [
  ["q001", "北冥有鱼，其名为鲲。"],
  ["q017", "昔者庄周梦为胡蝶，栩栩然胡蝶也。"],
  ["q028", "相濡以沫，不如相忘于江湖。"],
  ["q036", "子非鱼，安知鱼之乐？"],
] as const;

const collections = [
  {
    name: "循文入道",
    links: [
      ["/concepts", "核心概念"], ["/quotes", "名句精选"], ["/fables", "寓言故事"],
      ["/reading-routes", "主题路线"], ["/reading-path", "今日读法"],
    ],
  },
  {
    name: "寻迹考异",
    links: [
      ["/timeline", "时代年表"], ["/map", "庄子地理"], ["/concordance", "词语索引"],
      ["/heatmap", "词频热图"], ["/search", "会通检索"], ["/desk", "对读台"],
    ],
  },
  {
    name: "坐而论道",
    links: [
      ["/ask-zhuangzi", "问庄子"], ["/compare", "诸子对谈"], ["/dream", "庄周梦蝶"],
      ["/translate-challenge", "翻译挑战"], ["/recite", "名句背诵"],
    ],
  },
  {
    name: "我的书斋",
    links: [
      ["/report/", "读书手卷"], ["/report/#almanac", "思想年鉴"], ["/report/#seals", "研读印谱"],
      ["/bookmarks/", "妙句摘藏"], ["/bookmarks/#annotations", "朱笔眉批"],
    ],
  },
] as const;

function Arrow() {
  return (
    <svg aria-hidden="true" width="25" height="16" viewBox="0 0 25 16" fill="none" stroke="currentColor" strokeWidth="1.25">
      <path d="M1 8h22m-6-6 6 6-6 6" />
    </svg>
  );
}

export default function Home() {
  const totalPassages = chaptersMeta.reduce((total, chapter) => total + chapter.passageCount, 0);
  registerStaticBlocks("home", { landscape: buildLandscapeScript() });
  return (
    <div className="archive">
      <StaticBlock src="home" id="landscape" as="script" ssrOnly />
      <section className="river-scroll" aria-labelledby="book-title">
        <div className="archive-width">
          <div className="frontispiece">
            <h1 id="book-title" className="brush-title">
              <span className="sr-only">庄子</span>
              <Image src="/ink/title.webp" width={1068} height={513} alt="" preload />
            </h1>
            <p className="frontispiece-quote">
              <Link href={passageHref(frontispiece.chapterId, frontispiece.passageId, frontispiece.text)} title="读《齐物论》原文" prefetch={false}>
                {frontispiece.text}
              </Link>
            </p>
            <ReadingActions chapterIds={chaptersMeta.map((chapter) => chapter.id)} />
          </div>
        </div>
        <Handscroll />
      </section>

      <div className="archive-width">
        <section aria-labelledby="volumes-title">
          <div className="archive-heading">
            <h2 id="volumes-title">篇章总览</h2>
            <span className="heading-rule" />
            <Link href="/chapters" prefetch={false}>全部三十三篇 <Arrow /></Link>
          </div>
          <div className="volumes">
            {volumes.map(({ id, title, count, description, art }) => (
              <Link key={id} href={`/chapters/#${id}`} prefetch={false} className={`volume ${art}`}>
                <h3>{title}<span>{count}</span></h3>
                <p>{description}</p>
                <Arrow />
              </Link>
            ))}
          </div>
        </section>

        <ReadingHistoryWidget />
        <InquiryTeaser />

        <div className="archive-columns">
          <DailyPassage pool={buildDailyPool()} />
          <section aria-labelledby="featured-title">
            <div className="archive-heading">
              <h2 id="featured-title">名篇选读</h2>
              <span className="heading-rule" />
              <Link href="/reading-routes" prefetch={false}>主题路线 <Arrow /></Link>
            </div>
            {featured.map(([id, line]) => {
              const quote = quotes.find((q) => q.id === id)!;
              return (
                <Link className="excerpt" href={passageHref(quote.chapterId, quote.passageId, line)} prefetch={false} key={id}>
                  <strong>{quote.chapter}</strong><span>{line}</span><Arrow />
                </Link>
              );
            })}
          </section>
        </div>

        <section className="archive-index" aria-labelledby="explore-title">
          <div className="archive-heading">
            <h2 id="explore-title">探索庄子</h2>
            <span className="heading-rule" />
            <SearchBar compact />
          </div>
          {collections.map(({ name, links }) => (
            <div className="index-row" key={name}>
              <h3>{name}</h3>
              {links.map(([href, label]) => (
                <Link href={href} prefetch={false} key={href}>{label}</Link>
              ))}
            </div>
          ))}
        </section>

        <section className="colophon">
          <h2>其人其书</h2>
          <p>
            庄子，名周，战国时期宋国蒙人。他借鲲鹏、蝴蝶与游鱼说理，也把寻常人的故事写进了寓言。
            今本《庄子》三十三篇，分内篇、外篇、杂篇。本站提供全本原文 {editionSize} 段，另选 {totalPassages} 节附译注，辑 {concepts.length} 个核心概念。
          </p>
          <Link href="/zhuangzi" prefetch={false}>庄子生平 <Arrow /></Link>
        </section>
      </div>
    </div>
  );
}
