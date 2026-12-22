"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getProgress, readingPath, setFinished } from "@/lib/reading-progress";

export default function ReadingEnd({ id, title, full = false }: { id: string; title: string; full?: boolean }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const sync = () => setDone(!!getProgress(id, full)?.completedAt);
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [id, full]);

  function toggle() {
    const ok = setFinished(id, title, full, !done);
    setError(!ok);
    if (ok) setDone(!done);
  }

  return (
    <div className="reading-end no-print">
      <button type="button" aria-pressed={done} onClick={toggle}>
        <span aria-hidden="true">{done ? "阅" : "卷"}</span>
        {done ? "已读毕 · 撤销" : full ? "标记全篇读毕" : "标记选段读毕"}
      </button>
      {error && <p role="alert">未能保存，请检查浏览器的本地存储权限。</p>}
      {full ? (
        <Link href="/report/#seals" prefetch={false}>查看三十三篇印谱</Link>
      ) : (
        <Link href={readingPath(id, true)} prefetch={false}>读《{title}》全本原文 →</Link>
      )}
    </div>
  );
}
