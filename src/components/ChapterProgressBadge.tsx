"use client";

import { useEffect } from "react";

import { getReadingShelf, progressLabel } from "@/lib/reading-progress";

/**
 * 篇章列表页的「已读进度」徽章 —— 全页一个客户端岛（此前每张卡片一个，共 33 个）。
 *
 * 目录是静态块，用续读点替换对应读本的段数。跳到末段不代表读毕。
 */
export function ChapterProgressBadges() {
  useEffect(() => {
    const labels = new Map<HTMLElement, string>();
    const update = () => {
      const shelf = getReadingShelf();
      for (const row of document.querySelectorAll<HTMLElement>("[data-chapter-progress]")) {
        const entry = shelf[row.dataset.chapterProgress!];
        for (const slot of row.querySelectorAll<HTMLElement>("[data-reader]")) {
          if (!labels.has(slot)) labels.set(slot, slot.textContent ?? "");
          const state = entry?.[slot.dataset.reader === "full" ? "full" : "study"];
          slot.textContent = state ? progressLabel(state) : labels.get(slot)!;
          slot.toggleAttribute("data-active", !!state);
        }
      }
    };
    update();
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("pageshow", update);
      for (const [slot, label] of labels) {
        slot.textContent = label;
        slot.removeAttribute("data-active");
      }
    };
  }, []);
  return null;
}
