"use client";

import { useEffect, useRef } from "react";

import { getHighlights, INK_KEY } from "@/lib/highlights";
import { subscribePassageClass } from "@/lib/passage-dom";
import { canPrefetch, onCacheIdle } from "@/lib/prefetch";
import { useLazyComponent } from "@/lib/use-lazy-component";

/* ---------- 划词菜单（SelectionPopover） ---------- */

const loadReaderTools = () => import("./reader-tools");

/** 首次在原文 / 译文里选中文字时才加载划词菜单 */
export function SelectionPopoverLazy(props: { chapterId: string; chapterTitle: string }) {
  const [Popover, loadPopover] = useLazyComponent(loadReaderTools);

  // 切换繁简走全站字形表的独立入口。只在 SW 接管后空闲补齐，不在首屏挂载工具。
  useEffect(() => onCacheIdle(() => {
    if (canPrefetch()) void Promise.allSettled([loadAnnotationPanel(), loadReaderTools(), import("@/lib/script-display")]);
  }), []);

  useEffect(() => {
    const reader = document.querySelector(".vertical-content");
    if (!reader || !CSS.highlights || typeof Highlight === "undefined") return;
    let stop: (() => void) | undefined;
    let version = 0;
    const refresh = (event?: Event) => {
      if (event instanceof StorageEvent && event.key && event.key !== INK_KEY) return;
      const token = ++version;
      stop?.();
      try {
        const marks = getHighlights();
        if (!Object.keys(marks).some((key) => key.startsWith(`${props.chapterId}::`))) return;
        void loadReaderTools().then(({ watchInk }) => {
          if (token === version) stop = watchInk(reader, marks);
        }).catch(() => { /* 离线未取到圈点工具时，不影响正文。 */ });
      } catch { /* 存储不可用 */ }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("zhuangzi:highlights-updated", refresh);
    return () => {
      version++;
      stop?.();
      window.removeEventListener("storage", refresh);
      window.removeEventListener("zhuangzi:highlights-updated", refresh);
    };
  }, [props.chapterId]);

  useEffect(() => {
    if (Popover) return;
    const onSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
      const node = sel.focusNode;
      const el = node instanceof Element ? node : node?.parentElement;
      if (el?.closest(".original-text, .translation-text, .pinyin-original")) loadPopover();
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, [Popover, loadPopover]);

  return Popover ? <Popover {...props} /> : null;
}

/* ---------- 批注面板（AnnotationPanel） ---------- */

const loadAnnotationPanel = () => import("./AnnotationPanel");

/**
 * 批注面板槽位：段落根节点首次切到 .annotation-on 时才挂载面板
 * （此前每段都直出一个隐藏的面板：逍遥游 8 段共 80 个 DOM 节点、8 个 textarea）。
 * 挂载后保留，显示 / 隐藏仍由 CSS 控制。
 */
export function AnnotationSlot({ chapterId, passageId }: { chapterId: string; passageId: string }) {
  const [Panel, loadPanel] = useLazyComponent(loadAnnotationPanel);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (Panel) return;
    const root = ref.current?.closest("[data-passage-root]");
    if (!root) return;
    const update = () => {
      if (root.classList.contains("annotation-on")) loadPanel();
    };
    update();
    return subscribePassageClass(root, update);
  }, [Panel, loadPanel]);

  return (
    <div ref={ref} className="annotation-panel">
      {Panel && <Panel chapterId={chapterId} passageId={passageId} />}
    </div>
  );
}
