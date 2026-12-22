"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { readingPath } from "@/lib/reading-progress";
import { useResume } from "@/lib/use-resume";

export default function ReadingActions({ chapterIds }: { chapterIds: string[] }) {
  const router = useRouter();
  const lastPath = useResume()?.href;

  const openRandom = () => {
    const choices = chapterIds.filter((id) => !lastPath?.startsWith(readingPath(id)));
    router.push(readingPath(choices[Math.floor(Math.random() * choices.length)]!, true));
  };

  return (
    <div className="reading-actions">
      <Link href={lastPath ?? readingPath(chapterIds[0]!, true)} prefetch={false}>
        <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" fill="none" aria-hidden="true">
          <path d="M12 6C9 4 5 4 2 5v14c3-1.2 7-1.2 10 1 3-2.2 7-2.2 10-1V5c-3-1-7-1-10 1Zm0 0v14" />
        </svg>
        {lastPath ? "继续阅读" : "开始阅读"}
      </Link>
      <button type="button" onClick={openRandom}>
        <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
          <path d="M3 6h2c6 0 8 12 14 12h2m-4-4 4 4-4 4M3 18h2c2.1 0 3.6-1.4 5.1-3.4m3.9-5.3C15.5 7.4 17 6 19 6h2m-4-4 4 4-4 4" />
        </svg>
        随机一篇
      </button>
    </div>
  );
}
