"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { clearRecent, getReadingHistory, readingPath, type Visit } from "@/lib/reading-progress";

export default function ReadingHistoryWidget() {
  const [history, setHistory] = useState<Visit[]>([]);

  useEffect(() => {
    const initial = getReadingHistory();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(initial);
    const handler = () => setHistory(getReadingHistory());
    window.addEventListener("reading-recorded", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("reading-recorded", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  if (history.length === 0) return null;

  return (
    <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[var(--text-accent)] tracking-[0.08em]">
            最近浏览
          </h3>
          <button
            type="button"
            onClick={clearRecent}
            title="保留续读位置与读毕标记"
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            清除最近浏览
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {history.slice(0, 6).map((item) => (
            <Link
              key={`${item.chapterId}-${item.timestamp}`}
              href={readingPath(item.chapterId, item.full)}
              prefetch={false}
              className="tag hover:border-[var(--text-accent)] hover:text-[var(--text-accent)] hover:bg-[var(--hover-bg)] transition-all cursor-pointer py-1.5 px-3 text-xs"
            >
              {item.chapterTitle} · {item.full ? "全本" : "精读"}
            </Link>
          ))}
        </div>
    </section>
  );
}
