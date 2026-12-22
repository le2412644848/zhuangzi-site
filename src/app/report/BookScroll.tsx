"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { ChapterPainting } from "@/app/chapters/illustrations";
import { passageHref, passageLabel } from "@/lib/passage-number";
import type { JournalLeaf } from "@/lib/reading-journal";
import { readingPath } from "@/lib/reading-progress";

import { Clipping, Manuscript, RecordDate } from "./Entries";

function LeafText({ leaf }: { leaf: JournalLeaf }) {
  const { chapter, notes, bookmarks, visit } = leaf;
  const { id, plate } = chapter;
  const note = notes[0];
  const bookmark = bookmarks[0];
  const entry = note && (!bookmark || note.createdAt >= bookmark.createdAt) ? note : bookmark;
  const target = entry?.passageId ?? plate.passageId;
  return (
    <div className="folio-letter">
      <Link className="folio-line" href={passageHref(id, target, entry ? undefined : plate.quote)} prefetch={false}>
        <span>{entry ? ("text" in entry ? "我的手记" : "我的摘藏") : "题画"} · {passageLabel(id, target)} ↗</span>
        {entry
          ? <p data-no-script-convert="">{"text" in entry ? entry.text : entry.preview}</p>
          : <p data-source-text={plate.source}>{plate.quote}</p>}
      </Link>
      <p className="folio-date">
        {entry ? <RecordDate value={entry.createdAt} /> : visit
          ? `《${chapter.title}》 · ${chapter.fullCount} 段`
          : leaf.latest ? <>最近记录 · <RecordDate value={leaf.latest} /></> : "此篇尚未留笔"}
      </p>
      <nav className="folio-editions" aria-label={`${chapter.title}的两个读本`}>
        {(["full", "study"] as const).map((mode) => {
          const progress = leaf[mode];
          const full = mode === "full";
          const point = progress?.passageId;
          return (
            <Link key={mode} href={readingPath(id, full)} prefetch={false}>
              {point ? passageLabel(id, point) : full ? "全本原文" : "选段精读"} →
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function LeafRecords({ leaf }: { leaf: JournalLeaf }) {
  const { chapter, full, study, visit, notes, bookmarks } = leaf;
  const older = notes.reduce((n, a) => n + (a.previous?.length ?? 0), 0);
  return (
    <div className="folio-records">
      <p>
        {visit && <span>最近浏览{visit.full ? "全本" : "精读"} · <RecordDate value={visit.timestamp} /></span>}
        {full?.completedAt && <span>全篇读毕 · <RecordDate value={full.completedAt} /></span>}
        {study?.completedAt && <span>选段读毕 · <RecordDate value={study.completedAt} /></span>}
      </p>
      {(notes.length > 0 || bookmarks.length > 0) && (
        <details>
          <summary>展读本篇 · 收藏 {bookmarks.length}　眉批 {notes.length}{older > 0 && `　旧稿 ${older}`}</summary>
          {bookmarks.map((item) => <Clipping key={item.passageId} chapter={chapter} item={item} />)}
          {notes.map((note) => <Manuscript key={note.passageId} chapter={chapter} note={note} />)}
        </details>
      )}
    </div>
  );
}

export function Seals({ leaf }: { leaf: JournalLeaf }) {
  return (
    <span className="folio-seals">
      {leaf.full?.completedAt && <b className="seal-full" title="全篇读毕" aria-label="全篇读毕">阅</b>}
      {leaf.study?.completedAt && <b title="选段读毕" aria-label="选段读毕">研</b>}
    </span>
  );
}

export default function BookScroll({ leaves, initial }: { leaves: JournalLeaf[]; initial: number | undefined }) {
  const [page, setPage] = useState(() => {
    if (initial !== undefined && leaves[initial]) return initial;
    return leaves.reduce((last, leaf, i) => leaf.latest > leaves[last]!.latest ? i : last, 0);
  });
  const track = useRef<HTMLDivElement>(null);
  const active = useRef(page);
  const drag = useRef(0);
  const leaf = leaves[page]!;
  const count = leaves.length;

  useLayoutEffect(() => {
    const strip = track.current!;
    // 横竖屏切换后用篇序对齐，不沿用旧宽度下的像素位置。
    const align = () => { strip.scrollLeft = -active.current * strip.scrollWidth / count; };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [count]);

  function turn(to: number) {
    const strip = track.current;
    if (!strip || to < 0 || to >= count) return;
    const animate = Math.abs(to - page) === 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({ left: -to * strip.scrollWidth / count, behavior: animate ? "smooth" : "instant" });
  }

  return (
    <>
      <div className="folio-mount">
        <div className="folio-strip" dir="rtl" tabIndex={0} ref={track}
          role="group" aria-label="三十三篇画卷，从右向左滑动或按左右键翻篇"
          onScroll={(e) => {
            const el = e.currentTarget;
            const next = Math.round(-el.scrollLeft * count / el.scrollWidth);
            if (next >= 0 && next < count && next !== active.current) {
              active.current = next;
              setPage(next);
            }
          }}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            if (e.key === "ArrowLeft") turn(page + 1);
            else if (e.key === "ArrowRight") turn(page - 1);
            else if (e.key === "Home") turn(0);
            else if (e.key === "End") turn(count - 1);
            else return;
            e.preventDefault();
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse" || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const delta = e.clientX - drag.current;
            if (Math.abs(delta) > 36) turn(page + Math.sign(delta));
          }}
        >
          {leaves.map((item, index) => (
            <div key={item.chapter.id} className="folio-picture" dir="ltr" aria-hidden={page !== index}>
              <ChapterPainting order={item.chapter.order} alt={item.chapter.plate.alt} />
              <div className="folio-inscription">
                <span>{item.chapter.category} · 第{item.chapter.order}篇</span>
                <h2 data-source-text={item.chapter.sourceName}>{item.chapter.title}</h2>
                <Seals leaf={item} />
              </div>
            </div>
          ))}
        </div>
        <LeafText key={leaf.chapter.id} leaf={leaf} />
      </div>
      <div className="folio-controls">
        <button type="button" disabled={page === count - 1} onClick={() => turn(page + 1)}>← 后一篇</button>
        <div className="folio-register">
          {leaves.map((l, i) => <i key={l.chapter.id} data-current={i === page || undefined}
            aria-hidden="true" data-finished={!!l.full?.completedAt || undefined} data-recorded={!!l.latest || undefined} />)}
          <input type="range" dir="rtl" aria-label="按篇序翻卷" aria-valuetext={leaf.chapter.title}
            min="1" max={count} value={page + 1} onChange={(e) => turn(e.target.valueAsNumber - 1)} />
        </div>
        <select className="folio-page" aria-label="跳至篇章" value={page} onChange={(e) => turn(Number(e.target.value))}>
          {leaves.map((l, i) => (
            <option value={i} key={l.chapter.id}>
              {String(i + 1).padStart(2, "0")} · {l.chapter.title}{l.latest ? " ＊" : ""}
            </option>
          ))}
        </select>
        <button type="button" disabled={page === 0} onClick={() => turn(page - 1)}>前一篇 →</button>
      </div>
      <span className="sr-only" role="status">{`第 ${page + 1} 篇，${leaf.chapter.title}`}</span>
      <LeafRecords key={`records-${leaf.chapter.id}`} leaf={leaf} />
    </>
  );
}
