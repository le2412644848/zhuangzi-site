import type { MouseEvent } from "react";

export interface JournalReturn {
  page: number;
  year: number;
  section: string;
  href: string;
  occurrence: number;
  top: number;
  expanded: boolean;
}

function matches(root: Element, href: string) {
  return Array.from(root.querySelectorAll<HTMLAnchorElement>("a[href]")).filter((a) => a.href === href);
}

// 只给离开的历史项记位置，不把私人手记或年份放进地址栏。
export function rememberJournal(e: MouseEvent<HTMLElement>) {
  if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
  const link = e.target instanceof Element ? e.target.closest("a") : null;
  const section = link?.closest("#almanac, #seals, #scroll");
  if (!link || !section || link.pathname === location.pathname || link.target) return;
  const journalReturn: JournalReturn = {
    page: Number(e.currentTarget.querySelector<HTMLSelectElement>(".folio-page")?.value),
    year: Number(e.currentTarget.querySelector<HTMLSelectElement>("#almanac select")?.value),
    section: section.id,
    href: link.href,
    occurrence: matches(section, link.href).indexOf(link),
    top: link.getBoundingClientRect().top,
    expanded: !!link.closest("article")?.querySelector("details[open]"),
  };
  history.replaceState({ ...history.state, journalReturn }, "");
}

export function restoreJournal(point?: JournalReturn) {
  const section = point && document.getElementById(point.section);
  const link = point && section && matches(section, point.href)[point.occurrence];
  if (!point || !link) {
    if (location.hash === "#almanac" || location.hash === "#seals") {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    }
    return undefined;
  }
  for (let parent = link.closest("details"); parent; parent = parent.parentElement?.closest("details") ?? null) {
    parent.open = true;
  }
  const drafts = link.closest("article")?.querySelector("details");
  if (drafts && point.expanded) drafts.open = true;
  const frame = requestAnimationFrame(() => {
    if (!link.isConnected) return;
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    const { top, height } = link.getBoundingClientRect();
    const y = point.top >= inset && point.top + height <= innerHeight ? point.top : (innerHeight - height) / 2;
    window.scrollBy({ top: top - y, behavior: "instant" });
    link.focus({ preventScroll: true });
  });
  return () => cancelAnimationFrame(frame);
}
