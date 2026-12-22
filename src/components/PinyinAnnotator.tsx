import { Fragment, useEffect, useState } from "react";

import { originalNodes } from "@/lib/passage-dom";
import { loadSlips } from "@/lib/word-slips";

function runsOf(source: Element) {
  let at = 0;
  return originalNodes(source).map((node) => {
    const chars = [...node.data];
    const start = at;
    at += chars.length;
    const parent = node.parentElement!;
    return {
      chars, start, slip: parent.dataset.slip, alternate: parent.dataset.alternate,
      variant: parent.classList.contains("variant-reading") ? parent.title : undefined,
    };
  });
}

export default function PinyinAnnotator({ source }: { source: Element }) {
  const [runs, setRuns] = useState(() => runsOf(source));
  const [sounds, setSounds] = useState<string[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // 字形直接跟随正文。尤其是「爲、无、遟」，不能从简化字猜回异体。
    const observer = new MutationObserver(() => setRuns(runsOf(source)));
    observer.observe(source, { subtree: true, characterData: true, childList: true });
    return () => observer.disconnect();
  }, [source]);

  useEffect(() => {
    if (sounds) return;
    let live = true;
    const id = source.closest('[id^="passage-"]')!.id.slice(8);
    const text = originalNodes(source).map((node) => node.data).join("");
    const sheet = source.closest<HTMLElement>("[data-slips]")?.dataset.slips;
    // 内篇直接用构建时与词笺一起校过的字位，其他读本才加载整部拼音词典。
    const read = sheet
      ? loadSlips(sheet).then((data) => data?.readings[id]?.split(" "))
      : import("@/lib/pronunciation").then(({ passagePinyin }) => passagePinyin(id, text));
    void read.then((syllables) => {
      if (!live) return;
      if (syllables?.length === [...text].length) setSounds(syllables);
      else setFailed(true);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [source, sounds]);

  if (failed) return <small role="status">拼音暂不可用，联网后请重新打开。</small>;
  if (!sounds) return null;
  return runs.map(({ chars, start, slip, alternate, variant }) => {
    const content = chars.map((char, i) => {
      const py = sounds[start + i];
      if (!py) return char;
      return <ruby key={i} className="pinyin-annotated">{char}<rt>{py}</rt></ruby>;
    });
    if (slip || variant) {
      return (
        <span key={start} data-slip={slip} data-alternate={alternate}
          role={slip ? "button" : undefined} aria-haspopup={slip ? "dialog" : undefined}
          tabIndex={slip ? 0 : undefined} aria-label={slip ? chars.join("") : undefined}
          title={variant} className={variant ? "variant-reading" : undefined}>
          {content}
        </span>
      );
    }
    return <Fragment key={start}>{content}</Fragment>;
  });
}
