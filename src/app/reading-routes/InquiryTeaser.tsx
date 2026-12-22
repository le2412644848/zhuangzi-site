import "./teaser.css";

import Image from "next/image";
import Link from "next/link";

import { chapterTitles } from "@/lib/chapter-lookup";
import { inquiries } from "@/lib/inquiries";

export default function InquiryTeaser({ illustrated = false }: { illustrated?: boolean }) {
  const [first, ...rest] = inquiries;
  if (!first) return null;
  const line = first.title.indexOf("，") + 1;
  return (
    <section id="inquiries" data-inquiry-copy="" className={`inquiry-shelf${illustrated ? " illustrated" : ""}`} aria-labelledby="inquiry-title">
      <header>
        <h2 id="inquiry-title">一问 · 多篇</h2>
        <span />
        {illustrated
          ? <a href="#themes">按主题选篇 ↓</a>
          : <Link href="/reading-routes/#inquiries" prefetch={false}>问读图录 →</Link>}
      </header>
      <div className="inquiry-spread">
        <Link className="question-teaser" href={first.path} prefetch={false}>
          <small>{first.name}</small>
          <strong>{first.title.slice(0, line)}<br />{first.title.slice(line)}</strong>
          <Image className="chapter-painting" src={first.image} alt="" width={864} height={486} />
          {illustrated && <p>{first.chapters.map((id) => chapterTitles[id]).join(" · ")}</p>}
          <span>循问而读 <span aria-hidden="true">→</span></span>
        </Link>
        <div className="inquiry-ledger">
          {rest.map((q) => (
            <Link key={q.id} href={q.path} prefetch={false}>
              {illustrated && <Image className="chapter-painting" src={q.image} alt="" width={864} height={486} />}
              <small>{q.name}</small>
              <strong>{q.title}</strong>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
