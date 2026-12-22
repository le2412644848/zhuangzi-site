import { chaptersMeta } from "@/data/chapters/metadata";
import { innerReadings } from "@/data/inner";
import { STARTER_CHAPTER_IDS, volumes } from "@/lib/chapters";
import { getEdition } from "@/lib/edition";
import { inquiries } from "@/lib/inquiries";
import { passageHref } from "@/lib/passage-number";
import { internalHref, renderStatic } from "@/lib/static-html";

import { ChapterPainting } from "./illustrations";

export const CHAPTER_LIST_SRC = "/chapters/blocks.json";

function CatalogQuestion({ id, title }: { id: string; title: string }) {
  const reading = innerReadings[id];
  const inquiry = inquiries.find((q) => q.chapterId === id);
  return (
    <>
      {reading && (
        <a className="catalog-question catalog-reading" data-inquiry-copy="" aria-label={`${title}句读 · 随文笺 · ${reading.prompt}`}
          title={reading.prompt} href={passageHref(id, `${id}-t${reading.paragraph}`, reading.phrase)}>
          句读{!inquiry && <span> · 随文笺</span>}
        </a>
      )}
      {inquiry && (
        <a className="catalog-question" data-inquiry-copy="" href={inquiry.path} title={inquiry.title} aria-label={`问读 · ${inquiry.name}`}>
          问读{!reading && <span> · {inquiry.name}</span>}
        </a>
      )}
    </>
  );
}

/** 列表作为静态块由 SSR 直出，不把同一份篇目和摘要重复写进 RSC 载荷。 */
export function chapterListBlocks(): Record<string, string> {
  return {
    body: renderStatic(
      <>
        {volumes.map(({ id, title, count, description, art }) => (
          <section className="catalog-volume" key={id} id={id} aria-labelledby={`${id}-name`}>
            <header className={`catalog-cover ${art}`}>
              <h2 id={`${id}-name`}>{title}<span>{count}</span></h2>
              <p>{description}</p>
            </header>
            <div className="catalog-list">
              {chaptersMeta.filter((ch) => ch.category === title).map((ch) => (
                <article className="catalog-entry" key={ch.id} data-chapter-progress={ch.id}>
                  <ChapterPainting order={ch.order} />
                  <div>
                    <div className="catalog-title">
                      <span className="catalog-number">{String(ch.order).padStart(2, "0")}</span>
                      <h3>
                        <a href={internalHref(`/chapters/${ch.id}/text`)} aria-label={`${ch.title}全本原文`}>{ch.title}</a>
                      </h3>
                      {STARTER_CHAPTER_IDS.has(ch.id) && <span className="catalog-starter">入门首选</span>}
                      <div className="catalog-actions">
                        <span data-reader="full">全本 {getEdition(ch.id).paragraphs.length} 段</span>
                        <a data-reader="study" href={internalHref(`/chapters/${ch.id}`)} aria-label={`${ch.title}选段精读`}>
                          精读 {ch.passageCount} 节
                        </a>
                        <CatalogQuestion id={ch.id} title={ch.title} />
                      </div>
                    </div>
                    <p>{ch.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </>
    ),
  };
}
