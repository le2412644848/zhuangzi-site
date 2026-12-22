"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import CollectionHeading from "@/components/CollectionHeading";
import NoteHistory from "@/components/NoteHistory";
import {
  type Annotation,
  type Bookmark,
  decodeAndImportSyncCode,
  deleteAnnotation,
  deleteDeskNote,
  type DeskNote,
  encodeSyncCode,
  exportObsidianMarkdown,
  exportUserData,
  getAnnotations,
  getBookmarks,
  getDeskNotes,
  type ImportResult,
  importUserData,
  toggleBookmark,
  withDeskWrite,
} from "@/lib/annotations";
import { chapterOf, deskHref, deskKey } from "@/lib/desk";
import { changeHighlight, getHighlights, type Highlights, inkSource } from "@/lib/highlights";
import { inquiries } from "@/lib/inquiries";
import { passageHref, passageLabel } from "@/lib/passage-number";

type Tab = "bookmarks" | "annotations" | "highlights" | "comparisons";
type Pending = { text: string; sync: boolean; summary: ImportResult };

function importCounts({ added, merged, skipped, invalid }: ImportResult) {
  return `新增 ${added} 条，合并 ${merged} 条，已存在 ${skipped} 条，无效 ${invalid} 条。`;
}

export default function BookmarksClient({ chapterTitles }: { chapterTitles: Record<string, string> }) {
  const chapterTitleOf = (chapterId: string): string => chapterTitles[chapterId] ?? chapterId;

  const [tab, setTab] = useState<Tab>("bookmarks");
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [annotations, setAnnotations] = useState<Record<string, Annotation>>({});
  const [highlights, setHighlights] = useState<Highlights>({});
  const [comparisons, setComparisons] = useState<DeskNote[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSyncPanel, setShowSyncPanel] = useState(false);
  const [generatedSyncCode, setGeneratedSyncCode] = useState<string>("");
  const [inputSyncCode, setInputSyncCode] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const timer = useRef<number>(undefined);

  const flash = useCallback((msg: string) => {
    window.clearTimeout(timer.current);
    setNotice(msg);
    timer.current = window.setTimeout(() => setNotice(null), 6000);
  }, []);

  const refresh = useCallback(() => {
    setBookmarks(getBookmarks());
    setAnnotations(getAnnotations());
    try {
      setHighlights(getHighlights());
    } catch { flash("无法读取本机圈点，请检查存储权限或备份。"); }
    try {
      setComparisons(Object.values(getDeskNotes()).sort((a, b) => b.createdAt - a.createdAt));
    } catch { flash("无法读取本机对读札记，请检查存储权限或备份。"); }
  }, [flash]);

  const preview = useCallback((text: string, sync: boolean) => {
    setPending(null);
    setNotice(null);
    try {
      const summary = (sync ? decodeAndImportSyncCode : importUserData)(text, true);
      if (!summary) return flash(`${sync ? "同步码" : "备份文件"}格式或记录无效，未导入。`);
      setPending({ text, sync, summary });
    } catch {
      flash("未能读取本机记录，未导入。");
    }
  }, [flash]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      refresh();
      const tab = location.hash.slice(1);
      if (tab === "annotations" || tab === "highlights" || tab === "comparisons") setTab(tab);
      // 链接只打开预览，不因访问网址就改写书斋。兼容旧版 query 链接。
      const code = new URLSearchParams(tab).get("sync") ?? new URLSearchParams(location.search).get("sync");
      if (code) {
        history.replaceState(history.state, "", location.pathname);
        preview(code, true);
      }
    });
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer.current);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [preview, refresh]);

  useEffect(() => {
    if (pending) previewRef.current?.focus();
  }, [pending]);

  const annotationList = useMemo(
    () =>
      Object.values(annotations).sort((a, b) => b.createdAt - a.createdAt),
    [annotations]
  );

  const handleExportJson = () => {
    let data;
    try { data = exportUserData(); } catch { return flash("无法读取书斋，未导出备份。"); }
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zhuangzi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("已导出 JSON 备份文件");
  };

  const handleExportObsidian = () => {
    let md;
    try { md = exportObsidianMarkdown(chapterTitleOf); } catch { return flash("无法读取书斋，未导出札记。"); }
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `南华全书-研读札记-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    flash("已导出 Obsidian 札记 (.md)");
  };

  const handleImportFile = async (file: File) => {
    setPending(null);
    try { preview(await file.text(), false); } catch { flash("备份文件读取失败，未导入。"); }
  };

  const handleGenerateSyncCode = () => {
    const code = encodeSyncCode();
    setGeneratedSyncCode(code);
    flash(code ? "已生成本机同步码，可复制使用" : "未能生成同步码，请检查本机记录。");
  };

  const handleCopyText = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      flash(`已复制${label}到剪贴板`);
    });
  };

  const confirmImport = async () => {
    if (!pending) return;
    try {
      const res = await withDeskWrite(() => (pending.sync ? decodeAndImportSyncCode : importUserData)(pending.text));
      if (!res) return flash("记录无效，未导入。");
      setPending(null);
      setInputSyncCode("");
      setGeneratedSyncCode("");
      flash(`合入完成：${importCounts(res)}`);
    } catch {
      flash("未能全部写入。请保留备份，检查浏览器存储空间后重试，已写入的稿件不会重复。");
    } finally {
      refresh();
    }
  };

  const handleDeleteAnnotation = (chapterId: string, passageId: string) => {
    deleteAnnotation(chapterId, passageId);
    setAnnotations(getAnnotations());
    flash("已删除批注");
  };

  const handleRemoveBookmark = (b: Bookmark) => {
    toggleBookmark(b.chapterId, b.passageId, b.chapterTitle, b.preview);
    setBookmarks(getBookmarks());
    flash("已取消收藏段落");
  };

  const inkList = Object.entries(highlights).flatMap(([key, list]) => list.map((mark) => ({ key, mark })));
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "bookmarks", label: "妙句摘藏", count: bookmarks.length },
    { key: "annotations", label: "朱笔眉批", count: annotationList.length },
    { key: "highlights", label: "圈点", count: inkList.length },
    { key: "comparisons", label: "对读札记", count: comparisons.length },
  ];

  return (
    <div className="bookroom max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <CollectionHeading title="我的书斋" subtitle="摘藏、眉批、圈点与对读札记只存于当前浏览器。可备份，也可转到另一台设备。" art="bamboo" />

      <nav className="flex flex-wrap items-center justify-between gap-2 pb-4 -mt-3 mb-5 border-b border-[var(--border-color)] text-sm sm:text-base font-classical text-[var(--book-ink)]" aria-label="书斋卷目">
        <Link href="/report/" prefetch={false} className="py-2 hover:text-[var(--seal)]">读书手卷 →</Link>
        <Link href="/report/#almanac" prefetch={false} className="py-2 hover:text-[var(--seal)]">思想年鉴 →</Link>
        <Link href="/report/#seals" prefetch={false} className="py-2 hover:text-[var(--seal)]">研读印谱 →</Link>
      </nav>

      {/* 数据安全与跨端工具栏 */}
      <div className="p-4 mb-6 card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--border-light)] bg-[var(--bg-secondary)] shadow-xs"
            role="tablist"
            aria-label="收藏、批注、圈点与对读札记"
          >
            {tabs.map((t) => (
              <button
                key={t.key}
                id={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => {
                  setTab(t.key);
                  window.history.replaceState(window.history.state, "", `#${t.key}`);
                }}
                className={`px-1.5 sm:px-4 min-h-11 rounded-lg text-xs sm:text-sm font-serif transition-colors cursor-pointer ${
                  tab === t.key
                    ? "bg-[var(--bg-card)] text-[var(--text-accent)] font-semibold shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.label}
                <span className="ml-1.5 text-xs text-[var(--text-muted)]">
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {/* 工具箱按钮群 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportObsidian}
              className="px-3 py-1.5 rounded-lg border border-[var(--text-accent)]/40 bg-[var(--text-accent)]/10 text-xs font-serif text-[var(--text-accent)] hover:bg-[var(--text-accent)]/20 transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
            >
              <span className="seal-char" aria-hidden="true">記</span>
              导出 Obsidian 札记 (.md)
            </button>
            <button
              type="button"
              onClick={() => setShowSyncPanel((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--hover-bg)] text-xs font-serif text-[var(--text-primary)] transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
            >
              <span className="seal-char" aria-hidden="true">移</span>
              跨端同步码
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-xs font-serif text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs cursor-pointer"
            >
              备份 JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-xs font-serif text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs cursor-pointer"
            >
              恢复
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* 展开的「跨端同步码（手机/电脑免登录瞬移）」面板 */}
        {showSyncPanel && (
          <div className="mt-4 pt-4 border-t border-[var(--border-light)] space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-serif font-semibold bg-[var(--text-accent)]/15 text-[var(--text-accent)]">
                跨设备转移
              </span>
              <span className="text-xs font-serif text-[var(--text-secondary)]">
                在另一台设备粘贴同步码并确认，可合并浏览、续读、读毕、收藏、圈点、批注与对读札记。含笔记与旧稿，未经加密，请勿公开分享。
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 左侧：从本机生成并复制 */}
              <div className="p-3.5 rounded-lg border border-[var(--border-light)] bg-[var(--bg-secondary)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-medium text-[var(--text-primary)]">
                    ① 生成本机同步码
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateSyncCode}
                    className="text-xs font-serif px-2.5 py-1 rounded bg-[var(--text-accent)] text-[var(--btn-accent-text,#ffffff)] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    生成同步码
                  </button>
                </div>
                {generatedSyncCode ? (
                  <div className="space-y-2">
                    <textarea
                      readOnly
                      rows={3}
                      value={generatedSyncCode}
                      className="w-full text-[11px] font-mono p-2 rounded border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] resize-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyText(generatedSyncCode, "同步码")}
                        className="text-xs font-serif px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-card)] hover:text-[var(--text-accent)] transition-colors cursor-pointer"
                      >
                        复制同步码
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}${window.location.pathname}#sync=${encodeURIComponent(
                            generatedSyncCode
                          )}`;
                          handleCopyText(url, "同步链接");
                        }}
                        className="text-xs font-serif px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-card)] hover:text-[var(--text-accent)] transition-colors cursor-pointer"
                      >
                        复制同步链接
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] font-serif">
                    点击右上角按钮即可打包当前设备的收藏与批注。
                  </p>
                )}
              </div>

              {/* 右侧：粘贴外设同步码合入 */}
              <div className="p-3.5 rounded-lg border border-[var(--border-light)] bg-[var(--bg-secondary)] space-y-2.5">
                <span className="text-xs font-serif font-medium text-[var(--text-primary)]">
                  ② 粘贴外设同步码合入
                </span>
                <textarea
                  rows={3}
                  value={inputSyncCode}
                  onChange={(e) => { setPending(null); setInputSyncCode(e.target.value); }}
                  aria-label="粘贴同步码"
                  placeholder="在此粘贴由其他设备生成的 ZZSYNC1:... 同步码"
                  className="w-full text-[11px] font-mono p-2 rounded border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={() => preview(inputSyncCode, true)}
                  className="w-full text-xs font-serif py-1.5 rounded bg-[var(--color-accent-vermilion,#b83b2e)] text-[#ffffff] hover:opacity-90 transition-opacity font-medium shadow-xs cursor-pointer"
                >
                  预览同步记录
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {pending && (
        <section ref={previewRef} tabIndex={-1} aria-label="合入预览" data-inquiry-copy=""
          className="border-l-2 border-[var(--seal)] bg-[var(--bg-secondary)] p-4 mb-4 font-classical text-sm leading-7">
          <h2 className="text-lg mb-2">合入预览 · {pending.sync ? "跨端同步" : "恢复备份"}</h2>
          <p>{importCounts(pending.summary)}</p>
          {pending.summary.invalid > 0 && <p className="text-[var(--seal)]">无效记录或旧稿将跳过，请保留原备份。</p>}
          {pending.summary.added + pending.summary.merged ? (
            <p>涉及批注 {pending.summary.annotations} 处、对读札记 {pending.summary.comparisons} 则、收藏 {pending.summary.bookmarks} 条、圈点 {pending.summary.highlights} 处、
              浏览 {pending.summary.visits} 条、阅读进度 {pending.summary.progress} 条。</p>
          ) : <p>没有可合入的新记录，书斋未改动。</p>}
          {pending.summary.conflicts > 0 &&
            <p className="text-[var(--seal)]">{pending.summary.conflicts} 处同段或同组异稿。较新稿作正文，同刻以本机稿为先。其余文字保留在旧稿中。</p>}
          <div className="flex gap-6 mt-2">
            {pending.summary.added + pending.summary.merged > 0 &&
              <button type="button" className="text-[var(--seal)] min-h-11" onClick={confirmImport}>确认合入</button>}
            <button type="button" className="min-h-11" onClick={() => setPending(null)}>{pending.summary.added + pending.summary.merged ? "取消" : "关闭"}</button>
          </div>
        </section>
      )}

      <p
        role="status"
        aria-live="polite"
        className="min-h-6 mb-4 text-xs font-serif text-[var(--text-accent)] text-center transition-opacity"
      >
        {notice ?? ""}
      </p>

      {/* 内容主体 */}
      {tab === "comparisons" ? (
        <section aria-label="我的对读札记" className="space-y-5 font-classical" data-inquiry-copy="">
          <Link className="inline-flex items-center min-h-11 text-[var(--text-accent)]" href="/desk/" prefetch={false}>
            {comparisons.length ? "回到对读台" : "并读两三段原文，写下第一则札记"} →
          </Link>
          {comparisons.map((note) => (
            <article key={deskKey(note.passages)} className="border-b border-[var(--border-color)] pb-4">
              <Link href={deskHref(note.passages)} prefetch={false} className="block py-2 text-[var(--text-accent)] leading-loose">
                {note.passages.map((id) =>
                  `《${chapterTitleOf(chapterOf(id))}》${passageLabel(chapterOf(id), id)}`).join(" · ")} ↗
              </Link>
              <p data-no-script-convert="" className="whitespace-pre-wrap break-words leading-loose">{note.text}</p>
              <NoteHistory note={note} />
              <div className="flex justify-between items-center text-sm text-[var(--text-secondary)]">
                <time>{new Date(note.createdAt).toLocaleString("zh-CN")}</time>
                <button type="button" className="min-h-11" onClick={async () => {
                  if (!window.confirm("删除这一组对读札记和全部旧稿？各段的批注不受影响。")) return;
                  try { await withDeskWrite(() => deleteDeskNote(note.passages)); refresh(); flash("已删除这则对读札记"); }
                  catch { flash("未能删除对读札记。"); }
                }}>删除札记</button>
              </div>
            </article>
          ))}
        </section>
      ) : tab === "highlights" ? (
        <section aria-label="朱笔圈点" className="space-y-4 font-classical">
          <p className="text-sm text-[var(--text-secondary)]">
            {inkList.length ? "重选原句可撤销圈点，不改写眉批与问读手记。" : "选中原文或译文，点「朱笔圈点」，便可在这里重读。"}
          </p>
          {inkList.map(({ key, mark }, index) => {
            const [ch, id] = key.split("::") as [string, string];
            const { href, label } = inkSource(ch, id, mark.translation);
            return (
              <article key={`${key}:${index}`} className="flex gap-3 items-start border-b border-[var(--border-color)] pb-4">
                <Link prefetch={false} href={href}
                  className="flex-1 py-2 hover:text-[var(--seal)]">
                  <span className="text-sm text-[var(--text-accent)]">《{chapterTitleOf(ch)}》{passageLabel(ch, id)} · {label} ↗</span>
                  <p data-no-script-convert="" className="mt-2 text-lg leading-loose break-words">{mark.text}</p>
                </Link>
                <button type="button" className="py-3 text-sm text-[var(--text-secondary)]" onClick={() => {
                  try { changeHighlight(key, mark, true); refresh(); } catch { flash("未能撤销圈点。"); }
                }}>撤销圈点</button>
              </article>
            );
          })}
        </section>
      ) : tab === "bookmarks" ? (
        bookmarks.length === 0 ? (
          <div className="text-center py-20">
            <div className="mb-4 opacity-40">
              <span className="seal-char-lg" aria-hidden="true">藏</span>
            </div>
            <p className="text-sm font-serif text-[var(--text-secondary)] mb-2">
              暂无收藏
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              点全本的段号或精读的星标，即可将原文存入书斋
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookmarks.map((b) => (
              <div
                key={`${b.chapterId}-${b.passageId}`}
                className="p-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--text-accent)]/50 shadow-xs transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <Link
                    href={passageHref(b.chapterId, b.passageId)}
                    prefetch={false}
                    className="text-xs font-semibold font-serif text-[var(--text-accent)] tracking-[0.06em] hover:underline flex items-center gap-1"
                  >
                    <span>《{b.chapterTitle}》</span>
                    <span className="text-[10px] text-[var(--text-muted)] font-normal">
                      {passageLabel(b.chapterId, b.passageId)} ↗
                    </span>
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--text-muted)] font-serif">
                      {new Date(b.createdAt).toLocaleDateString("zh-CN")}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(b)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--color-accent-vermilion,#b83b2e)] transition-colors cursor-pointer"
                      aria-label={`取消收藏「${b.chapterTitle}」的段落`}
                    >
                      取消收藏
                    </button>
                  </div>
                </div>
                <Link
                  href={passageHref(b.chapterId, b.passageId)}
                  prefetch={false}
                  className="block mt-2"
                >
                  <p data-no-script-convert="" className="text-sm text-[var(--text-primary)] leading-[1.9] tracking-wide font-serif hover:text-[var(--text-accent)] transition-colors">
                    {b.preview}…
                  </p>
                </Link>
              </div>
            ))}
          </div>
        )
      ) : annotationList.length === 0 ? (
        <div className="text-center py-20">
          <div className="mb-4 opacity-40">
            <span className="seal-char-lg" aria-hidden="true">註</span>
          </div>
          <p className="text-sm font-serif text-[var(--text-secondary)] mb-2">
            暂无批注
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            点全本的段号或精读工具栏的笔形按钮，即可写下眉批
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {annotationList.map((a) => {
            return (
              <div
                key={`${a.chapterId}-${a.passageId}`}
                className="p-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--text-accent)]/50 shadow-xs transition-all"
              >
                <div className="flex items-center justify-between mb-2">
                  <Link
                    href={passageHref(a.chapterId, a.passageId)}
                    prefetch={false}
                    className="text-xs font-semibold font-serif text-[var(--text-accent)] tracking-[0.06em] hover:text-[var(--color-accent-deep)] transition-colors"
                  >
                    《{chapterTitleOf(a.chapterId)}》
                    {" · "}{passageLabel(a.chapterId, a.passageId)} ↗
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--text-muted)] font-serif">
                      {new Date(a.createdAt).toLocaleDateString("zh-CN")}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteAnnotation(a.chapterId, a.passageId)
                      }
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--color-accent-vermilion,#b83b2e)] transition-colors cursor-pointer"
                      aria-label={`删除「${chapterTitleOf(a.chapterId)}」的批注`}
                    >
                      {a.previous?.length ? "删除含旧稿" : "删除"}
                    </button>
                  </div>
                </div>
                <p data-no-script-convert="" className="text-sm text-[var(--text-primary)] leading-[1.9] tracking-wide font-serif mt-2 whitespace-pre-wrap break-words">
                  {a.text}
                </p>
                <NoteHistory note={a} />
                {inquiries.filter((q) => q.passageId === a.passageId).map((q) => (
                  <Link key={q.id} href={`${q.path}#pause`} data-inquiry-copy="" prefetch={false} className="inline-block mt-3 text-sm text-[var(--text-accent)]">
                    重读「{q.name}」 · 再答一回 →
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
