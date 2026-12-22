"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { originalNodes } from "@/lib/passage-dom";
import { canPrefetch, onCacheIdle } from "@/lib/prefetch";
import { loadSlips } from "@/lib/word-slips";

import type { Slip } from "./slips";

interface OpenSlip {
  trigger: HTMLElement;
  id: string;
  start: number;
}

function SlipText({ active, src, jishi }: { active: OpenSlip; src: string; jishi: string }) {
  const [word, setWord] = useState<Slip | null>();
  useEffect(() => {
    let live = true;
    void loadSlips(src).then((sheet) => {
      if (!live) return;
      // 同段三处「心斋」字形相同。增删笺后仍按原文字位取义，不用笺在数组里的序号。
      const slip = sheet?.entries[active.id]?.find((w) => w.start === active.start);
      const text = originalNodes(active.trigger).map((node) => node.data).join("");
      setWord(slip && (slip.raw[1] === text || slip.display[1] === text) ? slip : null);
    });
    return () => { live = false; };
  }, [active, src]);
  if (!word) {
    return (
      <div className="slip-body" role="status" id="slip-title">
        {word === null ? "这则笺暂未备好，请联网后重新点开。" : "正在取笺…"}
      </div>
    );
  }
  const { raw, display, sound, gloss, variant, alternate, basis, compare, chen, fang } = word;
  return (
    <div className="slip-body">
      <h2 id="slip-title">
        <span data-source-text={raw[1]}>{display[1]}</span>
        <small lang="zh-Latn">{sound}</small>
      </h2>
      <blockquote>
        <span data-source-text={raw[0]}>{display[0]}</span>
        <mark data-source-text={raw[1]}>{display[1]}</mark>
        <span data-source-text={raw[2]}>{display[2]}</span>
      </blockquote>
      <p>{gloss}</p>
      {variant && <p className="slip-variant" data-no-script-convert="">底本「{raw[1]}」一作「{variant}」</p>}
      {alternate && <p className="slip-alternate"><b>辨读</b>{alternate}</p>}
      {basis && (
        <p className="slip-basis">
          {basis[1].split(/(「[^」]+」)/u).map((part, i) => i % 2
            ? <span key={i} data-no-script-convert="" lang="zh-Hant">{part}</span>
            : part)}
          <a href={`${jishi}#p${basis[0]}`} target="_blank" rel="noreferrer"
            aria-label="另开《庄子集释》对应段落">核古注 ↗</a>
        </p>
      )}
      {compare && (
        <aside>
          <h3>
            {compare.href
              ? <Link href={compare.href} prefetch={false}>对读 · 《{compare.title}》第{compare.number}段 ↗</Link>
              : `同篇对读 · 第${compare.number}段`}
          </h3>
          <blockquote data-source-text={compare.source}>{compare.display}</blockquote>
          <p>{compare.note}</p>
        </aside>
      )}
      {(chen || fang) && (
        <div className="slip-old">
          {chen && <details><summary>旧录 · 陈鼓应注</summary><p>{chen}</p></details>}
          {fang && <details><summary>旧录 · 方勇训诂</summary><p>{fang}</p></details>}
          <small>署名沿用旧录，原书版次与页码待核。</small>
        </div>
      )}
      <footer>本站笺语 <Link href="/attributions/#readings" prefetch={false}>取音与出处 →</Link></footer>
    </div>
  );
}

interface Props {
  src: string;
  title: string;
  jishi: string;
  count: number;
}

export default function WordSlips({ src, title, jishi, count }: Props) {
  const guide = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<OpenSlip | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // 首次直达时可能已在 SW 安装前开过笺。接管后仍补入本篇离线缓存。
    const cache = () => {
      if (canPrefetch()) void fetch(src, { priority: "low" }).catch(() => {});
    };
    const cancel = onCacheIdle(cache);
    window.addEventListener("online", cache);
    return () => {
      cancel?.();
      window.removeEventListener("online", cache);
    };
  }, [src]);

  useEffect(() => {
    const reader = guide.current?.closest(".text-reader")?.querySelector<HTMLElement>(".vertical-content");
    if (!reader) return;
    // 静态原文和临时的拼音投影共用段号与词位。拖选、长按圈点不打开笺。
    const activate = (event: MouseEvent | KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (event instanceof KeyboardEvent) {
        if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      } else if (event.button !== 0 || window.getSelection()?.isCollapsed === false) return;
      const trigger = event.target instanceof Element && event.target.closest<HTMLElement>("[data-slip]");
      if (!trigger) return;
      const id = trigger.closest(".text-section")?.id.slice(8);
      if (!id) return;
      event.preventDefault();
      setActive({ trigger, id, start: Number(trigger.dataset.slip) });
    };
    reader.addEventListener("click", activate);
    reader.addEventListener("keydown", activate);
    return () => {
      reader.removeEventListener("click", activate);
      reader.removeEventListener("keydown", activate);
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = sheet.current;
    if (!dialog || !active) return;
    const { trigger } = active;
    trigger.setAttribute("aria-expanded", "true");
    dialog.showModal();
    const place = () => {
      const rect = trigger.getBoundingClientRect();
      const reader = trigger.closest(".vertical-content")!.getBoundingClientRect();
      const width = dialog.offsetWidth;
      const left = rect.left > width + 32 ? Math.max(16, reader.left - width - 16) : innerWidth - width - 16;
      const top = Math.min(innerHeight - dialog.offsetHeight - 16, Math.max(88, rect.top - 100));
      dialog.style.setProperty("--slip-left", `${left}px`);
      dialog.style.setProperty("--slip-top", `${Math.max(16, top)}px`);
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(dialog);
    window.addEventListener("resize", place);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", place);
      dialog.close();
      trigger.removeAttribute("aria-expanded");
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [active]);

  const close = () => setActive(null);
  return (
    <>
      <div ref={guide} className="slip-guide no-print" data-inquiry-copy="">
        <strong>随文笺 <span>{count} 则</span></strong>
        <span>点<em>青线</em>查词，<em>朱线</em>辨读</span>
        <button type="button" aria-pressed={visible} aria-label="显示随文笺标记"
          onClick={() => setVisible(!visible)}>{visible ? "隐去标记" : "显示标记"}</button>
      </div>
      {active && (
        <dialog ref={sheet} className="word-slip no-print" aria-labelledby="slip-title" data-inquiry-copy=""
          onCancel={close} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
          <header>
            <span aria-hidden="true">笺</span>
            {title} · 全本第{active.id.split("-t").pop()}段
            <button type="button" onClick={close} aria-label="收起随文笺">
              收笺
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.4">
                <path d="M3 3l10 10M13 3L3 13" />
              </svg>
            </button>
          </header>
          <SlipText active={active} src={src} jishi={jishi} />
        </dialog>
      )}
    </>
  );
}
