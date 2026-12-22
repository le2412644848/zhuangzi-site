import "./inquiry.css";

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import AnnotationPanel from "@/components/AnnotationPanel";
import CollectionJsonLd from "@/components/CollectionJsonLd";
import StaticBlock from "@/components/StaticBlock";
import { chapterTitles } from "@/lib/chapter-lookup";
import { getEdition } from "@/lib/edition";
import { inquiries } from "@/lib/inquiries";
import { passageHref } from "@/lib/passage-number";
import { buildPageMetadata, canonicalUrl, CONTENT_LAST_MODIFIED, SITE_URL } from "@/lib/site";
import { registerStaticBlocks, staticBlocksRev } from "@/lib/static-html";

import { stories } from "../stories";
import { inquiryBlocks } from "./blocks";
import InquiryReturn from "./InquiryReturn";

type Props = { params: Promise<{ id: string }> };

export const generateStaticParams = () => inquiries.map(({ id }) => ({ id }));

function getInquiry(id: string) {
  const q = inquiries.find((item) => item.id === id);
  if (!q) notFound();
  return q;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, title, description, path } = getInquiry((await params).id);
  return buildPageMetadata({ title: `${name} · ${title} · 一问多篇`, description, path, type: "article" });
}

export default async function InquiryPage({ params }: Props) {
  const q = getInquiry((await params).id);
  const { id, path, title, description, chapterId, passageId } = q;
  const src = `${path}blocks.json`;
  registerStaticBlocks(src, inquiryBlocks(q));
  const rev = staticBlocksRev(src);
  const { circle, lead, alt, pause, hint } = stories[id]!;
  const line = title.indexOf("，") + 1;
  const mark = title.indexOf(circle, line);
  const next = inquiries[(inquiries.indexOf(q) + 1) % inquiries.length]!;
  const chapter = chapterTitles[chapterId];
  const url = canonicalUrl(path);
  return (
    <article className="question-scroll" data-inquiry-copy="" key={id}>
      <CollectionJsonLd path={path} data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Article",
            headline: `${q.name} · ${title}`,
            url,
            image: `${SITE_URL}${q.image}`,
            description,
            dateModified: CONTENT_LAST_MODIFIED,
            inLanguage: "zh-Hans",
            publisher: { "@id": `${SITE_URL}/#organization` },
            isBasedOn: q.chapters.map((ch) => getEdition(ch).revision),
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "首页", item: canonicalUrl("/") },
              { "@type": "ListItem", position: 2, name: "主题阅读路线", item: canonicalUrl("/reading-routes") },
              { "@type": "ListItem", position: 3, name: q.name, item: url },
            ],
          },
        ],
      }} />
      <Link className="question-back no-print" href="/reading-routes/#inquiries" prefetch={false}>← 主题阅读路线</Link>
      <header className="question-cover">
        <div>
          <p>一问 · 多篇<span>{q.name}</span></p>
          <h1>{title.slice(0, line)}<br />{title.slice(line, mark)}<em>{circle}</em>{title.slice(mark + 1)}</h1>
          <p>{lead[0]}<br />{lead[1]}</p>
        </div>
        <Image className="chapter-painting" src={q.image} width={864} height={486} alt={alt} preload />
      </header>

      <StaticBlock src={src} rev={rev} id="story" />
      <section className="question-pause" id="pause" aria-labelledby="pause-title">
        <h2 id="pause-title">{pause}</h2>
        <p>{hint}</p>
        <AnnotationPanel chapterId={chapterId} passageId={passageId} inline />
        <p className="question-private">
          草稿暂存于当前标签页。存入本机书斋后，与<Link href={passageHref(chapterId, passageId)} prefetch={false}>
            《{chapter}》全本第 {q.paragraph} 段
          </Link>的批注相通。
        </p>
      </section>
      <StaticBlock src={src} rev={rev} id="reply" />

      <footer className="question-end">
        <Link href={`/chapters/${chapterId}/text/?read=1#passage-${chapterId}-t1`} prefetch={false}>从头读《{chapter}》 →</Link>
        <Link href="/bookmarks/#annotations" prefetch={false}>去书斋看批注 →</Link>
        <p>引文取自中文维基文库《莊子》，点篇名可核原段。图画与串讲为本站编绘。<Link prefetch={false} href="/attributions/#edition">版本与授权</Link></p>
        <Link className="question-next no-print" href={next.path} prefetch={false}>
          <span>下一问 · {next.name}</span>
          <strong>{next.title} →</strong>
        </Link>
      </footer>
      <InquiryReturn id={id} />
    </article>
  );
}
