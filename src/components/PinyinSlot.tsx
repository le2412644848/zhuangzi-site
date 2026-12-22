"use client";

import { useEffect, useRef, useState } from "react";

import { subscribePassageClass } from "@/lib/passage-dom";

import PinyinAnnotator from "./PinyinAnnotator";

/**
 * 拼音版原文槽位（独立客户端岛）。
 *
 * 默认隐藏；当所在段落 [data-passage-root] 被切到 .pinyin-on 时才挂载
 * PinyinAnnotator —— pinyin-pro chunk 只在用户首次打开拼音时加载，
 * 不占首屏。激活状态用 MutationObserver 观察根节点 class 变化获得，
 * 不与工具条共享 React 状态（跨组件状态会要求 client 祖先包裹正文，
 * 重新引入 RSC 重复载荷）。
 *
 * 正文来自静态块，不再通过 RSC 传送第二遍。
 */
export default function PinyinSlot() {
  const [source, setSource] = useState<Element | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current?.closest("[data-passage-root]");
    if (!root) return;
    const update = () => {
      setSource(root.classList.contains("pinyin-on") ? root.querySelector(".original-text") : null);
    };
    update();
    return subscribePassageClass(root, update);
  }, []);

  return (
    <div ref={ref} className="pinyin-original reading-prose tracking-wide text-lg sm:text-xl" hidden={!source}
      data-no-script-convert="">
      {source && <PinyinAnnotator source={source} />}
    </div>
  );
}
