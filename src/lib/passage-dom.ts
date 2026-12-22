/**
 * 篇章页各客户端岛共用的 DOM 观察器（浏览器端，模块级单例）。
 *
 * 此前每个岛各建一份：ChapterTOC / RecordReading / ScholarMarginNotes 各一个
 * IntersectionObserver 观察同一批段落；每段的工具条（×2）与拼音槽位各一个
 * MutationObserver 观察同一个段落根节点。现在全页各只有一个。
 */

type PassageListener = (el: HTMLElement) => void;

/** 夹注是投影到原文中的现代注释，不能被当作原文朗读、检索或引用。 */
export function originalNodes(original: Element): Text[] {
  const walker = document.createTreeWalker(original, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.parentElement?.closest("[data-jiazhu-injected], rt")) nodes.push(n as Text);
  }
  return nodes;
}

export function originalText(root: Element | null) {
  const el = root?.querySelector(".original-text");
  return el ? originalNodes(el).map((n) => n.data).join("") : "";
}

// 外部段落链接默认只查阅。在本篇目录中定位则沿用当前读法，刷新也不改变。
export function lookingUp(url: URL) {
  return url.hash.startsWith("#passage-") && url.searchParams.get("read") !== "1" &&
    (url.searchParams.has("find") || history.state?.readingAnchor !== url.hash);
}

export function replacePassageAnchor(id: string, resume = false) {
  const url = new URL(location.href);
  const lookup = !resume && lookingUp(url);
  url.searchParams.delete("find");
  url.searchParams.delete("ink");
  url.searchParams.delete("read");
  url.hash = id;
  history.replaceState({ ...history.state, readingAnchor: lookup ? null : url.hash }, "", url);
  CSS.highlights?.delete("source-match");
}

let stopSpy: (() => void) | undefined;
let reader: HTMLElement | null = null;
let current: HTMLElement | null = null;
const spyListeners = new Set<PassageListener>();

export function setCurrentPassage(el: HTMLElement) {
  if (el === current || !reader?.contains(el) || !el.id.startsWith("passage-")) return;
  current?.removeAttribute("data-current-passage");
  current = el;
  el.setAttribute("data-current-passage", "");
  for (const fn of spyListeners) fn(el);
}

function startSpy(container: HTMLElement) {
  const passages = Array.from(container.querySelectorAll<HTMLElement>('[id^="passage-"]'));
  const visible = new Set<Element>();
  let spy: IntersectionObserver | undefined;
  function observe() {
    const first = passages[0];
    // 换页时 ResizeObserver 可能在 DOM 已移除、effect 尚未清理时再触发一次。
    if (!first?.isConnected) return;
    // 与 scrollIntoView 的起点一致：横排扣除两层导航，竖排从卷轴右缘开始。
    const doc = document.documentElement;
    const root = doc.classList.contains("vertical-mode") ? container : null;
    const inset = root
      ? parseFloat(getComputedStyle(root).paddingRight)
      : parseFloat(getComputedStyle(doc).scrollPaddingTop) + parseFloat(getComputedStyle(first).scrollMarginTop);
    const edge = Math.ceil(inset) + 1;
    const margin = root ? `0px -${edge}px 0px 0px` : `-${edge}px 0px 0px 0px`;
    if (spy?.root === root && spy.rootMargin === margin) return;
    spy?.disconnect();
    visible.clear();
    spy = new IntersectionObserver((entries, observer) => {
      if (observer !== spy || !container.isConnected) return;
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      // 同屏短段不止一段，回调顺序不代表阅读顺序。卷尾无法再滚动时保留点选的段。
      if (root && current && visible.has(current) &&
          Math.abs(root.scrollLeft) + root.clientWidth >= root.scrollWidth - 1) return;
      const leading = passages.find((el) => visible.has(el));
      if (leading) setCurrentPassage(leading);
    }, { root, rootMargin: margin });
    for (const el of passages) spy.observe(el);
  }
  const resize = new ResizeObserver(() => {
    // 换屏时每列字数改变，旧 scrollLeft 不再对应原段。只移动卷轴，不拉动整页。
    if (container.isConnected && current && spy?.root === container) {
      const style = getComputedStyle(container);
      if (style.writingMode === "vertical-rl") {
        const left = container.getBoundingClientRect().left + container.clientLeft;
        const right = left + container.clientWidth - parseFloat(style.paddingRight);
        const passage = current.getBoundingClientRect();
        // 仍在占满一屏的长段中间时，不把读者拉回段首。
        if (passage.left > left || passage.right < right - 1) {
          container.scrollBy({ left: passage.right - right, behavior: "instant" });
        }
      }
    }
    observe();
  });
  resize.observe(container);
  window.addEventListener("resize", observe);
  window.addEventListener("immersivechange", observe);
  observe();
  return () => {
    window.removeEventListener("resize", observe);
    window.removeEventListener("immersivechange", observe);
    resize.disconnect();
    spy?.disconnect();
    current?.removeAttribute("data-current-passage");
    current = null;
  };
}

/**
 * 订阅「当前阅读到的段落」（元素 id 形如 passage-<段落 id>）。
 * 必须在段落 DOM 就位后调用（各岛的 effect 里）。返回取消订阅函数。
 */
export function subscribeCurrentPassage(fn: PassageListener): () => void {
  // 首个订阅者，或上一篇的段落已被卸载（客户端换篇）→ 重新建立
  if (!reader?.isConnected) {
    stopSpy?.();
    reader = document.querySelector<HTMLElement>(".vertical-content");
    if (reader) stopSpy = startSpy(reader);
  }
  spyListeners.add(fn);
  if (current?.isConnected) fn(current);
  return () => {
    spyListeners.delete(fn);
    if (spyListeners.size === 0) {
      stopSpy?.();
      stopSpy = undefined;
      reader = null;
    }
  };
}

type ClassListener = (root: Element) => void;

let classObserver: MutationObserver | null = null;
const classListeners = new Map<Element, Set<ClassListener>>();

/**
 * 订阅某个段落根节点（[data-passage-root]）的 class 变化 ——
 * 分栏 / 拼音 / 批注的显示状态都靠在它上面切换 CSS 类实现。
 */
export function subscribePassageClass(root: Element, fn: ClassListener): () => void {
  classObserver ??= new MutationObserver((records) => {
    const seen = new Set<Node>();
    for (const r of records) {
      if (seen.has(r.target)) continue;
      seen.add(r.target);
      const fns = classListeners.get(r.target as Element);
      if (fns) for (const f of fns) f(r.target as Element);
    }
  });
  let fns = classListeners.get(root);
  if (!fns) {
    fns = new Set();
    classListeners.set(root, fns);
    classObserver.observe(root, { attributes: true, attributeFilter: ["class"] });
  }
  fns.add(fn);
  return () => {
    const set = classListeners.get(root);
    if (!set) return;
    set.delete(fn);
    if (set.size > 0) return;
    classListeners.delete(root);
    // MutationObserver 不能单独取消一个目标：全部断开后把仍有订阅者的重新挂上
    classObserver?.disconnect();
    if (classListeners.size === 0) classObserver = null;
    else for (const el of classListeners.keys()) classObserver?.observe(el, { attributes: true, attributeFilter: ["class"] });
  };
}
