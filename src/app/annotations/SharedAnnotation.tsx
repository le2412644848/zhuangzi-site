"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

import { parseSharedAnnotation } from "@/lib/annotations";
import { passageHref, passageLabel } from "@/lib/passage-number";

import SharedAnnotationEmpty from "./SharedAnnotationEmpty";

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export default function SharedAnnotation({ chapterTitles }: { chapterTitles: Record<string, string> }) {
  const searchParams = useSearchParams();
  const fragment = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const annotation = parseSharedAnnotation(fragment || searchParams.toString());

  if (!annotation || !chapterTitles[annotation.chapterId]) return <SharedAnnotationEmpty />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Link
        href="/"
        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-colors"
      >
        ← 首页
      </Link>

      <h1 className="text-3xl font-bold tracking-wide mt-4 mb-2">共享批注</h1>
      <p className="text-sm text-[var(--text-secondary)] mb-8">
        他人分享的段落批注
      </p>

      <div className="p-6 rounded-lg border border-[var(--border-light)] bg-[var(--bg-card)]">
        <div className="text-xs text-[var(--text-secondary)] mb-3">
          <Link
            href={passageHref(annotation.chapterId, annotation.passageId)}
            className="text-[var(--text-accent)] hover:underline"
          >
            {chapterTitles[annotation.chapterId]}
          </Link>
          {" · "}{passageLabel(annotation.chapterId, annotation.passageId)}
        </div>
        <div data-no-script-convert="" className="text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-secondary)] rounded p-4 whitespace-pre-wrap break-words">
          {annotation.text}
        </div>
        <Link
          href={passageHref(annotation.chapterId, annotation.passageId)}
          className="inline-block mt-4 text-xs text-[var(--text-accent)] hover:underline"
        >
          查看原文 →
        </Link>
      </div>
    </div>
  );
}
