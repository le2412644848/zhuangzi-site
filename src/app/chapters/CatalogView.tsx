"use client";

import { useLayoutEffect, useRef } from "react";

function setView(gallery: boolean) {
  const url = new URL(window.location.href);
  if (gallery) url.searchParams.set("view", "gallery");
  else url.searchParams.delete("view");
  // 切换器位于篇首，返回时不要跳到之前浏览过的分卷。
  url.hash = "";
  window.history.replaceState(null, "", url);
}

export default function CatalogView() {
  const gallery = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (gallery.current && new URLSearchParams(window.location.search).get("view") === "gallery") {
      gallery.current.checked = true;
      // 静态 HTML 默认是列表，切成图录后原生锚点所用的各卷高度已改变。
      const target = document.querySelector(".catalog-volume:target");
      if (!target) return;
      const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: "instant" }));
      return () => cancelAnimationFrame(frame);
    }
    return;
  }, []);

  return (
    <fieldset className="catalog-view no-print">
      <legend className="sr-only">目录视图</legend>
      <label>
        <input className="sr-only" type="radio" name="view" value="list" defaultChecked onInput={() => setView(false)} />
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.5">
          <path d="M1 3h2m2 0h12M1 9h2m2 0h12M1 15h2m2 0h12" />
        </svg>
        列表
      </label>
      <label>
        <input className="sr-only" type="radio" name="view" value="gallery" ref={gallery} onInput={() => setView(true)} />
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.35">
          <path d="M1.5 1.5H7V7H1.5ZM11 1.5h5.5V7H11ZM1.5 11H7v5.5H1.5ZM11 11h5.5v5.5H11Z" />
        </svg>
        图录
      </label>
    </fieldset>
  );
}
