import type { ReactNode } from "react";

import type { ChapterMeta } from "@/data/chapters/metadata";
import { getEdition } from "@/lib/edition";
import { chapterParallels, type ParallelLink } from "@/lib/parallels";
import { readingText } from "@/lib/reading-text";
import { renderStatic } from "@/lib/static-html";

import { SceneLink } from "../../illustrations";
import { EditionBar, InquiryLink } from "../EditionBar";
import { chapterSlips } from "./slips";

type Paragraph = ReturnType<typeof getEdition>["paragraphs"][number];

function Original({ id, source, variants, parallels, slips }: Paragraph & {
  parallels: ParallelLink[];
  slips: ReturnType<typeof chapterSlips>;
}) {
  // 底本的异文偏移按 Unicode 码点记录，不能按 UTF-16 截断扩展区汉字。
  const chars = [...source];
  const runs: ReactNode[] = [];
  let start = 0;
  const words = slips?.entries[id] ?? [];
  const study = slips?.studies[id];
  function run(end: number, alternate?: string, index?: number) {
    if (start === end) return;
    const raw = chars.slice(start, end).join("");
    const word = index === undefined ? undefined : words[index];
    runs.push(
      <span key={start} data-source-text={raw}
        data-slip={word?.start} data-alternate={word?.alternate ? "" : undefined}
        role={word ? "button" : undefined} tabIndex={word ? 0 : undefined} aria-haspopup={word ? "dialog" : undefined}
        className={alternate ? "variant-reading" : undefined}
        title={alternate ? `一作「${alternate}」` : undefined}>{readingText(raw)}</span>
    );
    start = end;
  }
  const marks = variants.map(([at, lemma, other]) => ({ at, end: at + [...lemma].length, other, index: undefined as number | undefined }));
  words.forEach(({ start: at, end }, index) => {
    const variant = marks.find((m) => m.at === at && m.end === end);
    if (variant && variant.index === undefined) variant.index = index;
    else marks.push({ at, end, index, other: "" });
  });
  for (const { at, end, other, index } of marks.sort((a, b) => a.at - b.at)) {
    if (at < start) throw new Error(`随文笺与其他词位或异文重叠：${id} ${at}`);
    run(at);
    run(end, other, index);
  }
  run(chars.length);
  return (
    <>
      <p className="original-text annotated-original reading-prose">{runs}</p>
      {study && (
        <details className="translation-block passage-study" data-inquiry-copy="">
          <summary><span>译读</span>{study.title}</summary>
          <div>
            <h3>本站试译</h3>
            <p className="translation-text reading-prose">{study.text}</p>
            <h3>句读</h3>
            <p>{study.turn}</p>
          </div>
        </details>
      )}
      {variants.length > 0 && (
        <ul className="text-variants" lang="zh-Hant" data-no-script-convert="">
          {variants.map(([at, lemma, other]) => (
            <li key={at}>
              {chars.slice(Math.max(0, at - 4), at).join("")}<b>{lemma}</b>{chars.slice(at + [...lemma].length, at + [...lemma].length + 4).join("")}
              <span>「{lemma}」一作「{other}」</span>
            </li>
          ))}
        </ul>
      )}
      {parallels.length > 0 && (
        <nav className="text-parallels no-print" aria-label="对读旧录">
          <span>对读旧录</span>
          {parallels.map(({ href, label, phrase }) => (
            <a key={href} href={href}>{label} · {phrase} →</a>
          ))}
        </nav>
      )}
    </>
  );
}

export function textBlocks(chapter: ChapterMeta, parallels = chapterParallels(chapter.id),
  slips = chapterSlips(chapter.id)): Record<string, string> {
  const { paragraphs, sourceName, variantCount } = getEdition(chapter.id);
  const passages = paragraphs.map(({ id, display }) => ({ id, original: display }));
  return {
    head: renderStatic(
      <>
        <header className="reader-heading">
          <div className="reader-title">
            <div><span>{chapter.category}</span>第{chapter.order}篇</div>
            <h1 data-source-text={sourceName}>{chapter.title}</h1>
          </div>
          <SceneLink chapter={{ ...chapter, passages }} full />
          <p className="text-sm text-[var(--text-secondary)]">
            {slips ? "逐段译读" : "清简阅读"} · {paragraphs.length} 段 · 异文 {variantCount} 处
          </p>
        </header>
        <EditionBar id={chapter.id} full />
        <InquiryLink id={chapter.id} />
      </>
    ),
    ...Object.fromEntries(paragraphs.map((p) => [
      p.id, renderStatic(<Original {...p} parallels={parallels.get(p.id) ?? []} slips={slips} />),
    ])),
  };
}
