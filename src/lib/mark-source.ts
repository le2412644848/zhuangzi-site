import { originalNodes } from "./passage-dom";
import { locateText } from "./reading-text";

// 段首已对齐。仅当引句被截断时，把它移到可读区中间；超过一屏则从句首读起。
function revealMatch(target: HTMLElement, ranges: Range[]) {
  const first = ranges[0]?.getBoundingClientRect();
  const last = ranges.at(-1)?.getBoundingClientRect();
  if (!first || !last) return;
  const roll = document.documentElement.classList.contains("vertical-mode")
    ? target.closest(".vertical-content") : null;
  const section = target.getBoundingClientRect();
  const start = roll ? section.right - first.right : first.top - section.top;
  const end = roll ? section.right - last.left : last.bottom - section.top;
  const space = roll ? section.right - roll.getBoundingClientRect().left : window.innerHeight - section.top;
  if (end <= space - 8) return;
  const offset = start - Math.max(0, (space - (end - start)) / 2);
  if (offset <= 0) return;
  if (roll) roll.scrollBy({ left: -offset, behavior: "instant" });
  else window.scrollBy({ top: offset, behavior: "instant" });
}

/** 原文可能被逐字注或异文分成多个节点。用 Range 着色，不改写正文和批注 DOM。 */
export function textRanges(nodes: Text[], match: [number, number]) {
  const ranges: Range[] = [];
  let offset = 0;
  for (const node of nodes) {
    const next = offset + node.length;
    if (next > match[0] && offset < match[1]) {
      const range = document.createRange();
      range.setStart(node, Math.max(0, match[0] - offset));
      range.setEnd(node, Math.min(node.length, match[1] - offset));
      ranges.push(range);
    }
    if (next >= match[1]) break;
    offset = next;
  }
  return ranges;
}

export function markSource(target: HTMLElement, query: string, reveal: boolean) {
  // 拼音版不是原文的子节点。只给当前可读的那一层着色，rt 不参与匹配。
  const original = target.querySelector(".pinyin-original ruby")?.closest(".pinyin-original")
    ?? target.querySelector(".original-text");
  if (!original) return;
  const nodes = originalNodes(original);
  const match = locateText(nodes.map((node) => node.data).join(""), query);
  if (!match) return;
  const ranges = textRanges(nodes, match);
  if (CSS.highlights && typeof Highlight !== "undefined") {
    CSS.highlights.set("source-match", new Highlight(...ranges));
  }
  if (reveal) revealMatch(target, ranges);
}
