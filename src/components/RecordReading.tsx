"use client";

import { useEffect, useReducer, useState } from "react";

import { lookingUp, replacePassageAnchor, setCurrentPassage, subscribeCurrentPassage } from "@/lib/passage-dom";
import { getProgress, recordReading, saveProgress } from "@/lib/reading-progress";

interface Props {
  chapterId: string;
  chapterTitle: string;
  full?: boolean;
}

export default function RecordReading({ chapterId, chapterTitle, full = false }: Props) {
  const [adopt, setAdopt] = useState<(() => void) | null>(null);
  const [error, setError] = useState(false);
  const [jump, revisit] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const reader = document.querySelector(".vertical-content");
    const edition = document.querySelector<HTMLAnchorElement>('.edition-notes a[href*="?find="]');
    const point = history.state?.editionReturn;
    const url = new URL(location.href);
    const returning = edition && point?.url === url.href;
    const saved = jump || returning ? null : getProgress(chapterId, full);
    const hash = url.hash.slice(1);
    const target = document.getElementById(hash || `passage-${saved?.passageId ?? ""}`);
    let lookup = !!target && lookingUp(url);
    let find = url.searchParams.get("find");
    let ready = !target && !jump && !returning;
    let active = "";
    let moved = false;
    let live = true;
    let timer: number | undefined;
    const save = () => {
      if (!moved || !active || lookup) return;
      moved = false;
      // 看篇首题画、版本说明时，屏底露出的首段或上次查阅的段落都不是续读点。
      if (reader && reader.getBoundingClientRect().top > window.innerHeight * .35) return;
      if (returning && history.state?.editionReturn) history.replaceState({ ...history.state, editionReturn: null }, "");
      saveProgress(chapterId, chapterTitle, active);
    };
    const handleScroll = () => {
      // 换读本时新页可能已滚动到引句，旧页的 effect 却还没清理。
      if (!ready || lookup || !reader?.isConnected || location.pathname !== url.pathname) return;
      moved = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 350);
    };
    const unsubscribe = subscribeCurrentPassage((el) => {
      if (!reader?.contains(el)) return;
      active = el.id.slice(8);
      if (location.hash === `#${el.id}`) handleScroll();
    });
    const clearMark = () => CSS.highlights?.delete("source-match");
    const continueHere = () => {
      if (!active || !saveProgress(chapterId, chapterTitle, active)) {
        setError(true);
        return;
      }
      lookup = false;
      find = null;
      replacePassageAnchor(`passage-${active}`, true);
      setAdopt(null);
      setError(false);
    };
    const onHashChange = () => {
      clearMark();
      const passage = document.getElementById(location.hash.slice(1));
      if (passage?.id.startsWith("passage-")) setCurrentPassage(passage);
    };
    const rememberEdition = (event: MouseEvent) => {
      if (!edition || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      moved = false;
      if (edition.href === location.href) return;
      const editionReturn = { url: location.href, top: edition.getBoundingClientRect().top };
      history.replaceState({ ...history.state, editionReturn }, "");
    };
    const onLookup = (event: Event) => {
      if (location.pathname !== url.pathname) return;
      if (event.type === "popstate" && location.search === url.search && !find && !history.state?.editionReturn) return;
      ready = false;
      revisit();
    };
    const paint = (reveal = false) => {
      const quote = find;
      if (hash && target && quote && quote.length <= 512) {
        const y = window.scrollY;
        const x = reader?.scrollLeft;
        void import("./reader-tools").then(({ markSource }) => {
          if (!live || !target.isConnected || !find || location.hash !== `#${hash}`) return;
          // 切换字形或等模块加载期间已经翻动正文时，只重画底色，不把读者拉回原句。
          markSource(target, quote, reveal && window.scrollY === y && reader?.scrollLeft === x);
        }).catch(() => { /* 离线未缓存高亮模块时仍可按段定位。 */ });
      }
    };
    const changes = new MutationObserver(() => paint());
    if (find && target) changes.observe(target, { childList: true, characterData: true, subtree: true });
    // 显式出处优先于续读点；离屏精读节排版后再校准一次。
    let raf2 = 0;
    const raf = requestAnimationFrame(() => {
      if (!jump) recordReading(chapterId, chapterTitle, full);
      setAdopt(lookup ? () => continueHere : null);
      setError(false);
      // 版本说明可能从精读跨读本打开，也可能在本页旧段号上方。先展开，再按原链接复位。
      if (returning) {
        edition.closest("details")!.open = true;
        const { top, height } = edition.getBoundingClientRect();
        const y = point.top + height <= innerHeight ? point.top : (innerHeight - height) / 2;
        window.scrollBy({ top: top - y, behavior: "instant" });
        edition.focus({ preventScroll: true });
        paint();
        raf2 = requestAnimationFrame(() => { ready = true; });
        return;
      }
      if (!target) {
        ready = true;
        return;
      }
      const translation = url.searchParams.get("ink") === "translation"
        ? target.querySelector<HTMLDetailsElement>(".translation-block") : null;
      if (translation) translation.open = true;
      const align = () => (translation ?? target).scrollIntoView({ behavior: "instant", block: "start", inline: "start" });
      align();
      raf2 = requestAnimationFrame(() => {
        align();
        if (target.id.startsWith("passage-")) setCurrentPassage(target);
        paint(true);
        // 自动恢复或校准不是翻页，不能仅因重开书页就改写续读日期。
        raf2 = requestAnimationFrame(() => {
          ready = true;
          if (!jump && url.searchParams.get("read") === "1") handleScroll();
        });
      });
    });
    edition?.addEventListener("click", rememberEdition);
    reader?.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", save);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onLookup);
    window.addEventListener("zhuangzi:lookup", onLookup);
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(raf2);
      changes.disconnect();
      unsubscribe();
      clearMark();
      edition?.removeEventListener("click", rememberEdition);
      reader?.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onLookup);
      window.removeEventListener("zhuangzi:lookup", onLookup);
      window.clearTimeout(timer);
      save();
    };
  }, [chapterId, chapterTitle, full, jump]);

  if (!adopt) return null;
  return (
    <button className="reading-lookup" type="button" onClick={adopt}
      title="查阅不移动书签。点击后从当前段落继续通读" aria-label="从此处继续通读" data-inquiry-copy="">
      <span>查阅中<em> · 不移书签</em></span>
      {error ? <strong role="alert">未保存，重试</strong> : <strong>从此处通读</strong>}
    </button>
  );
}
