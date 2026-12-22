"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { passageHref } from "@/lib/passage-number";
import { type RelatedPassage, relatedPassages } from "@/lib/study-index";

export default function RelatedReadings({
  chapterId,
  concepts,
}: {
  chapterId: string;
  concepts: string[];
}) {
  const [related, setRelated] = useState<RelatedPassage[]>([]);

  useEffect(() => {
    if (!concepts || concepts.length === 0) return;
    let cancelled = false;

    relatedPassages(chapterId, 8, concepts).then((rows) => {
      if (!cancelled) setRelated(rows);
    }).catch(() => { /* 离线未缓存的关联条目不影响正文。 */ });

    return () => {
      cancelled = true;
    };
  }, [chapterId, concepts]);

  if (related.length === 0) return null;

  return (
    <div className="mt-8 pt-6 border-t border-[var(--border-light)]">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-[var(--text-accent)] tracking-wide font-serif">
          跨篇互证 · 关联阅读
        </h3>
        <span className="text-xs text-[var(--text-muted)]">以庄解庄 · 义理相发</span>
      </div>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {related.map((p) => (
          <Link
            key={`${p.chapterId}-${p.passageId}`}
            href={passageHref(p.chapterId, p.passageId, p.original)}
            prefetch={false}
            className="p-3 rounded-lg border border-[var(--border-light)] hover:border-[var(--text-accent)]/40 hover:bg-[var(--hover-bg)] transition-all group block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-accent)] transition-colors">
                《{p.chapterTitle}》
              </span>
              <span className="text-[10px] text-[var(--color-accent-vermilion)] tracking-wider">
                跨篇互证 ↗
              </span>
            </div>
            <p className="text-xs text-[var(--text-primary)] mt-1.5 leading-relaxed line-clamp-2">
              {p.original}…
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
