"use client";

import { useEffect, useRef, useState } from "react";

import { useAnnotation } from "@/lib/annotations";

import NoteHistory from "./NoteHistory";

interface AnnotationPanelProps {
  chapterId: string;
  passageId: string;
  inline?: boolean;
}

export default function AnnotationPanel({
  chapterId,
  passageId,
  inline = false,
}: AnnotationPanelProps) {
  const { annotation, save, remove } = useAnnotation(chapterId, passageId);
  // 问读和原段共用已保存的批注，未提交的两份草稿互不覆盖。
  const draftKey = `zhuangzi-${inline ? "inquiry" : "annotation"}-draft:${passageId}`;
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? annotation?.text ?? "";
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(undefined);

  /**
   * 关闭面板 = 移除段落根节点上的 .annotation-on 类（显示状态由 CSS 控制）。
   * 不接收 onClose 函数 prop —— 函数无法跨 server/client 边界序列化，
   * 且面板与工具条之间刻意不共享 React 状态（见 PassageView 减重说明）。
   */
  const closePanel = () => {
    panelRef.current?.closest("[data-passage-root]")?.classList.remove("annotation-on");
  };

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(sessionStorage.getItem(draftKey));
    } catch { /* 无法使用会话存储时仍可直接写入书斋。 */ }
  }, [draftKey]);

  const edit = (value: string | null) => {
    setDraft(value);
    try {
      if (!value?.trim() || value === annotation?.text) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, value);
    } catch { /* 暂存失败不影响本次编辑。 */ }
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleSave = () => {
    if (!text.trim()) return;
    try {
      save(text.trim());
      edit(null);
      setFailed(false);
      setSaved(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setSaved(false), 2000);
    } catch {
      setFailed(true);
    }
  };

  const handleDelete = () => {
    try {
      remove();
      edit(null);
      setFailed(false);
      closePanel();
    } catch {
      setFailed(true);
    }
  };

  return (
    <div ref={panelRef} className={inline ? "inline-note" : "rounded-lg border border-[var(--border-light)] bg-[var(--bg-secondary)] p-3"}>
      {!inline && <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          <span className="seal-char" aria-hidden="true">注</span>批注
        </span>
        <button
          type="button"
          onClick={closePanel}
          aria-label="关闭批注"
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>}

      <textarea
        value={text}
        onChange={(e) => {
          setSaved(false);
          edit(e.target.value);
        }}
        aria-label={inline ? "我的回答" : "批注内容"}
        placeholder={inline ? "此刻，我想…" : "写下你的感悟…"}
        rows={3}
        className="w-full text-sm bg-transparent border border-[var(--border-color)] rounded px-3 py-2 text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-accent)] resize-none"
      />

      {annotation && <NoteHistory note={annotation} />}
      {failed && <p role="alert">未能写入，请检查浏览器的存储权限和可用空间。</p>}
      <div className="flex flex-wrap items-center justify-end gap-2 mt-2">
        {draft?.trim() && draft !== annotation?.text && (
          <span className="mr-auto text-xs text-[var(--text-secondary)]">草稿 · 未保存</span>
        )}
        {annotation && !inline && (
          <button
            onClick={handleDelete}
            className="text-xs text-red-500/70 hover:text-red-500 transition-colors"
          >
            {annotation.previous?.length ? "删除含旧稿" : "删除"}
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={!text.trim()}
          aria-live="polite"
          className={`text-xs px-3 py-1 rounded transition-colors ${
            saved
              ? "bg-green-500/20 text-green-600"
              : "bg-[var(--text-accent)]/10 text-[var(--text-accent)] hover:bg-[var(--text-accent)]/20"
          }`}
        >
          {saved ? "已保存 ✓" : inline ? (annotation ? "保存新稿 · 留存旧稿" : "存入我的书斋") : "保存"}
        </button>
      </div>
    </div>
  );
}
