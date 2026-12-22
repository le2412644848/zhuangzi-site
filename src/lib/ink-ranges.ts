import type { Highlights, Ink } from "./highlights";
import { textRanges } from "./mark-source";
import { originalNodes } from "./passage-dom";
import { readingText } from "./reading-text";
import { simplifiedDisplay } from "./script-display";

function plain(range: Range) {
  const fragment = range.cloneContents();
  fragment.querySelectorAll("[data-jiazhu-injected], rt").forEach((n) => n.remove());
  return fragment.textContent ?? "";
}

export function selectedInk(element: Element, range: Range) {
  const before = document.createRange();
  before.selectNodeContents(element);
  before.setEnd(range.startContainer, range.startOffset);
  const value = plain(range);
  const start = [...plain(before)].length + value.length - value.trimStart().length;
  return { start, text: value.trim(), translation: element.classList.contains("translation-text") };
}

// Only fold display glyphs, not punctuation, aliases or similar passages.
export function inkOffsets(text: string, mark: Ink): [number, number] | null {
  const chars = [...text];
  const size = [...mark.text].length;
  const normalize = (s: string) => readingText(simplifiedDisplay(s));
  const key = normalize(mark.text);
  let at = mark.start;
  if (at === undefined || normalize(chars.slice(at, at + size).join("")) !== key) {
    // An unpositioned legacy quote must not silently jump to another occurrence.
    const entire = normalize(text);
    const first = entire.indexOf(key);
    if (first === -1 || first !== entire.lastIndexOf(key)) return null;
    at = [...entire.slice(0, first)].length;
  }
  return [chars.slice(0, at).join("").length, chars.slice(0, at + size).join("").length];
}

export function watchInk(reader: Element, marks: Highlights) {
  const paint = () => {
    if (!reader.isConnected) return;
    const ink = new Highlight();
    for (const [key, list] of Object.entries(marks)) {
      const paragraph = document.getElementById(`passage-${key.split("::")[1]}`);
      if (!paragraph || !reader.contains(paragraph)) continue;
      for (const el of paragraph.querySelectorAll(".original-text, .translation-text, .pinyin-original")) {
        const nodes = originalNodes(el);
        const text = nodes.map((n) => n.data).join("");
        if (!text) continue;
        for (const mark of list) {
          if (mark.translation !== undefined && mark.translation !== el.classList.contains("translation-text")) continue;
          const match = inkOffsets(text, mark);
          if (match) for (const range of textRanges(nodes, match)) ink.add(range);
        }
      }
    }
    CSS.highlights.set("reader-ink", ink);
  };
  paint();
  const changes = new MutationObserver(paint);
  changes.observe(reader, { childList: true, subtree: true, characterData: true });
  return () => {
    changes.disconnect();
    CSS.highlights.delete("reader-ink");
  };
}
