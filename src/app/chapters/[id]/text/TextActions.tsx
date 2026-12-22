"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";

import { AnnotationSlot } from "@/components/ChapterLazyIslands";
import ChapterTOC from "@/components/ChapterTOC";
import DeskPick from "@/components/DeskPick";
import PinyinSlot from "@/components/PinyinSlot";
import RecordReading from "@/components/RecordReading";
import StaticBlock from "@/components/StaticBlock";
import { getAnnotations, getBookmarks, isBookmarked, toggleBookmark } from "@/lib/annotations";
import { toggleImmersive, useImmersive } from "@/lib/immersive";
import { originalText } from "@/lib/passage-dom";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { usePassageSpeech } from "@/lib/use-passage-speech";

function Immersion() {
  const immersive = useImmersive();
  return (
    <button type="button" className="text-immersion no-print" aria-pressed={immersive} onClick={toggleImmersive}>
      {immersive ? "退出沉浸" : "沉浸阅读"}
    </button>
  );
}

// 目录和段落工具共用一份索引。字形相同时只传一份短题，不从简体猜底本。
export type TextSection = [id: string, variants: number, study: boolean, label: string, source: string | null];

interface TextBodyProps {
  children: ReactNode;
  chapterId: string;
  title: string;
  src: string;
  rev: string | undefined;
  sections: TextSection[];
}

/** RSC 只传一次篇级信息和段号索引，正文仍由 StaticBlock 在 HTML 中直出。 */
export function TextBody({ children, chapterId, title, src, rev, sections }: TextBodyProps) {
  useEffect(() => {
    const refresh = () => {
      const notes = getAnnotations();
      const bookmarks = new Set(getBookmarks().map((b) => b.passageId));
      for (const el of document.querySelectorAll<HTMLElement>(".text-section")) {
        const id = el.id.slice(8);
        const note = notes[`${chapterId}::${id}`];
        const mark = [bookmarks.has(id) && "已收藏", note && "有批注"].filter(Boolean).join("，");
        el.toggleAttribute("data-inscribed", !!mark);
        el.querySelector(".folio-number")?.setAttribute("aria-description", mark);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("zhuangzi:inscribed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("zhuangzi:inscribed", refresh);
    };
  }, [chapterId]);
  const toc = sections.map(([id, , , label, source], i) => ({
    id, label: `${i + 1}. ${label}…`, sourceLabel: `${i + 1}. ${source ?? label}…`,
  }));
  return (
    <>
      <div className="reader-nav no-print">
        <Link href="/chapters/" prefetch={false}>← 篇章目录</Link>
        <RecordReading chapterId={chapterId} chapterTitle={title} full />
        <Immersion />
        <ChapterTOC items={toc} />
      </div>
      {children}
      <article aria-label={`${title}全本原文`} className="vertical-content">
        {sections.map(([id, variants, study], i) => (
          <section className="text-section" key={id} data-passage-root="" id={`passage-${id}`}>
            <TextActions chapterId={chapterId} title={title} passageId={id} number={i + 1}
              variants={variants} study={study}>
              <StaticBlock src={src} rev={rev} id={id} />
            </TextActions>
          </section>
        ))}
      </article>
    </>
  );
}

interface TextActionsProps {
  children: ReactNode;
  chapterId: string;
  title: string;
  passageId: string;
  number: number;
  variants: number;
  study: boolean;
}

function TextActions({ children, chapterId, title, passageId, number, variants, study }: TextActionsProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState("");
  const [pinyin, setPinyin] = useState(false);
  const [error, setError] = useState(false);
  const { speaking, handleSpeak } = usePassageSpeech();
  const href = passageHref(chapterId, passageId);
  const root = () => document.getElementById(`passage-${passageId}`);
  const original = () => originalText(root());

  function bookmark() {
    try {
      setSaved(toggleBookmark(chapterId, passageId, title, original()));
      setError(false);
    } catch {
      setOpen(true);
      setError(true);
    }
  }

  const copy = async () => {
    try {
      const label = passageLabel(chapterId, passageId);
      await navigator.clipboard.writeText(`${original()}\n\n《庄子·${title}》${label} · 中文维基文库本\n${location.origin}${href}`);
      setStatus("已复制");
    } catch {
      setStatus("请选字复制");
    }
  };
  return (
    <>
      {pinyin && <PinyinSlot />}
      {children}
      <button type="button" className="folio-number" aria-expanded={open}
        aria-label={`第${number}段，${variants ? `${variants}处异文，` : ""}${study ? "可对读旧录，" : ""}段落工具`}
        title={study ? "对读、异文与段落工具" : "异文与段落工具"}
        onClick={() => {
          setSaved(isBookmarked(chapterId, passageId));
          setOpen(!open);
          setStatus("");
          if (open) root()?.classList.remove("annotation-on");
        }}>
        {String(number).padStart(2, "0")}
        {variants > 0 && <span aria-hidden="true">异</span>}
        {study && <span aria-hidden="true" className="folio-study">读</span>}
      </button>
      <div className="folio-actions no-print" hidden={!open} data-inquiry-copy="">
        {/* 收拢时保留收藏按钮，b 快捷键与精读使用同一条操作路径。 */}
        <button type="button" aria-pressed={saved} aria-label={saved ? "取消收藏" : "收藏"} onClick={bookmark}>
          {saved ? "取消收藏" : "收藏"}
        </button>
        {open && <>
          <button type="button" onClick={() => root()?.classList.toggle("annotation-on")}>批注</button>
          <button type="button" aria-pressed={pinyin} onClick={() => {
            root()?.classList.toggle("pinyin-on", !pinyin);
            setPinyin(!pinyin);
          }}>{pinyin ? "隐藏拼音" : "显示拼音"}</button>
          <button type="button" aria-pressed={speaking} onClick={handleSpeak}>{speaking ? "停止朗读" : "朗读原文"}</button>
          <button type="button" onClick={copy} aria-live="polite">{status || "复制引文"}</button>
          <a href={`#passage-${passageId}`}>段落链接</a>
          <DeskPick passageId={passageId} reader />
          {error && <span role="alert">未能保存收藏，请检查浏览器的存储权限。</span>}
        </>}
      </div>
      <AnnotationSlot chapterId={chapterId} passageId={passageId} />
    </>
  );
}
