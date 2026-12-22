"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { onCacheIdle } from "@/lib/prefetch";

export interface DailySnippet {
  chapterId: string;
  chapterTitle: string;
  passageNum: number;
  original: string;
}

/** 译文按需加载的地址（src/app/daily-translations.json/route.ts 构建期生成） */
const TRANSLATIONS_URL = "/daily-translations.json";

// 模块级缓存：同一会话内只取一次（悬停预热与点击共用同一个 Promise）
type Translations = Record<string, string>;
let translationsPromise: Promise<Translations> | null = null;

function loadTranslations(): Promise<Translations> {
  translationsPromise ??= fetch(TRANSLATIONS_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data: unknown) => {
      // 形状不对（被劫持成 HTML 错误页、旧版缓存…）按失败处理，不让坏数据进状态
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad payload");
      return data as Translations;
    })
    .catch((err) => {
      translationsPromise = null; // 失败不缓存，允许重试
      throw err;
    });
  return translationsPromise;
}

function todaySeed(now: Date): number {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const today = `${y}-${m}-${d}`;
  let seed = 0;
  for (let i = 0; i < today.length; i++) {
    seed = ((seed << 5) - seed) + today.charCodeAt(i);
    seed = seed & seed;
  }
  return Math.abs(seed);
}

export default function DailyPassage({ pool }: { pool: DailySnippet[] }) {
  const [idx, setIdx] = useState(0);
  const [dateLabel, setDateLabel] = useState("");
  const [showTranslation, setShowTranslation] = useState(false);
  const [translations, setTranslations] = useState<Translations | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const requestTranslations = () => {
    setLoadFailed(false);
    loadTranslations().then(setTranslations, () => setLoadFailed(true));
  };

  // 悬停 / 聚焦 / 触摸即预热，点击时译文通常已就绪
  const prewarm = () => {
    loadTranslations().then(setTranslations, () => {});
  };

  const toggleTranslation = () => {
    const next = !showTranslation;
    setShowTranslation(next);
    if (next && !translations) requestTranslations();
  };

  // 空闲时补存译文，之后离线打开首页也能看。
  useEffect(() => onCacheIdle(() => {
    loadTranslations().then(setTranslations, () => {});
  }), []);

  useEffect(() => {
    if (pool.length === 0) return;
    // 水合后下一帧即切入当日段落，拆分长任务的同时避免晚更新重置 LCP，
    // 并以纯算术拼接替代 toLocaleDateString 规避首屏冷加载 ICU 本地化表开销
    const raf = window.requestAnimationFrame(() => {
      const now = new Date();
      setIdx(todaySeed(now) % pool.length);
      setDateLabel(`${now.getMonth() + 1}月${now.getDate()}日`);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pool.length]);

  const daily = pool[idx] ?? pool[0];
  if (!daily) return null;

  const pNum = daily.passageNum;
  const translation = translations?.[daily.chapterId];

  return (
    <section aria-labelledby="daily-title">
      <div className="archive-heading">
        <h2 id="daily-title">每日一庄</h2>
        <span className="heading-rule" />
        <span className="text-sm text-[var(--text-secondary)]">{dateLabel}</span>
      </div>
      <div className="daily-leaf">
        <div className="flex items-center justify-between gap-3 text-sm">
          <h3 className="text-[var(--text-accent)] font-semibold tracking-widest">
            {daily.chapterTitle} · 第{pNum}节
          </h3>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--seal)]"
            onClick={() => {
              setShowTranslation(false);
              setIdx((idx + 1) % pool.length);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 11a8 8 0 0 1 15-3l1 2m0-6v6h-6m6 3a8 8 0 0 1-15 3l-1-2m0 6v-6h6" />
            </svg>
            换一则
          </button>
        </div>
        <blockquote className="text-base leading-[2] tracking-wide my-4" aria-live="polite">{daily.original}</blockquote>

        {showTranslation && (
          <div
            id="daily-translation"
            aria-live="polite"
            className="mt-4 p-3.5 sm:p-4 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-light)]"
          >
            {translation ? (
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] italic leading-relaxed">
                {translation}
              </p>
            ) : loadFailed || translations ? (
              // 取不到（离线且未缓存 / 网络错误），或取到的数据里没有这一篇：
              // 说明原因并给出重试，原文与「阅读全文」入口始终可用
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {loadFailed ? "译文暂时取不到，可能是网络已断开。" : "这一段的译文暂缺。"}
                {loadFailed && (
                  <button
                    type="button"
                    onClick={requestTranslations}
                    className="mx-1 font-medium text-[var(--text-accent)] underline underline-offset-2"
                  >
                    重试
                  </button>
                )}
                <span>可先进入全文阅读。</span>
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-[var(--text-muted)] italic leading-relaxed">
                译文载入中…
              </p>
            )}
          </div>
        )}

        {/* 底部操作栏：响应式换行排布 */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-4 border-t border-[var(--border-color)]">
          <button
            type="button"
            onClick={toggleTranslation}
            onPointerEnter={prewarm}
            onFocus={prewarm}
            onTouchStart={prewarm}
            aria-expanded={showTranslation}
            aria-controls="daily-translation"
            className="text-sm font-medium text-[var(--text-accent)] hover:text-[var(--color-accent-deep)] transition-colors"
          >
            {showTranslation ? "收起译文" : "查看白话译文"}
          </button>
          <Link
            href={`/chapters/${daily.chapterId}/#passage-${daily.chapterId}-${pNum}`}
            prefetch={false}
            className="text-sm text-[var(--text-secondary)] transition-colors flex items-center gap-1 shrink-0"
          >
            <span>阅读原文</span>
            <svg className="w-3 h-3" fill="none" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
