import { ChapterPainting } from "@/app/chapters/illustrations";
import { chapters } from "@/data/chapters";
import { chapterTitles } from "@/lib/chapter-lookup";
import { getEdition } from "@/lib/edition";
import type { Inquiry } from "@/lib/inquiries";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { locateText, readingText } from "@/lib/reading-text";
import { renderStatic } from "@/lib/static-html";

import { type Citation, stories } from "../stories";

const numerals = ["一", "二", "三"];

/** 展示、切繁和高亮共用一份底文，首尾任一处移位或同句误中前文都要中止构建。 */
export function excerpt([chapter, n, from = "", through]: Citation) {
  const ch = chapters.find((c) => c.title === chapter);
  if (!ch) throw new Error(`问读篇名不存在：${chapter}`);
  const paragraph = getEdition(ch.id).paragraphs[n - 1];
  if (!paragraph) throw new Error(`问读段号不存在：${chapter} ${n}`);
  const { id, source, display } = paragraph;
  const start = source.indexOf(from);
  const end = through ? source.indexOf(through, start) : source.length;
  if (start < 0 || end < start || (from && source.lastIndexOf(from) !== start) ||
      (through && source.lastIndexOf(through) !== end)) {
    throw new Error(`问读引句与底本不符或边界不唯一：${id} ${from}…${through ?? ""}`);
  }
  const raw = source.slice(start, end + (through?.length ?? 0));
  const text = readingText(raw);
  const range = locateText(display, text);
  const offset = readingText(source.slice(0, start)).length;
  if (!range || range[0] < offset || range[1] > offset + text.length || text.length > 512) {
    throw new Error(`问读引句不能定位：${id}「${text}」`);
  }
  return { chapterId: ch.id, id, raw, text };
}

function Lines({ lines, section }: { lines: (string | Citation)[]; section: string }) {
  return lines.map((line, i) => {
    if (typeof line === "string") return <p key={i}>{line}</p>;
    const { chapterId, id, raw, text } = excerpt(line);
    return (
      <figure className="question-excerpt" id={`${section}-${i + 1}`} key={i}>
        <blockquote cite={passageHref(chapterId, id)} data-source-text={raw}>{text}</blockquote>
        <figcaption>
          <a href={passageHref(chapterId, id, text)}>
            《{line[0]}》{passageLabel(chapterId, id)} <span aria-hidden="true">→</span>
          </a>
        </figcaption>
      </figure>
    );
  });
}

function ScenePainting({ art: [image, alt] }: { art: [string | number, string] }) {
  if (typeof image === "number") return <ChapterPainting order={image} alt={alt} />;
  const width = image === "gourd" ? 864 : 640;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="chapter-painting" width={width} height={width * 9 / 16} loading="lazy" alt={alt} src={`/ink/${image}.avif`} />;
}

export function inquiryBlocks(q: Inquiry) {
  const story = stories[q.id];
  if (!story) throw new Error(`缺少问读：${q.id}`);
  const scenes = story.scenes.map((scene, i) => {
    const citation = scene.lines.find((line) => typeof line !== "string");
    if (!citation) throw new Error(`问读缺少引句：${scene.slug}`);
    return { ...scene, chapter: citation[0], number: numerals[i] };
  });
  const study = chapters.find((ch) => ch.id === q.chapterId);
  const { comparison, coda } = story;
  return {
    story: renderStatic(
      <>
        <nav className="question-index no-print" aria-label="问读篇次">
          {scenes.map(({ slug, number, title, chapter }) => (
            <a key={slug} href={`#${slug}`}><span>{number}</span>{title}<small>{chapter}</small></a>
          ))}
        </nav>
        {scenes.map(({ slug, number, title, chapter, art, lines }) => (
          <section key={slug} className="question-scene" id={slug} aria-labelledby={`${slug}-title`}>
            <header>
              <h2 id={`${slug}-title`}><span>{number}</span>{title}</h2>
              <p>《{chapter}》</p>
              <ScenePainting art={art} />
            </header>
            <div><Lines lines={lines} section={slug} /></div>
          </section>
        ))}
      </>
    ),
    reply: renderStatic(
      <details className="question-reply" id="reply">
        <summary><span>展开{story.reveal}</span><span>收起{story.reveal}</span></summary>
        <div>
          <Lines lines={story.reply} section="reply" />
          <aside id="comparison">
            <h3>{comparison.title}</h3>
            <p>{comparison.text}</p>
            {comparison.links.map(([n, phrase, label]) => {
              const passage = study?.passages[n - 1];
              if (!passage?.original.includes(phrase)) throw new Error(`问读精读引句不符：${q.id}「${phrase}」`);
              return (
                <a key={n} href={passageHref(q.chapterId, passage.id, phrase)}>
                  《{chapterTitles[q.chapterId]}》{passageLabel(q.chapterId, passage.id)} · {label} →
                </a>
              );
            })}
          </aside>
          <h3>余问 · {coda.title}</h3>
          <Lines lines={coda.lines} section="coda" />
          <a href="#pause" className="no-print">回看我的回答 ↑</a>
        </div>
      </details>
    ),
  };
}
