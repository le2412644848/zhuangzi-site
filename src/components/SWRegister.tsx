"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { canPrefetch, onCacheIdle } from "@/lib/prefetch";

/**
 * 注册 Service Worker（不包裹任何 children 的独立副作用组件）。
 *
 * 关键点：sw.js 在 install 里调用 skipWaiting()、activate 里 clients.claim()，
 * 新版本会立刻接管已打开的页面。Next.js 的 JS chunk 是内容哈希命名的，
 * 接管后旧页面再去取已被清掉的 chunk 就会白屏。
 * 因此监听 controllerchange，在控制权切换时整页重载一次（用标志位防循环）。
 *
 * 视觉复审 V7-4：原实现每次 controllerchange 都重载，回访用户偶发
 * 「多刷一次」。现改为仅在「首帧已完成且存在在途请求」时才重载 ——
 * 页面空闲时跳过，交给下一次导航自然接管新 SW。
 */
let registered = false;

function registerSW() {
  if (registered || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  registered = true;

  let reloading = false;
  let controlled = !!navigator.serviceWorker.controller;
  let pageLoaded = false; // 首帧是否已完成（load 事件）
  let inflight = 0;       // 在途 fetch 计数

  // 追踪在途请求：SW 接管时若页面正在取数，重载可避免拿旧缓存数据；
  // 页面空闲时跳过，消除回访时「偶发多刷一次」。
  const origFetch = window.fetch.bind(window);
  window.fetch = (...args) => {
    inflight += 1;
    return origFetch(...args).finally(() => {
      inflight -= 1;
    });
  };

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // controllerchange 触发时新 controller 已经就位，必须用切换前的状态识别首次安装。
    const updating = controlled;
    controlled = !!navigator.serviceWorker.controller;
    if (reloading || !updating || !controlled) return;
    // 仅在「首帧已完成且存在在途请求」时才重载，其余交给下一次导航自然接管
    if (!pageLoaded || inflight === 0) return;
    reloading = true;
    window.location.reload();
  });

  const onLoad = () => {
    pageLoaded = true;
    // 延迟至首屏彻底空闲后再注册 SW，避免安装线程与首屏渲染争抢网络/主线程
    window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Silently fail — SW is progressive enhancement
      });
    }, 4000);
  };
  // useEffect 常在 load 事件之后才执行（hydration 晚于资源加载完成），
  // 此时再监听 load 永远等不到，SW 就不会注册。
  if (document.readyState === "complete") onLoad();
  else window.addEventListener("load", onLoad, { once: true });
}

export default function SWRegister() {
  const path = usePathname();
  useEffect(() => {
    registerSW();
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !navigator.serviceWorker) return;
    // 只在页面已进入且空闲后补齐整页；悬停预取、搜索词和私人片段不触发下载。
    const page = path.replace(/\/?$/, "/");
    const firstVisit = !navigator.serviceWorker.controller;
    const cachePage = () => {
      if (canPrefetch() && location.pathname === page) {
        // 初次安装前取过的按需模块不在导出 HTML 中，SW 也没有收到过这些请求。
        const loaded = firstVisit ? performance.getEntriesByType("resource").flatMap(({ name }) => {
          if (!name.startsWith(`${location.origin}/`) || /[?#]/.test(name)) return [];
          const src = name.slice(location.origin.length);
          return /^\/(?:_next\/static\/chunks\/|ink\/|fonts\/slices\/|data\/search-index\.json$)/.test(src) ? [src] : [];
        }) : [];
        navigator.serviceWorker.controller?.postMessage({ type: "CACHE_READING", path: page, loaded });
      }
    };
    const cancel = onCacheIdle(cachePage);
    window.addEventListener("online", cachePage);
    return () => {
      cancel?.();
      window.removeEventListener("online", cachePage);
    };
  }, [path]);
  return null;
}
