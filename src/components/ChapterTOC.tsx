"use client";

import { useEffect, useRef, useState } from "react";

import { replacePassageAnchor, setCurrentPassage, subscribeCurrentPassage } from "@/lib/passage-dom";

interface TocItem {
  id: string;
  label: string;
  sourceLabel?: string;
}

interface ChapterTOCProps {
  /** 目录条目（服务端已裁剪为 id + 短标题，避免整篇章节对象进 RSC 载荷） */
  items: TocItem[];
}

/**
 * 章节目录（右侧固定悬浮）。
 *
 * 章节页减重：props 从「整个 chapter 对象」收窄为「id + 短标签」数组 ——
 * 原实现把整篇章节（原文/译文/注疏全文）序列化进 RSC 载荷。
 * 沉浸模式隐藏由 CSS 完成（html.immersive-mode .chapter-toc），
 * 组件不再订阅任何全局状态。
 *
 * 短标签本身已带「N. 」前缀（服务端 `${i + 1}. ${原文…}`），
 * 组件不再叠加序号，避免出现「1. 1. 北冥有鱼」的重复编号（视觉复审 N4）。
 */
export default function ChapterTOC({ items }: ChapterTOCProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // 当前阅读到的段落（与 RecordReading / ScholarMarginNotes 共用同一个 IntersectionObserver）
  useEffect(() => subscribeCurrentPassage((el) => setActiveId(el.id)), [items]);

  // 只滚动目录本身，避免 scrollIntoView 带动正文、打断引句定位。
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector('[aria-current="location"]');
    if (!list || !active) return;
    const reveal = () => {
      const box = list.getBoundingClientRect();
      const row = active.getBoundingClientRect();
      if (row.top < box.top || row.bottom > box.bottom) {
        list.scrollTop += (row.top + row.bottom - box.top - box.bottom) / 2;
      }
    };
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(list);
    return () => resize.disconnect();
  }, [activeId, collapsed]);

  if (items.length <= 1) return null;

  const jumpTo = (id: string) => {
    const passage = document.getElementById(`passage-${id}`);
    if (!passage) return;
    // 长篇离屏段落是估算高度，平滑滚动途中逐段排版会让终点偏移。
    passage.scrollIntoView({ behavior: "instant", block: "start", inline: "start" });
    replacePassageAnchor(passage.id);
    // 卷尾几段可能落在同一滚动位置，不能只靠 scroll 事件更新续读点。
    setCurrentPassage(passage);
  };

  return (
    <nav aria-label="章节目录" className="chapter-toc">
      <select
        aria-label="本篇目录"
        className="xl:hidden cursor-pointer"
        value=""
        onChange={(event) => jumpTo(event.target.value)}
      >
        <option value="" disabled>本篇目录</option>
        {items.map((p) => <option key={p.id} value={p.id} data-source-text={p.sourceLabel}>{p.label}</option>)}
      </select>
      <div className={`toc-list hidden xl:block fixed right-4 top-28 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-sm overflow-hidden ${collapsed ? "w-10" : "w-52"}`}>
        {/* Header */}
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "展开章节目录" : "折叠章节目录"}
          className="w-full flex items-center justify-between px-3 py-2 border-b border-[var(--border-light)] cursor-pointer text-left bg-transparent"
          onClick={() => setCollapsed(!collapsed)}
        >
          {!collapsed && (
            <span className="text-sm font-medium text-[var(--text-accent)] tracking-wider">本篇目录</span>
          )}
          <span className="text-[10px] text-[var(--text-secondary)] ml-auto">
            {collapsed ? "☰" : "−"}
          </span>
        </button>

        {/* TOC items */}
        {!collapsed && (
          <div ref={listRef} className="max-h-[60vh] overflow-y-auto py-1">
            {items.map((p) => (
              <a
                key={p.id}
                href={`#passage-${p.id}`}
                data-source-text={p.sourceLabel}
                aria-current={activeId === `passage-${p.id}` ? "location" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  jumpTo(p.id);
                }}
              >
                {p.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
