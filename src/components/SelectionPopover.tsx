"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { changeHighlight, getHighlights, type Ink, inkSource } from "@/lib/highlights";
import { inkOffsets, selectedInk } from "@/lib/ink-ranges";
import { originalNodes } from "@/lib/passage-dom";
import { passageLabel } from "@/lib/passage-number";

interface SelectionPopoverProps {
  chapterId: string;
  chapterTitle: string;
}

interface SelectionState {
  text: string;
  translation: boolean;
  start: number;
  existing: Ink | undefined;
  slip: HTMLElement | undefined;
  passageId: string;
  top: number;
  left: number;
}

const emptySubscribe = () => () => {};

export default function SelectionPopover({ chapterId, chapterTitle }: SelectionPopoverProps) {
  const router = useRouter();
  const [selectionState, setSelectionState] = useState<SelectionState | null>(null);
  const [inkStatus, setInkStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const handleSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectionState(null);
      return;
    }

    // 注音、夹注不计入原文字位；跨原译或跨段的选区没有唯一落点。
    const anchorNode = sel.anchorNode;
    const focusNode = sel.focusNode;
    if (!anchorNode || !focusNode) {
      setSelectionState(null);
      return;
    }

    const anchorEl = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode.parentElement);
    const focusEl = (focusNode instanceof HTMLElement ? focusNode : focusNode.parentElement);
    if (!anchorEl || !focusEl || anchorEl.closest("[data-jiazhu-injected]") || focusEl.closest("[data-jiazhu-injected]")) {
      setSelectionState(null);
      return;
    }

    const prose = ".original-text, .translation-text, .pinyin-original";
    const passageTarget = anchorEl.closest(prose);
    if (!passageTarget || passageTarget !== focusEl.closest(prose) || anchorEl.closest("rt") || focusEl.closest("rt")) {
      setSelectionState(null);
      return;
    }

    const passageAnchor = anchorEl.closest('[id^="passage-"]');
    if (!passageAnchor) {
      setSelectionState(null);
      return;
    }

    const passageId = passageAnchor.id.replace(/^passage-/, "");
    if (!passageId) {
      setSelectionState(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const { text, start, translation } = selectedInk(passageTarget, range);
    if (!text || [...text].length > 140) {
      setSelectionState(null);
      return;
    }
    let existing: Ink | undefined;
    try {
      const list = getHighlights()[`${chapterId}::${passageId}`];
      if (list?.length) {
        const whole = originalNodes(passageTarget).map((node) => node.data).join("");
        const offset = [...whole].slice(0, start).join("").length;
        existing = list.find((mark) => {
          if (mark.translation !== undefined && mark.translation !== translation) return false;
          const at = inkOffsets(whole, mark);
          return at && at[0] === offset && at[1] === offset + text.length;
        });
      }
    } catch { /* 不影响引证复制 */ }
    const rect = range.getBoundingClientRect();
    if ((rect.width === 0 && rect.height === 0) || rect.bottom < 0 || rect.top > window.innerHeight) {
      setSelectionState(null);
      return;
    }

    // 只查当前选区落在的词位，不按同字搜索。选择整词或其中一个字都可开笺。
    const slip = translation ? undefined : Array.from(passageTarget.querySelectorAll<HTMLElement>("[data-slip]"))
      .find((el) => range.intersectsNode(el) && originalNodes(el).map((n) => n.data).join("").includes(text));
    // 触屏工具条含内边距高 54px。窄屏居中，避免右侧按钮被挤成竖列。
    const top = rect.top < 70 ? Math.min(rect.bottom + 8, window.innerHeight - 62) : rect.top - 62;
    const rawLeft = rect.left + rect.width / 2;
    const half = Math.min(slip ? 250 : 210, window.innerWidth / 2);
    const left = Math.max(half, Math.min(window.innerWidth - half, rawLeft));

    setInkStatus("");
    setSelectionState({
      text, start, translation, existing, slip,
      passageId,
      top,
      left,
    });
  }, [chapterId]);

  useEffect(() => {
    let timer: number | undefined;
    const onSelectionEnd = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(handleSelection, 30);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return onSelectionEnd();
      window.clearTimeout(timer);
      setSelectionState(null);
    };

    const onMouseDown = (e: MouseEvent) => {
      // 如果点击在胶囊内，阻止关闭
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) {
        return;
      }
      // 点击外部若选区已折叠，关闭胶囊
      window.setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) {
          setSelectionState(null);
        }
      }, 50);
    };

    // 本组件在首次选中文字后才被加载：挂载时选区已经存在，补处理一次
    onSelectionEnd();

    document.addEventListener("mouseup", onSelectionEnd);
    document.addEventListener("touchend", onSelectionEnd);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("selectionchange", onSelectionEnd);
    document.addEventListener("mousedown", onMouseDown);

    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("mouseup", onSelectionEnd);
      document.removeEventListener("touchend", onSelectionEnd);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("selectionchange", onSelectionEnd);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [handleSelection]);

  // 1. 朱笔圈点
  const handleHighlight = () => {
    if (!selectionState) return;
    const { text, start, translation, existing, passageId } = selectionState;
    try {
      changeHighlight(`${chapterId}::${passageId}`, existing ?? { text, start, translation }, !!existing);
      setInkStatus(existing ? "已撤销" : "已圈点");
      window.setTimeout(() => setSelectionState((s) => s === selectionState ? null : s), 850);
    } catch {
      setInkStatus("未保存");
    }
  };

  // 2. 制笺海报
  const handleMakeCard = () => {
    if (!selectionState) return;
    const { text, passageId, translation } = selectionState;
    const params = new URLSearchParams({ text, chapter: chapterTitle });
    if (translation) params.set("source", inkSource(chapterId, passageId, translation).label);
    router.push(`/cards/?${params}`);
    setSelectionState(null);
  };

  // 3. 问庄子
  const handleAsk = () => {
    if (!selectionState) return;
    const { text, passageId, translation } = selectionState;
    const { label } = inkSource(chapterId, passageId, translation);
    const kind = translation ? `${label}（不是原文）` : label;
    const question = `请结合《庄子·${chapterTitle}》${passageLabel(chapterId, passageId)}的语境，解读这句${kind}：「${text}」`;
    window.dispatchEvent(
      new CustomEvent("zhuangzi:ask-selection", {
        detail: { text, chapterTitle, question },
      })
    );
    setSelectionState(null);
  };

  // 4. 引证复制
  const handleCopyCite = async () => {
    if (!selectionState) return;
    const { text, passageId, translation } = selectionState;
    const { href, label } = inkSource(chapterId, passageId, translation);
    const kind = label === "参考译文" ? "参考译文（旧录）" : label;
    const cite = `「${text}」\n——《庄子·${chapterTitle}》${passageLabel(chapterId, passageId)} · ${kind}\n${window.location.origin}${href}`;
    try {
      await navigator.clipboard.writeText(cite);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setSelectionState(null);
      }, 1200);
    } catch {}
  };

  if (!mounted || !selectionState) return null;

  const popover = (
    <div
      ref={popoverRef}
      role="toolbar"
      data-inquiry-copy=""
      aria-label="划词工具栏"
      className="selection-tools fixed z-[9999] -translate-x-1/2 flex items-center gap-1 px-1.5 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] shadow-xl backdrop-blur-md animate-fade-in"
      style={{
        top: `${selectionState.top}px`,
        left: `${selectionState.left}px`,
      }}
      onMouseDown={(e) => {
        // 阻止默认行为以防选区被立刻消除
        e.preventDefault();
      }}
    >
      {selectionState.slip && (
        <button type="button" aria-haspopup="dialog" className="slip-lookup" onClick={() => {
          window.getSelection()?.removeAllRanges();
          setSelectionState(null);
          selectionState.slip?.click();
        }}>查词</button>
      )}
      {/* 1. 朱笔圈点 */}
      <button
        type="button"
        onClick={handleHighlight}
        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-full hover:bg-[var(--hover-bg)] text-[var(--color-accent-vermilion)] transition-colors"
        title={selectionState.existing ? "撤销这一处圈点" : "独立存入书斋，不改写批注"}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent-vermilion)]" />
        <span aria-live="polite">{inkStatus || (selectionState.existing ? "撤销圈点" : "朱笔圈点")}</span>
      </button>

      <span className="w-px h-3 bg-[var(--border-light)]" />

      {/* 2. 制笺海报 */}
      <button
        type="button"
        onClick={handleMakeCard}
        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-full hover:bg-[var(--hover-bg)] text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-colors"
        title="制作文笺书签海报"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
        </svg>
        <span>制笺海报</span>
      </button>

      <span className="w-px h-3 bg-[var(--border-light)]" />

      {/* 3. 问庄子 */}
      <button
        type="button"
        onClick={handleAsk}
        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-full hover:bg-[var(--hover-bg)] text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-colors"
        title="向庄子 AI 发起提问"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
        </svg>
        <span>问庄子</span>
      </button>

      <span className="w-px h-3 bg-[var(--border-light)]" />

      {/* 4. 引证复制 */}
      <button
        type="button"
        onClick={handleCopyCite}
        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-full hover:bg-[var(--hover-bg)] text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-colors"
        title="复制标准学术引证格式"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
        </svg>
        <span>{copied ? "已复制 ✓" : "引证复制"}</span>
      </button>
    </div>
  );

  return createPortal(popover, document.body);
}
