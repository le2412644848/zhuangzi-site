"use client";

import { useEffect, useState } from "react";

type TradMapModule = typeof import("@/lib/script-display");

function visitText(root: Node, visit: (node: Text) => void) {
  if (root.nodeType === Node.TEXT_NODE) {
    visit(root as Text);
    return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) visit(node as Text);
}

export default function SimplifiedToggle() {
  const [dictionary, setDictionary] = useState<TradMapModule | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!dictionary) return;
    const changed = new WeakMap<Text, { original: string; shown: string }>();
    const project = (node: Text) => {
      const parent = node.parentElement;
      const original = node.data;
      if (!parent || !node.isConnected || changed.get(node)?.shown === original) return;
      changed.delete(node);
      if (!original.trim() || parent.closest("script,style,input,textarea,svg,code,pre,kbd,[data-no-script-convert]")) return;
      const shown = parent.dataset.sourceText ??
        dictionary.traditionalDisplay(original, !!parent.closest("[data-inquiry-copy]"));
      if (shown === original) return;
      changed.set(node, { original, shown });
      node.data = shown;
    };
    visitText(document.body, project);
    document.documentElement.lang = "zh-Hant";

    // React 切换「显示/隐藏拼音」时会复用文字节点。只投影变动的文字，不回写按钮上一刻的状态。
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData") project(record.target as Text);
        else record.addedNodes.forEach((node) => visitText(node, project));
      }
    });
    mo.observe(document.body, { childList: true, characterData: true, subtree: true });
    return () => {
      mo.disconnect();
      visitText(document.body, (node) => {
        const prior = changed.get(node);
        if (prior && node.data === prior.shown) node.data = prior.original;
      });
      document.documentElement.lang = "zh-Hans";
    };
  }, [dictionary]);

  const toggle = async () => {
    if (dictionary) return setDictionary(null);
    try {
      setDictionary(await import("@/lib/script-display"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const label = failed ? "字形表未加载，请联网重试" : dictionary ? "切換到簡體字形" : "切换到繁体字形";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={!!dictionary}
      aria-label={label}
      title={label}
      className="text-xs min-w-[32px] min-h-[32px] px-2.5 py-1 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-accent)] hover:border-[var(--text-accent)] transition-colors"
    >
      <span aria-hidden="true" data-no-script-convert>
        {dictionary ? "简" : "繁"}
      </span>
    </button>
  );
}
