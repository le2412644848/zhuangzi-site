"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { inquiries } from "@/lib/inquiries";
import { type ConceptIndex, type JournalLeaf, type JournalYear, journalYears } from "@/lib/reading-journal";
import { readingPath } from "@/lib/reading-progress";

import { Clipping, RecordDate, Source } from "./Entries";

function Calendar({ book }: { book: JournalYear }) {
  const months = Array.from({ length: 12 }, () => [] as number[]);
  for (const day of [...book.days].sort((a, b) => a - b)) {
    const date = new Date(day * 86400000);
    months[date.getUTCMonth()]!.push(date.getUTCDate());
  }
  const chapters = [...book.chapters.values()].sort((a, b) => b.days.size - a.days.size);
  return (
    <div className="annual-days">
      <h3>书页间的日子</h3>
      {book.days.size ? (
        <>
          <p>有 <b>{book.days.size}</b> 天留下研读记录，涉及 <b>{chapters.length}</b> 篇。</p>
          <ol className="month-register" aria-label="各月研读日">
            {months.map((days, i) => {
              const label = `${i + 1} 月：${days.length ? `${days.join("、")} 日` : "无记录"}`;
              return (
                <li key={i} title={label} aria-label={label}>
                  <span aria-hidden="true">{i + 1}月</span>
                  <b aria-hidden="true" data-ink={!!days.length || undefined}>{days.length || "·"}</b>
                </li>
              );
            })}
          </ol>
          <div className="annual-chapters">
            {chapters.map(({ chapter, days }) => (
              <details key={chapter.id}>
                <summary>《<span data-source-text={chapter.sourceName}>{chapter.title}</span>》<span>{days.size} 日</span></summary>
                <p>{[...days].sort((a, b) => a - b).map((day) => {
                  const date = new Date(day * 86400000);
                  return `${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`;
                }).join("、")}</p>
                <Link href={readingPath(chapter.id, true)} prefetch={false}>全本 →</Link>
                <Link href={readingPath(chapter.id)} prefetch={false}>精读 →</Link>
              </details>
            ))}
          </div>
        </>
      ) : <p>这一年没有保存研读日期。</p>}
      {book.seals.length > 0 && (
        <ul className="annual-seals">
          {book.seals.map(({ chapter, full, date }) => (
            <li key={`${chapter.id}-${full}`}>
              <Link href={readingPath(chapter.id, full)} prefetch={false}>
                《{chapter.title}》{full ? "全篇" : "选段"}读毕
              </Link>
              <RecordDate value={date} />
            </li>
          ))}
        </ul>
      )}
      {book.visits.length > 0 && (
        <details className="annual-visits">
          <summary>最近一次浏览在本年 · {book.visits.length} 篇</summary>
          {[...book.visits].sort((a, b) => b.visit.timestamp - a.visit.timestamp).map(({ chapter, visit }) => (
            <Link key={chapter.id} href={readingPath(chapter.id, visit.full)} prefetch={false}>
              <span>《{chapter.title}》{visit.full ? "全本" : "精读"}</span> <RecordDate value={visit.timestamp} />
            </Link>
          ))}
        </details>
      )}
    </div>
  );
}

function Threads({ book, labels }: { book: JournalYear; labels: ConceptIndex["labels"] }) {
  const topics = [...book.concepts].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="annual-topics">
      <h3>笔下的概念</h3>
      {topics.length ? (
        <>
          <p>出自当年的摘藏与眉批。点开概念查看原段。</p>
          {topics.map(([id, evidence]) => (
            <details key={id}>
              <summary>{labels[id]}<span>{evidence.length} 处</span></summary>
              <div>
                {evidence.map(({ chapter, passageId }) => <Source key={passageId} chapter={chapter} id={passageId} />)}
                <Link href={`/concepts/${id}/`} prefetch={false}>读「{labels[id]}」释义 →</Link>
              </div>
            </details>
          ))}
        </>
      ) : <p>当年的收藏和眉批没有可对应的概念标签。仅浏览篇章不会记在这里。</p>}
    </div>
  );
}

function Draft({ text, createdAt, current }: { text: string; createdAt: number; current: boolean }) {
  return (
    <div className="annual-draft">
      <p><RecordDate value={createdAt} /> {new Date(createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} · {current ? "现稿" : "旧稿"}</p>
      <blockquote data-no-script-convert="">{text}</blockquote>
    </div>
  );
}

function Manuscripts({ book, years }: { book: JournalYear; years: JournalYear[] }) {
  const records = [...book.writings.values()].sort((a, b) => b.drafts.at(-1)!.createdAt - a.drafts.at(-1)!.createdAt);
  return (
    <section className="annual-writing">
      <h3>重读手记 <span>{records.length} 处 · {records.reduce((n, r) => n + r.drafts.length, 0)} 稿</span></h3>
      {records.map(({ chapter, passageId, drafts }) => {
        const inquiry = inquiries.find((q) => q.passageId === passageId);
        const other = years.filter((y) => y !== book).flatMap((y) => y.writings.get(passageId)?.drafts ?? []);
        return (
          <article className="journal-entry" key={passageId}>
            <header>
              <Source chapter={chapter} id={passageId} />
              {inquiry && <Link href={`${inquiry.path}#pause`} prefetch={false}>再答「{inquiry.name}」 →</Link>}
            </header>
            {inquiry && <h4>{inquiry.title}</h4>}
            {drafts.map((draft, i) => <Draft key={i} {...draft} />)}
            {other.length > 0 && (
              <details className="other-drafts">
                <summary>对读其他年份的 {other.length} 稿</summary>
                {other.sort((a, b) => a.createdAt - b.createdAt).map((draft, i) => <Draft key={i} {...draft} />)}
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}

interface AlmanacProps {
  leaves: JournalLeaf[] | null;
  index: ConceptIndex;
  initial: number | undefined;
}

export default function Almanac({ leaves, index, initial }: AlmanacProps) {
  const years = useMemo(() => journalYears(leaves ?? [], index), [leaves, index]);
  const [chosen, setChosen] = useState<number>();
  const book = years.find((y) => y.year === (chosen ?? initial)) ?? years[0];
  return (
    <section id="almanac" className="journal-section" aria-labelledby="annual-title">
      <div className="journal-rule">
        <h2 id="annual-title">思想年鉴</h2>
        {book && (
          <select aria-label="年鉴年份" value={book.year} onChange={(e) => setChosen(Number(e.target.value))}>
            {years.map(({ year }) => <option key={year} value={year}>{year} 年</option>)}
          </select>
        )}
      </div>
      {!book ? leaves && (
        <div className="annual-blank">
          <h3>还没有可编入年鉴的记录</h3>
          <p>读过一段，收藏一句，或写下第一份手记，日后都能在这里重看。</p>
          <Link href="/reading-routes/" prefetch={false}>从一问开始 →</Link>
        </div>
      ) : (
        <div key={book.year} className="annual-volume">
          <p className="sr-only" role="status">{book.year} 年 · 研读 {book.days.size} 日 · {book.writings.size} 处手记</p>
          <div className="annual-spread">
            <Calendar book={book} />
            <Threads book={book} labels={index.labels} />
          </div>
          {book.clippings.length > 0 && (
            <details className="annual-clippings">
              <summary>这一年的摘藏 · {book.clippings.length} 则</summary>
              {[...book.clippings].sort((a, b) => b.item.createdAt - a.item.createdAt).map(({ chapter, item }) => (
                <Clipping key={item.passageId} chapter={chapter} item={item} />
              ))}
            </details>
          )}
          {book.writings.size > 0 && <Manuscripts book={book} years={years} />}
        </div>
      )}
      <details className="annual-method">
        <summary>年鉴如何记载？</summary>
        <p>按本机日历归年。保存阅读位置或落印才留下研读日，同篇同日两种读本只计一天。旧版没有逐日记录时，只认留下续读位置的那一天。最近浏览每篇只保留一次，不算研读天数或读毕。</p>
        <p>只列仍在书斋的读毕印、收藏、眉批与旧稿，每稿归入实际保存年份。题目标在相应的全本段落旁，不能区分是在问读还是正文中落笔。</p>
        <p>概念来自精读节的编辑标签。全本只关联有引句可对读的精读节，不逐字分析手记。同一段落既收藏又改写，在当年每个概念下只计一处。</p>
      </details>
    </section>
  );
}
