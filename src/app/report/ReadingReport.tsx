"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";

import { ChapterPainting } from "@/app/chapters/illustrations";
import { getAnnotations, getBookmarks } from "@/lib/annotations";
import { canPrefetch, onCacheIdle } from "@/lib/prefetch";
import { type ConceptIndex, type JournalChapter, type JournalLeaf, journalLeaves } from "@/lib/reading-journal";
import { getAllProgress, getReadingHistory, progressLabel, readingPath, readingStreak } from "@/lib/reading-progress";

import Almanac from "./Almanac";
import BookScroll, { Seals } from "./BookScroll";
import { RecordDate } from "./Entries";
import { type JournalReturn, rememberJournal, restoreJournal } from "./journal-return";

const CATEGORY_SECTIONS = [
  {
    key: "内篇",
    title: "内篇七篇 · 逍遥本源",
    desc: "逍遥与齐物",
  },
  {
    key: "外篇",
    title: "外篇十五篇 · 叩问世变",
    desc: "处世与自然",
  },
  {
    key: "杂篇",
    title: "杂篇十一篇 · 汪洋博衍",
    desc: "寓言与诸家",
  },
];

export default function ReadingReport({ chapters, concepts }: { chapters: JournalChapter[]; concepts: ConceptIndex }) {
  const [leaves, setLeaves] = useState<JournalLeaf[] | null>(null);
  const [point, setPoint] = useState<JournalReturn>();

  useEffect(() => {
    const start: JournalReturn | undefined = history.state?.journalReturn;
    const sync = () => {
      setPoint(start);
      setLeaves(journalLeaves(chapters, {
        progress: getAllProgress(),
        visits: getReadingHistory(),
        bookmarks: getBookmarks(),
        notes: Object.values(getAnnotations()),
      }));
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("zhuangzi:inscribed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("zhuangzi:inscribed", sync);
    };
  }, [chapters]);

  const ready = leaves !== null;
  useLayoutEffect(() => {
    // 直达年鉴或印谱时，本机记录展开后，目标位置与静态占位不同。
    if (ready) return restoreJournal(point);
    return undefined;
  }, [ready, point]);

  const visited = leaves?.filter((l) => l.visit).sort((a, b) => b.visit!.timestamp - a.visit!.timestamp)[0];
  const streak = leaves ? readingStreak(Object.fromEntries(leaves.map((l) => [l.chapter.id, l]))) : 0;

  return (
    <div className="reading-journal" id="scroll" data-inquiry-copy="" onClickCapture={rememberJournal}>
      <header className="journal-heading">
        <div>
          <p>我的书斋　/　私人读书手卷</p>
          <h1>南华读书图</h1>
        </div>
        <nav aria-label="书斋卷目">
          <Link href="#almanac" prefetch={false}>思想年鉴</Link>
          <Link href="#seals" prefetch={false}>研读印谱</Link>
          <Link href="/bookmarks/" prefetch={false}>收藏与批注 ↗</Link>
        </nav>
      </header>
      {leaves ? <BookScroll leaves={leaves} initial={point?.page} /> : (
        <p className="journal-loading" role="status">正在整理此浏览器中的记录…</p>
      )}
      <p className="journal-caption">
        <span>左右滑动画页，或按篇名选读。有记录的篇目以 ＊ 标出。</span>
        <span>个人记录只存于此浏览器。<Link href="/privacy/" prefetch={false}>隐私说明</Link></span>
      </p>

      <Almanac leaves={leaves} index={concepts} initial={point?.year} />

      <section className="journal-section" id="seals" aria-labelledby="seals-title">
        <div className="journal-rule">
          <h2 id="seals-title">三十三篇研读印谱</h2>
          <Link href="#scroll" prefetch={false}>回卷首 ↑</Link>
        </div>
        <p className="journal-caption">
          浏览不计读毕。全本「阅」与精读「研」各自记位，读完后在篇末亲手落印。
        </p>
        {leaves && <StampAlbum leaves={leaves} />}
      </section>
      <footer className="journal-caption">
        {visited?.visit && <span>最近浏览 · 《{visited.chapter.title}》 <RecordDate value={visited.visit.timestamp} /></span>}
        {streak > 0 && <span>连续研读 {streak} 日</span>}
      </footer>
    </div>
  );
}

function StampAlbum({ leaves }: { leaves: JournalLeaf[] }) {
  const [warm, setWarm] = useState(false);
  // 手卷与印谱共用小景。只在进书斋后补齐屏外的画，避免断网翻卷或换年时缺图。
  useEffect(() => onCacheIdle(() => {
    if (canPrefetch()) setWarm(true);
  }), []);

  return (
    <>
      <ul className="journal-totals">
        <li>全篇读毕 <b>{leaves.filter((l) => l.full?.completedAt).length}</b> 篇</li>
        <li>选段读毕 <b>{leaves.filter((l) => l.study?.completedAt).length}</b> 篇</li>
        <li>摘藏 <b>{leaves.reduce((n, l) => n + l.bookmarks.length, 0)}</b> 则</li>
        <li>眉批 <b>{leaves.reduce((n, l) => n + l.notes.length, 0)}</b> 处</li>
      </ul>
      {CATEGORY_SECTIONS.map((sec) => {
        const rows = leaves.filter((l) => l.chapter.category === sec.key);
        const readInSec = rows.filter((l) => l.full?.completedAt).length;

        return (
          <section key={sec.key} className="seal-volume">
            <header>
              <h3 title={sec.desc}>{sec.title}</h3>
              <p>全篇读毕 {readInSec} / {rows.length}</p>
            </header>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8">
              {rows.map((leaf) => {
                const { chapter: ch, full, study } = leaf;
                return (
                  <article key={ch.id}>
                    <Link href={readingPath(ch.id, true)} prefetch={false}>
                      <ChapterPainting order={ch.order} background={warm} />
                      <Seals leaf={leaf} />
                      <h4 data-source-text={ch.sourceName}>{ch.title}</h4>
                      {full?.passageId || full?.completedAt ? progressLabel(full) : `全本原文 · ${ch.fullCount} 段`}
                    </Link>
                    <Link href={readingPath(ch.id)} prefetch={false} aria-label={`${ch.title}选段精读`}>
                      {study?.passageId || study?.completedAt ? progressLabel(study) : `选段精读 · ${ch.passageCount} 节`}
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
