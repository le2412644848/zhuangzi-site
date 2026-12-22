"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import DeskPick, { DeskTray } from "@/components/DeskPick";
import SearchBar from "@/components/SearchBar";
import SourceExcerpt from "@/components/SourceExcerpt";
import { pairings } from "@/data/pairings";
import { type CatalogItem, catalogMatches, chapters } from "@/lib/catalog-search";
import { deskHref } from "@/lib/desk";
import { type Edition, frequencyHref, termKey } from "@/lib/frequency";
import { isTextPassage, passageHref, passageLabel, validChapter } from "@/lib/passage-number";
import { cachePictures } from "@/lib/prefetch";
import { type ReadingLink, readingLink, restoreReadingLink } from "@/lib/reading-return";
import { locateText } from "@/lib/reading-text";
import { prepareOfflineSearch, search, type SearchResult } from "@/lib/search";

const scopes = [
  ["all", "双读本"],
  ["full", "全本"],
  ["study", "精读"],
] as const;

interface SearchPoint {
  search: string;
  visible: number;
  link: ReadingLink;
}

function IndexShelf({ items }: { items: CatalogItem[] }) {
  const groups = new Map<string, CatalogItem[]>();
  for (const item of items) {
    const list = groups.get(item.kind) ?? [];
    list.push(item);
    groups.set(item.kind, list);
  }
  const render = (item: CatalogItem) => (
    <Link key={item.id} id={`index-${item.id}`} href={item.href} prefetch={false} className="shelf-ref">
      <span>{item.title}</span><small>{item.detail}</small>
    </Link>
  );
  return (
    <aside className="index-shelf" aria-label="题名与编辑关联">
      <h2>题名与编辑关联</h2>
      <small>按题名、别称和主题选录，不计入词频。</small>
      {[...groups].map(([kind, links]) => (
        <section key={kind} aria-label={kind}>
          <h3 className="rubric">{kind}</h3>
          <div>
            {links.slice(0, 2).map(render)}
            {links.length > 2 && <details>
              <summary>另有 {links.length - 2} 条{kind}</summary>
              {links.slice(2).map(render)}
            </details>}
          </div>
        </section>
      ))}
    </aside>
  );
}

function TermCount({ term, edition, results }: { term: string; edition: Edition; results: SearchResult[] }) {
  const full = edition === "full";
  const lines = results.filter((row) => row.occurrences && isTextPassage(row.passageId) === full);
  return (
    <Link className="term-count" href={frequencyHref(term, edition)} prefetch={false}>
      <span>{full ? "全本" : "精读"}</span>
      <strong>{lines.reduce((n, row) => n + row.occurrences, 0)} 次</strong>
      <span>{lines.length} {full ? "段" : "节"} · {new Set(lines.map((r) => r.chapterId)).size} 篇</span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}

function SourceHit({ result, term }: { result: SearchResult; term: string }) {
  const { chapterId, passageId, original, source, matchText, matchField, occurrences } = result;
  const range = locateText(original, matchText);
  return (
    <article className="source-hit">
      <Link id={`hit-${passageId}`} href={passageHref(chapterId, passageId, matchText)} prefetch={false}>
        <h3>
          {result.chapterTitle}<small>{passageLabel(chapterId, passageId)}</small>
          {occurrences > 1 && <small>本{isTextPassage(passageId) ? "段" : "节"} {occurrences} 次</small>}
        </h3>
        {matchField !== "original" && <small className="hit-note" data-no-script-convert={result.variant ? "" : undefined}>
          {result.variant ?? (matchField === "allusion" ? "典故出处 · 题名不作引文" : "词组共现 · 非连续引文")}
        </small>}
        {term && matchField === "original" && !occurrences &&
          <small className="hit-note">字形通检或跨句读 · 不计词频</small>}
        <p><SourceExcerpt original={original} source={source} range={range} /></p>
        {result.translation && <small className="line-clamp-2">参考译文 · {result.translation}</small>}
      </Link>
      <DeskPick passageId={passageId} range={range} />
    </article>
  );
}

function Starters() {
  return (
    <div className="search-starters">
      <h2>从一个问题开始</h2>
      {pairings.map(({ title, label, lines, image }) => (
        <Link key={title} href={deskHref(lines.map((l) => l.id))} prefetch={false}>
          <Image src={image} width={180} height={102} alt="" className="chapter-painting" />
          <div><small className="rubric">{label}</small><strong>{title}</strong></div>
          <span>对读 →</span>
        </Link>
      ))}
    </div>
  );
}

export default function SearchResults() {
  const searchParams = useSearchParams();
  useEffect(prepareOfflineSearch, []);
  useEffect(() => cachePictures(pairings.map((p) => p.image)), []);
  return <SearchWorkspace key={searchParams.toString()} />;
}

function SearchWorkspace() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q")?.trim() ?? "";
  const term = termKey(initialQuery);
  const scope = scopes.find(([id]) => id === searchParams.get("scope"))?.[0] ?? "all";
  const chapter = searchParams.get("chapter");
  const chapterId = validChapter(chapter) ? chapter : null;
  const literal = !!term && searchParams.get("mode") === "literal";
  const [visible, setVisible] = useState(20);
  const [results, setResults] = useState<SearchResult[]>([]);
  const catalog = useMemo(() => literal ? [] : catalogMatches(initialQuery), [initialQuery, literal]);
  const chapterTitle = chapters.find((c) => c.id === chapterId)?.title;
  const [loading, setLoading] = useState(!!initialQuery);
  const [error, setError] = useState<string | null>(null);
  const returning = useRef<SearchPoint | null>(null);
  const work = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialQuery) return;
    // 连续改词时只采纳最后一次查询的结果
    let cancelled = false;
    search(initialQuery, { scope, limit: Infinity })
      .then((rows) => {
        if (cancelled) return;
        const point: SearchPoint | undefined = history.state?.searchPoint;
        returning.current = point?.search === location.search ? point : null;
        setResults(rows);
        setVisible(returning.current?.visible ?? 20);
        // 结果已就位，撤掉首屏占位高度（结果不足一屏时页脚回到原位）
        delete document.documentElement.dataset.searching;
      })
      .catch((e) => {
        if (cancelled) return;
        console.error("[Search]", e);
        setError("未能载入原文，请联网后刷新重试。");
        delete document.documentElement.dataset.searching;
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialQuery, scope]);

  // 先把原来展开的结果装回列表，再按那一条的相对位置恢复；换屏后不沿用旧 scrollY。
  useEffect(() => {
    const point = returning.current;
    if (!point || loading || point.search !== location.search) return;
    return restoreReadingLink(work.current, point.link, document.querySelector(".desk-tray")?.clientHeight);
  }, [results, loading]);

  // 离开搜索页时清掉占位标记
  useEffect(() => () => {
    delete document.documentElement.dataset.searching;
  }, []);

  const hits = results.filter((r) => (!literal || r.occurrences > 0) && (!chapterId || r.chapterId === chapterId));
  const showShelf = catalog.length > 0 && !literal;
  const href = (nextScope: string, onlyLiteral = literal, restrict = chapterId) => {
    const params = new URLSearchParams({ q: initialQuery, scope: nextScope });
    if (onlyLiteral) params.set("mode", "literal");
    if (restrict) params.set("chapter", restrict);
    return `/search/?${params}`;
  };

  return (
    <div ref={work} onClickCapture={(e) => {
      if (!initialQuery || loading) return;
      // 对读入口会吸顶，用眼前的一条结果校准位置，焦点仍交还原入口。
      const tray = e.target instanceof Element ? e.target.closest(".desk-tray a")?.getBoundingClientRect() : null;
      const anchor = tray ? Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".source-hit a[id]")).find((a) => {
        const box = a.getBoundingClientRect();
        return box.bottom >= (tray.bottom + innerHeight) / 2 && box.top < innerHeight;
      }) : undefined;
      const link = readingLink(e, anchor);
      if (!link) return;
      const searchPoint: SearchPoint = { search: location.search, visible, link };
      history.replaceState({ ...history.state, searchPoint }, "");
    }}>
      <div className="collection-search">
        <SearchBar initialValue={initialQuery} initialCatalog={{ catalogMatches }} />
      </div>

      <DeskTray />
      {(!initialQuery || (!loading && !results.length && !catalog.length && !error)) && (
        <div className="collection-filters items-center mb-8">
          <span className="text-sm text-[var(--text-secondary)] mr-1">试试</span>
          {["无用", "逍遥游", "天籁", "庖丁解牛", "相濡以沫", "庄周梦蝶"].map((word) => (
            <Link key={word} href={`/search/?q=${encodeURIComponent(word)}`} prefetch={false}>{word}</Link>
          ))}
        </div>
      )}
      {!initialQuery && <Starters />}

      {initialQuery && loading && (
        <div className="mb-6 text-center text-sm text-[var(--text-secondary)]" role="status">
          正在加载搜索索引…
        </div>
      )}

      {initialQuery && error && (
        <div className="mb-6 text-center text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </div>
      )}

      {initialQuery && !loading && <div className="search-work">
        {term && !error && <div className="tally-band">
          <h2>{chapterId && `《${chapterTitle || chapterId}》`}「{term}」字面统计</h2>
          {scope !== "study" && <TermCount term={term} edition="full" results={hits} />}
          {scope !== "full" && <TermCount term={term} edition="study" results={hits} />}
        </div>}
        <div className={`search-spread${showShelf ? " with-shelf" : ""}${hits.length ? "" : " index-only"}`}>
        {showShelf && <IndexShelf items={catalog} />}
        <section className="source-hits" aria-label="查阅原文">
          <div className="search-controls">
            <nav className="ink-choices" aria-label="按读本筛选">
              {scopes.map(([id, name]) => (
                <Link key={id} href={href(id)} prefetch={false}
                  aria-current={scope === id ? "page" : undefined}>{name}</Link>
              ))}
            </nav>
            {term && <Link className="ink-link" href={href(scope, !literal)} prefetch={false}>
              {literal ? "含典故与异文" : "只看字面用例"}
            </Link>}
          </div>
          {chapterId && <Link className="ink-link" href={href(scope, literal, null)} prefetch={false}>
            限《{chapterTitle || chapterId}》 · 看全部篇章 →
          </Link>}
          {!error && <p className="match-count" role="status">
            {hits.length
              ? `${literal ? "字面用例" : "原文与出处"} · ${hits.length} 条${!literal ? "，不搜译注" : ""}`
              : `此范围未见「${initialQuery}」${showShelf ? "，可从题名与编辑关联读起。" : "，试试较短的字词。"}`}
          </p>}
          {hits.slice(0, visible).map((result) => (
            <SourceHit key={result.passageId} result={result} term={term} />
          ))}
        {hits.length > visible && (
          <button type="button" className="block mx-auto my-5 text-[var(--text-accent)]"
            onClick={() => setVisible((n) => n + 20)}>继续看其余 {hits.length - visible} 条</button>
        )}
        </section>
        </div>
      </div>}
    </div>
  );
}
