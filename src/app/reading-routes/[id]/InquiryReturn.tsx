"use client";

import { useEffect } from "react";

interface ReturnPoint {
  id: string;
  href: string;
  top: number;
  open: boolean;
}

/** 只给离开的这一条浏览器历史记位置。重新从图录入卷时仍先问后答。 */
export default function InquiryReturn({ id }: { id: string }) {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".question-scroll");
    const reply = page?.querySelector<HTMLDetailsElement>(".question-reply");
    if (!page || !reply) return;

    const entry = history.state;
    const point: ReturnPoint | undefined = entry?.inquiryReturn;
    let frame = 0;
    if (point?.id === id) {
      const link = Array.from(page.querySelectorAll<HTMLAnchorElement>("a")).find((a) => a.href === point.href);
      reply.open = point.open;
      // 先恢复折叠区的高度，再按离开时的引文校准，不能用卷首的旧 #锚点或绝对 scrollY。
      if (link) frame = requestAnimationFrame(() => {
        if (!link.isConnected) return;
        const { top, height } = link.getBoundingClientRect();
        const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        const y = point.top >= inset && point.top + height <= innerHeight ? point.top : (innerHeight - height) / 2;
        window.scrollBy({ top: top - y, behavior: "instant" });
        link.focus({ preventScroll: true });
      });
    }

    function remember(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="/"]') : null;
      if (!link || link.target || !reply) return;
      const inquiryReturn: ReturnPoint = { id, href: link.href, top: link.getBoundingClientRect().top, open: reply.open };
      // 原生 #幕次 跳转会生成 state 为 null 的历史项，需沿用入卷时的路由状态。
      history.replaceState({ ...(history.state ?? entry), inquiryReturn }, "");
    }
    page.addEventListener("click", remember, true);
    return () => {
      cancelAnimationFrame(frame);
      page.removeEventListener("click", remember, true);
    };
  }, [id]);
  return null;
}
