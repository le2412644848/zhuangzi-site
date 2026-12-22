"use client";

import { useEffect, useState } from "react";

import { useLazyComponent } from "@/lib/use-lazy-component";

import type { ScholarMarginNotesProps } from "./ScholarMarginNotes";

const loadScholarMarginNotes = () => import("./ScholarMarginNotes");

/** 仅精读使用朱批合参。窄屏点击才取抽屉，宽屏稍后加载常驻侧栏。 */
export default function ScholarMarginNotesLazy(props: ScholarMarginNotesProps) {
  const [Panel, loadPanel] = useLazyComponent(loadScholarMarginNotes);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [initialTerm, setInitialTerm] = useState<string | null>(null);

  useEffect(() => {
    if (Panel) return;
    const mql = window.matchMedia("(min-width: 1536px)");
    let idle = 0;
    const check = () => {
      if (mql.matches && !idle) idle = window.setTimeout(loadPanel, 1200);
    };
    check();
    mql.addEventListener("change", check);
    // 面板就绪前，记住读者最后聚焦的注词。
    const onTerm = (e: Event) => {
      const term = (e as CustomEvent<{ term?: string }>).detail?.term;
      if (term) setInitialTerm(term);
    };
    window.addEventListener("zhuangzi:focus-term", onTerm);
    return () => {
      mql.removeEventListener("change", check);
      window.removeEventListener("zhuangzi:focus-term", onTerm);
      window.clearTimeout(idle);
    };
  }, [Panel, loadPanel]);

  if (Panel) return <Panel {...props} initialDrawerOpen={drawerOpen} initialTerm={initialTerm} />;
  return (
    <button type="button" className="scholar-button 2xl:hidden" aria-label="打开朱批合参伴读抽屉"
      onClick={() => {
        setDrawerOpen(true);
        loadPanel();
      }}>
      朱批合参
    </button>
  );
}
