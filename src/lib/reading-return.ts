"use client";

import { type MouseEvent, useCallback, useEffect, useState } from "react";

export interface ReadingLink {
  id: string;
  href: string;
  top: number;
  open: number[];
  anchor?: string;
}

/** 在路由接手之前，记下离开的引文和展开的折页，不记录任何输入框内容。 */
export function readingLink(event: MouseEvent<HTMLElement>, anchor?: HTMLElement): ReadingLink | undefined {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="/"]') : null;
  if (!link || link.target || link.origin !== location.origin) return;
  const open = Array.from(event.currentTarget.querySelectorAll("details")).flatMap((el, i) => el.open ? [i] : []);
  return { id: link.id, href: link.href, top: (anchor ?? link).getBoundingClientRect().top, open,
    ...(anchor ? { anchor: anchor.id } : {}) };
}

export function restoreReadingLink(root: HTMLElement | null, point?: ReadingLink, barHeight = 0) {
  if (!root || !point) return;
  const frame = requestAnimationFrame(() => {
    const anchor = point.anchor ? document.getElementById(point.anchor) : null;
    const link = Array.from(root.querySelectorAll<HTMLAnchorElement>("a[href]"))
      .find((a) => a.id === point.id && a.href === point.href) ?? anchor;
    if (!link?.isConnected) return;
    const folds = root.querySelectorAll("details");
    for (const i of point.open) if (folds[i]) folds[i].open = true;
    const { top, height } = (anchor ?? link).getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + barHeight;
    // 用于定位的长引文可以只露出一部分；真正接收焦点的链接才需要完整可见。
    const visible = anchor && anchor !== link
      ? point.top < innerHeight && point.top + height > inset
      : point.top >= inset && point.top + height <= innerHeight;
    const y = visible ? point.top : Math.max(inset, (innerHeight - height + inset) / 2);
    window.scrollBy({ top: top - y, behavior: "instant" });
    link.focus({ preventScroll: true });
  });
  return () => cancelAnimationFrame(frame);
}

interface IndexPoint<T> {
  path: string;
  view: T;
  link: ReadingLink;
  scrollTop: number;
  scrollLeft: number;
}

/** 只还原当前历史项的筛选与位置；词频明细异步就位后才会挂上 ref。 */
export function useIndexView<T>(initial: T) {
  const [view, setView] = useState(initial);
  const [point, setPoint] = useState<IndexPoint<T>>();
  useEffect(() => {
    const saved: IndexPoint<T> | undefined = history.state?.indexPoint;
    if (saved?.path !== location.pathname + location.search) return;
    const frame = requestAnimationFrame(() => {
      setView(saved.view);
      setPoint(saved);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const ref = useCallback((root: HTMLElement | null) => {
    if (!root || !point) return;
    root.scrollTop = point.scrollTop;
    root.scrollLeft = point.scrollLeft;
    return restoreReadingLink(root, point.link);
  }, [point]);
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    const link = readingLink(e);
    if (!link) return;
    const { scrollTop, scrollLeft } = e.currentTarget;
    const indexPoint: IndexPoint<T> = { path: location.pathname + location.search, view, link, scrollTop, scrollLeft };
    history.replaceState({ ...history.state, indexPoint }, "");
  };
  return { view, setView, region: { ref, onClickCapture } };
}
