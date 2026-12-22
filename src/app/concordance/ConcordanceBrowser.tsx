"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import type { ConcordanceWord } from "@/lib/concordance-data";
import { distribution, type Edition, frequencyHref, literalSearchHref, prepareCorpus, termKey } from "@/lib/frequency";
import { useIndexView } from "@/lib/reading-return";
import { literalKey } from "@/lib/reading-text";
import { loadPassages, prepareOfflineSearch } from "@/lib/search";

type Words = Record<Edition, ConcordanceWord[]>;

export function WordList({ rows, scope }: { rows: ConcordanceWord[]; scope: Edition }) {
  return (
    <table className="word-list">
      <thead>
        <tr>
          <th scope="col">词目</th><th scope="col">次数</th>
          <th scope="col">{scope === "full" ? "段数" : "节数"}</th><th scope="col">篇数</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ word, total, sections, chapters }) => (
          <tr key={word}>
            <th scope="row"><Link href={frequencyHref(word, scope)} prefetch={false}>{word}</Link></th>
            <td>{total}</td><td>{sections}</td><td>{chapters}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function findWord(query: string, scope: Edition) {
  const corpus = await loadPassages(scope);
  const { total, matches, chapters } = distribution(prepareCorpus(corpus), query);
  const titles = new Map(corpus.map((row) => [row.chapterId, row.chapterTitle]));
  return {
    total, sections: matches.length,
    chapters: [...chapters].map(([id, entry]) => ({ id, title: titles.get(id), ...entry })),
  };
}

function WordDetail({ query, scope, region }: {
  query: string; scope: Edition; region: ReturnType<typeof useIndexView>["region"];
}) {
  const [stats, setStats] = useState<Awaited<ReturnType<typeof findWord>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    findWord(query, scope).then((value) => {
      if (active) setStats(value);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [query, scope]);

  if (failed) return <p role="alert">未能载入原文，请联网后重新查词。</p>;
  if (!stats) return <p role="status">正在核对原文…</p>;
  const unit = scope === "full" ? "段" : "节";
  const peak = Math.max(...stats.chapters.map((ch) => ch.count), 1);
  return (
    <section className="word-detail" {...region}>
      <header>
        <h2>「{query}」</h2>
        <p role="status">{stats.total} 次 · {stats.sections} {unit} · {stats.chapters.length} 篇</p>
      </header>
      {stats.total > 0 ? (
        <>
          <p>依篇序排列，墨线长短表示本篇出现次数。点篇名读原段。</p>
          <div className="word-spread">
            {stats.chapters.map((ch) => (
              <Link key={ch.id} href={literalSearchHref(query, scope, ch.id)} prefetch={false}>
                <span>{ch.title}</span>
                <i aria-hidden="true"><b style={{ width: `${100 * ch.count / peak}%` }} /></i>
                <span>{ch.count} 次</span>
                <small>{ch.sections} {unit}</small>
              </Link>
            ))}
          </div>
        </>
      ) : <p>此读本没有连续出现这个字词。可转到全文检索，另查典故、异文或概念。</p>}
      <footer>
        {!!stats.total && <Link className="ink-action" href={literalSearchHref(query, scope)} prefetch={false}>查看全部用例</Link>}
        <Link className="ink-link" href={`/search/?q=${encodeURIComponent(query)}`} prefetch={false}>会通检索 →</Link>
        <Link className="ink-link" href={`/concordance/?scope=${scope}`} prefetch={false}>回到词表</Link>
      </footer>
    </section>
  );
}

export default function ConcordanceBrowser({ words }: { words: Words }) {
  const params = useSearchParams();
  useEffect(prepareOfflineSearch, []);
  const scope = params.get("scope") === "study" ? "study" : "full";
  const query = params.get("q") ?? "";
  return <WordIndex key={`${scope}:${query}`} rows={words[scope]} query={query} scope={scope} />;
}

function WordIndex({ rows, query, scope }: { rows: ConcordanceWord[]; query: string; scope: Edition }) {
  const { view: { input, limit }, setView, region } = useIndexView({ input: query, limit: 24 });
  const router = useRouter();
  const term = termKey(input);
  const valid = !!term || !input.trim();
  const examples = term ? rows.filter((row) => literalKey(row.word).includes(term)) : rows;
  const selecting = !!term && term === termKey(query);

  return (
    <>
      <div className="word-tools">
        <nav aria-label="词频读本" className="ink-choices">
          {(["full", "study"] as const).map((id) => (
            <Link key={id} aria-current={id === scope ? "page" : undefined}
              href={frequencyHref(input.trim(), id)} prefetch={false}>
              {id === "full" ? "全本 · 691 段" : "精读 · 161 节"}
            </Link>
          ))}
        </nav>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (term) router.push(frequencyHref(input.trim(), scope));
        }}>
          <input type="search" aria-label="搜索词语" value={input} maxLength={128}
            placeholder="输入任意字词，如「每至于族」" aria-invalid={!valid}
            onChange={(e) => setView({ input: e.target.value, limit: 24 })} />
          <button className="ink-action" type="submit" disabled={!term}>查词</button>
        </form>
      </div>
      <p className="word-rule">按原文连续字串计，同段多见分别计次，段数只记一段。简繁合计，叠字按起字计；不跨标点或删节，不计篇名、异文、译注及通假替换。</p>
      {!valid ? <p role="alert">查词请只输入连续汉字，带标点的句子请用全文检索。</p> :
        selecting ? <WordDetail scope={scope} query={input.trim()} region={region} /> :
          <div {...region}>
            <p className="rubric" role="status">
              {term ? `词表含此字串的有 ${examples.length} 项，按「查词」可直接统计原文。` : `选录 ${rows.length} 个词目 · 按次数排列`}
            </p>
            {!!examples.length && <WordList rows={examples.slice(0, limit)} scope={scope} />}
            {limit < examples.length && <button type="button" className="ink-link" onClick={() => setView({ input, limit: limit + 48 })}>
              再看 {Math.min(48, examples.length - limit)} 项 →
            </button>}
          </div>}
    </>
  );
}
