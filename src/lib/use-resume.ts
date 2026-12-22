"use client";

import { useSyncExternalStore } from "react";

import { chapterOf } from "./desk";
import { isTextPassage, passageLabel } from "./passage-number";
import { getAllProgress, readingPath } from "./reading-progress";

function subscribe(notify: () => void) {
  window.addEventListener("reading-recorded", notify);
  window.addEventListener("storage", notify);
  window.addEventListener("pageshow", notify);
  return () => {
    window.removeEventListener("reading-recorded", notify);
    window.removeEventListener("storage", notify);
    window.removeEventListener("pageshow", notify);
  };
}

// 与首页共用实际的通读书签。跳转时交给读页恢复，不把最近的查阅或落印当成续读点。
export function useResume() {
  const id = useSyncExternalStore(subscribe, () => getAllProgress().find((p) => p.passageId)?.passageId, () => undefined);
  if (!id) return null;
  const chapter = chapterOf(id);
  return { chapter, label: passageLabel(chapter, id), href: readingPath(chapter, isTextPassage(id)) };
}
