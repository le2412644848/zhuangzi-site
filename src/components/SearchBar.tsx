"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

type Catalog = Pick<typeof import("@/lib/catalog-search"), "catalogMatches">;

// 结果页复用已经载入的题名索引，首页与 404 则在首次聚焦后再取。
export default function SearchBar({ compact = false, initialValue = "", initialCatalog = null }: {
  compact?: boolean; initialValue?: string; initialCatalog?: Catalog | null;
}) {
  const [query, setQuery] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [catalog, setCatalog] = useState<Catalog | null>(initialCatalog);
  const router = useRouter();
  const dataRequested = useRef(false);
  // useId：同页出现多个搜索框时 listbox / option 的 id 不冲突
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const prevInitRef = useRef(initialValue);

  // URL 参数变化时同步输入框（首帧初值已一致，不重复 setState）
  useEffect(() => {
    if (prevInitRef.current !== initialValue) {
      prevInitRef.current = initialValue;
      setQuery(initialValue);
    }
  }, [initialValue]);

  /** 首次聚焦/输入时才拉取联想数据（异步 chunk，不进首屏包） */
  const ensureData = () => {
    if (catalog || dataRequested.current) return;
    dataRequested.current = true;
    void import("@/lib/catalog-search").then(setCatalog).catch(() => {
      // 联想失败不阻塞搜索
      dataRequested.current = false;
    });
  };

  const suggestions = useMemo(() => catalog?.catalogMatches(query).slice(0, 6) ?? [], [query, catalog]);

  const go = (href: string) => {
    setOpen(false);
    setActiveIndex(-1);
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const picked = open && activeIndex >= 0 ? suggestions[activeIndex] : undefined;
    if (picked) {
      go(picked.href);
    } else if (query.trim()) {
      setOpen(false);
      router.push(`/search/?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // 输入法组字期间的方向键 / Esc 属于候选词窗口，不能劫持
    if (e.nativeEvent.isComposing) return;
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((activeIndex + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const showList = open && suggestions.length > 0;
  useEffect(() => {
    if (showList && activeIndex >= 0) {
      document.getElementById(`${uid}-opt-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, showList, uid]);

  return (
    <form
      onSubmit={handleSubmit}
      className={`relative ${compact ? "w-full max-w-sm" : "w-full max-w-lg"}`}
    >
      <div className="relative">
        {/* Search icon */}
        <svg
          className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] z-10"
          aria-hidden="true"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
          />
        </svg>

        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          role="combobox"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            ensureData();
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            ensureData();
            setOpen(true);
          }}
          onBlur={() => { setOpen(false); setActiveIndex(-1); }}
          onKeyDown={handleKeyDown}
          placeholder="查原文、篇名、寓言、概念…"
          aria-label="搜索《庄子》原文、篇名、寓言、名句和概念"
          className="w-full pl-11 pr-12 py-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/90 backdrop-blur-md text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--text-accent)]/20 focus:border-[var(--text-accent)]/40 transition-all shadow-[0_8px_30px_rgba(35,28,20,0.06)]"
        />

        {compact ? <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("zhuangzi:open-command-palette"))}
          aria-label="打开万能命令台 (⌘K)"
          title="打开万能命令台 (⌘K)"
          className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-accent)] hover:border-[var(--text-accent)]/40 hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
        >
          ⌘K
        </button> : <button type="submit" className="catalog-submit">检索</button>}
      </div>

      {/* Suggestions dropdown */}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="搜索建议"
          className="absolute left-0 right-0 top-full mt-2 z-50 max-h-80 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-lg py-1.5 text-left"
        >
          {suggestions.map((s, i) => (
            // option 自身即可点击目标：role=option 内不得再嵌套 button
            // （嵌套交互控件会让读屏读不出选项内容）
            <li
              key={s.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              // mousedown 先于 input blur，保证点击选项时不被 onBlur 关闭
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(s.href)}
              onMouseEnter={() => setActiveIndex(i)}
              className={`w-full px-4 py-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                i === activeIndex ? "bg-[var(--hover-bg)]" : "hover:bg-[var(--hover-bg)]"
              }`}
            >
              <span
                className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium tracking-wider ${
                  s.kind === "篇名"
                    ? "bg-[var(--text-accent)]/10 text-[var(--text-accent)]"
                    : "bg-[var(--color-accent-gold)]/10 text-[var(--color-accent-gold)]"
                }`}
              >
                {s.kind}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm text-[var(--text-primary)] font-serif truncate">
                  {s.title}
                </span>
                <span className="block text-xs text-[var(--text-muted)] truncate">
                  {s.detail}
                </span>
              </span>
            </li>
          ))}
          <li role="presentation" className="px-4 pt-1.5 pb-0.5 border-t border-[var(--border-light)] mt-1">
            <span className="text-xs text-[var(--text-muted)]">
              回车查看「{query.trim()}」全部结果 →
            </span>
          </li>
        </ul>
      )}
    </form>
  );
}
