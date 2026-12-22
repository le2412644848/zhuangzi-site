import Link from "next/link";

import NoteHistory from "@/components/NoteHistory";
import type { Annotation, Bookmark } from "@/lib/annotations";
import { inquiries } from "@/lib/inquiries";
import { passageHref, passageLabel } from "@/lib/passage-number";
import type { JournalChapter } from "@/lib/reading-journal";

export function RecordDate({ value }: { value: number }) {
  const date = new Date(value);
  return (
    <time dateTime={date.toISOString()}>
      {date.getFullYear()} 年 {date.getMonth() + 1} 月 {date.getDate()} 日
    </time>
  );
}

export function Source({ chapter, id }: { chapter: JournalChapter; id: string }) {
  return (
    <Link href={passageHref(chapter.id, id)} prefetch={false}>
      《<span data-source-text={chapter.sourceName}>{chapter.title}</span>》{passageLabel(chapter.id, id)} ↗
    </Link>
  );
}

export function Clipping({ chapter, item }: { chapter: JournalChapter; item: Bookmark }) {
  return (
    <article className="journal-entry">
      <header><Source chapter={chapter} id={item.passageId} /><RecordDate value={item.createdAt} /></header>
      <blockquote data-no-script-convert="">{item.preview}</blockquote>
    </article>
  );
}

export function Manuscript({ chapter, note }: { chapter: JournalChapter; note: Annotation }) {
  const inquiry = inquiries.find((q) => q.passageId === note.passageId);
  return (
    <article className="journal-entry">
      <header><Source chapter={chapter} id={note.passageId} /><RecordDate value={note.createdAt} /></header>
      {inquiry && (
        <Link data-inquiry-copy="" href={`${inquiry.path}#pause`} prefetch={false}>
          重读「{inquiry.name}」 · {inquiry.title} →
        </Link>
      )}
      <blockquote data-no-script-convert="">{note.text}</blockquote>
      <NoteHistory note={note} />
    </article>
  );
}
