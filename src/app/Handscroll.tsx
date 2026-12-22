"use client";

import Image from "next/image";
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  currentLandscape, type Landscape, LANDSCAPE_KEY, type LandscapeChoice,
  landscapeChoice, landscapeIds, landscapes,
} from "@/lib/landscapes";

function Painting({ id }: { id: Landscape }) {
  const art = landscapes[id];
  const src = id === "xishan" ? "/ink/xishan.webp" : `/ink/seasons/${id}-scroll.avif`;
  const frame = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLInputElement>(null);
  const grip = useRef(0);
  const scrubStart = useRef(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const view = frame.current;
    const slider = map.current;
    if (!view || !slider) return;
    // 手卷从右往左展读。RTL 容器从 0 向负值滚动，缩略图也从右端起算。
    let distance = 0;
    const update = () => {
      if (distance !== view.scrollWidth - view.clientWidth) return;
      slider.valueAsNumber = distance ? -view.scrollLeft / distance * 100 : 0;
    };
    const observer = new ResizeObserver(() => {
      distance = view.scrollWidth - view.clientWidth;
      slider.disabled = distance === 0;
      slider.style.setProperty("--window", `${100 * view.clientWidth / view.scrollWidth}%`);
      view.scrollLeft = -distance * slider.valueAsNumber / 100;
    });
    observer.observe(view);
    observer.observe(view.querySelector("img")!);
    view.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      view.removeEventListener("scroll", update);
    };
  }, [failed]);

  if (failed) {
    return (
      <div className="scroll-fallback" role="alert">
        画卷未能加载
        <button type="button" onClick={() => setFailed(false)}>重新加载</button>
      </div>
    );
  }

  return (
    <>
      <div
        dir="rtl"
        className="scroll-frame"
        ref={frame}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          grip.current = e.clientX + e.currentTarget.scrollLeft;
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.scrollLeft = grip.current - e.clientX;
          }
        }}
      >
        <Image
          src={src} width={art.width} height={art.height} unoptimized loading="eager" draggable={false}
          alt={`${art.title}，${art.alt}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      </div>
      <div className="scroll-guide">
        <input
          type="range" dir="rtl" ref={map} aria-label="画卷位置，从右至左，百分比"
          min="0" max="100" step="any" defaultValue="0"
          style={{ backgroundImage: `url("${id === "xishan" ? "/ink/xishan-index.webp" : src}")` }}
          onPointerDown={(e) => { scrubStart.current = e.clientX; }}
          onClick={(e) => {
            // 短卷的滑块会覆盖半幅以上。点在滑块内也要居中到该处，拖动仍交给原生控件。
            const view = frame.current;
            if (!view || !e.detail || Math.abs(e.clientX - scrubStart.current) > 4) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            view.scrollLeft = view.clientWidth / 2 - view.scrollWidth * (bounds.right - e.clientX) / bounds.width;
          }}
          onChange={(e) => {
            const view = frame.current;
            if (view) view.scrollLeft = -(view.scrollWidth - view.clientWidth) * e.target.valueAsNumber / 100;
          }}
        />
        <p role="status">
          {loaded ? <><span className="pan-hint">由右向左赏读 · 拖动画卷<span>或按左右方向键</span></span><span className="fit-hint">画心已完整展开</span></> : "正在展开画卷…"}
        </p>
      </div>
    </>
  );
}

export default function Handscroll() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Landscape | null>(null);
  const [preference, setPreference] = useState<LandscapeChoice>();
  const choice = preference ?? "auto";
  const [scene, setScene] = useState<Landscape>("xishan");
  const art = landscapes[scene];
  const exhibit = landscapes[open ?? scene];

  useLayoutEffect(() => {
    const read = (e?: Event) => {
      if (e instanceof StorageEvent && e.key !== null && e.key !== LANDSCAPE_KEY) return;
      try { setPreference(landscapeChoice(localStorage.getItem(LANDSCAPE_KEY))); }
      catch { setPreference("auto"); }
    };
    read();
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, []);

  useLayoutEffect(() => {
    // 水合前的脚本可能已选中固定画作，未读到偏好时不要先请求当季图。
    if (!preference) return;
    let timer: number;
    const refresh = () => {
      const now = new Date();
      const id = currentLandscape(preference, now);
      document.documentElement.dataset.landscape = id;
      setScene(id);
      window.clearTimeout(timer);
      if (preference === "auto") {
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime());
      }
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [preference]);

  function choose(value: LandscapeChoice) {
    setPreference(value);
    try {
      if (value === "auto") localStorage.removeItem(LANDSCAPE_KEY);
      else localStorage.setItem(LANDSCAPE_KEY, value);
    } catch { /* 本次页面内生效 */ }
  }

  function navigate(e: KeyboardEvent<HTMLDialogElement>) {
    e.stopPropagation();
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const view = e.currentTarget.querySelector(".scroll-frame");
    if (!view) return;
    view.scrollBy({
      left: view.clientWidth * (e.key === "ArrowLeft" ? -.72 : .72),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <>
      <div className="landscape-ribbon">
        <fieldset className="season-choices">
          <legend className="sr-only">首页山水</legend>
          {(["auto", ...landscapeIds] as const).map((id) => {
            const title = id === "auto" ? "随时令更换首页山水" : `${landscapes[id].label} · ${landscapes[id].title}`;
            return (
              <label key={id} title={title} data-season={scene === id || undefined}>
                <input className="sr-only" type="radio" name="landscape" value={id} checked={choice === id}
                  aria-label={title} onChange={() => choose(id)} />
                <span>{id === "auto" ? "随时令" : landscapes[id].label}</span>
              </label>
            );
          })}
        </fieldset>
        <label className="season-picker">
          <b key={scene}>{art.label}</b>
          <span key={`mode-${choice}`}>{choice === "auto" ? "随时令" : "换景"}</span>
          <svg aria-hidden="true" width="12" height="7" viewBox="0 0 12 7"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" /></svg>
          <select value={choice} onChange={(e) => choose(landscapeChoice(e.target.value))} aria-label="首页山水">
            <option value="auto">随时令</option>
            {landscapeIds.map((id) => <option key={id} value={id}>{landscapes[id].label} · {landscapes[id].title}</option>)}
          </select>
        </label>
        <button
          className="scroll-invitation" type="button" aria-haspopup="dialog"
          aria-label={`展卷欣赏${art.author}《${art.title}》画心`}
          onClick={() => {
            setOpen(scene);
            dialog.current?.showModal();
          }}
        >
          <span key={scene} aria-live="polite"><span>{art.author} · </span>{art.title}</span>
          <svg aria-hidden="true" width="21" height="20" viewBox="0 0 24 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
            <path d="M5.5 4H18.5V18H5.5ZM2.5 2H5.5V20H2.5ZM18.5 2H21.5V20H18.5ZM6 15L10 10L13.5 14L16 11L18.5 14" />
            <circle cx="14.5" cy="8" r="1" />
          </svg>
          展卷
        </button>
      </div>
      <dialog
        className="handscroll" ref={dialog} aria-labelledby="painting-title"
        onKeyDown={navigate} onClose={() => setOpen(null)}
      >
        <div className="scroll-heading">
          <div key={open ?? scene}>
            <h2 id="painting-title">{exhibit.title}</h2>
            <p>{exhibit.period} · {exhibit.author}<span>{exhibit.medium}</span>
              <span>{exhibit.museum}藏</span>
            </p>
          </div>
          <button type="button" onClick={() => dialog.current?.close()}>
            收卷
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 4l12 12M16 4 4 16" />
            </svg>
          </button>
        </div>
        {open && <Painting id={open} />}
      </dialog>
    </>
  );
}
