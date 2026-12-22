"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import SourceExcerpt from "@/components/SourceExcerpt";
import { pairings } from "@/data/pairings";
import { deskHref, deskKey, validSelection } from "@/lib/desk";
import { isTextPassage, passageHref, passageLabel } from "@/lib/passage-number";
import { cachePictures } from "@/lib/prefetch";
import { type ReadingLink, readingLink, restoreReadingLink } from "@/lib/reading-return";
import { loadPassages, type SearchItem } from "@/lib/search";
import { setDesk, useDesk } from "@/lib/use-desk";

import DeskNoteEditor from "./DeskNoteEditor";
import type { DeskGuides } from "./guides";
import { deskPhrases } from "./phrases";

type Change = (ids: string[]) => void;

interface DeskReturn {
  order: string;
  brief: boolean;
  picks: number[];
  link: ReadingLink;
}

function Picker({ items, ids, change }: { items: SearchItem[]; ids: string[]; change: Change }) {
  const [full, setFull] = useState(true);
  const [chapter, setChapter] = useState(items[0]!.chapterId);
  const [choice, setChoice] = useState("");
  const chapters = new Map(items.map((p) => [p.chapterId, p.chapterTitle]));
  const passages = items.filter((p) => p.chapterId === chapter && isTextPassage(p.passageId) === full);
  const available = passages.filter((p) => !ids.includes(p.passageId));
  const next = available.find((p) => p.passageId === choice) ?? available[0];
  return (
    <form className="desk-picker" onSubmit={(e) => {
      e.preventDefault();
      if (next) change([...ids, next.passageId]);
      setChoice("");
    }}>
      <select aria-label="选读本" value={full ? "full" : "study"} onChange={(e) => setFull(e.target.value === "full")}>
        <option value="full">全本</option><option value="study">精读</option>
      </select>
      <select aria-label="选篇名" value={chapter} onChange={(e) => setChapter(e.target.value)}>
        {[...chapters].map(([id, title]) => <option key={id} value={id}>{id.slice(0, 2)} · {title}</option>)}
      </select>
      <select aria-label="选段落" value={next?.passageId ?? ""} onChange={(e) => setChoice(e.target.value)}>
        {!next && <option value="">本篇已选完</option>}
        {passages.map((p) => (
          <option key={p.passageId} value={p.passageId} disabled={ids.includes(p.passageId)}>
            第{p.index + 1}{full ? "段" : "节"} · {Array.from(p.original).slice(0, 18).join("")}
          </option>
        ))}
      </select>
      <button type="submit" className="ink-action" disabled={!next}>放上书案</button>
    </form>
  );
}

function DeskPassage({ item, index, ids, change, focus, brief, picked }: {
  item: SearchItem; index: number; ids: string[]; change: Change; focus?: string | undefined; brief: boolean;
  picked: number | undefined;
}) {
  const { chapterId, chapterTitle, passageId, original, source } = item;
  const lines = deskPhrases(original);
  const choices = focus ? [...new Set([focus, ...lines])] : lines;
  const [pin, setPin] = useState(() => choices[picked ?? -1]);
  const phrase = pin && choices.includes(pin) ? pin : choices[0]!;
  // 词头仍只标出原字；摘读时留一点上下文，避免三栏只剩同一个字。
  const context = !brief ? Infinity : phrase === focus && Array.from(phrase).length < 4 ? 14 : 0;
  const left = ids.filter((id) => id !== passageId);
  const label = passageLabel(chapterId, passageId);
  const cite = `${chapterTitle}${label}`;
  return (
    <article className="desk-passage" aria-label={cite} data-id={passageId}>
      <header>
        <span className="desk-number" aria-hidden="true">{"甲乙丙"[index]}</span>
        <h3>{chapterTitle}</h3>
        <small>{label}</small>
      </header>
      <blockquote>
        <SourceExcerpt original={original} source={source} phrase={phrase} before={context} after={context} />
      </blockquote>
      <details>
        <summary>换一句摘读</summary>
        <div>
          {choices.map((line) => (
            <button type="button" key={line} aria-pressed={line === phrase} onClick={(e) => {
              setPin(line);
              const details = e.currentTarget.closest("details")!;
              details.open = false;
              details.querySelector("summary")?.focus();
            }}>{line}</button>
          ))}
        </div>
      </details>
      <footer>
        <Link className="ink-link" prefetch={false} href={passageHref(chapterId, passageId, phrase)}>
          回原段 ↗
        </Link>
        {index > 0 && <button type="button" aria-label={`将${cite}置首`}
          onClick={() => change([passageId, ...left])}>置首</button>}
        <button type="button" aria-label={`移去${cite}`} onClick={() => change(left)}>移去</button>
      </footer>
    </article>
  );
}

function CopyGroup({ ids }: { ids: string[] }) {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const copy = async () => {
    const url = location.origin + deskHref(ids);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("已复制 · 不含札记");
    } catch {
      setManual(url);
      setStatus("请手动复制原段链接");
    }
  };
  return (
    <div className="desk-copy">
      <button type="button" onClick={copy} aria-live="polite">{status || "复制对读链接 · 不含札记"}</button>
      {manual && <input readOnly aria-label="对读链接" value={manual} onFocus={(e) => e.target.select()} />}
    </div>
  );
}

export default function ComparisonDesk({ guides }: { guides: DeskGuides }) {
  const param = useSearchParams().get("p");
  const tray = useDesk();
  const ids = param === null ? tray.ids : param.split(",");
  const ranges = param === null ? tray.ranges : {};
  const [items, setItems] = useState<SearchItem[]>([]);
  const [failed, setFailed] = useState(false);
  const [view, setBrief] = useState<boolean>();
  const [origin, setOrigin] = useState<DeskReturn>();
  const root = useRef<HTMLDivElement>(null);
  const order = ids.join(",");
  const point = origin?.order === order ? origin : undefined;
  const brief = view ?? point?.brief ?? false;

  useEffect(() => cachePictures(pairings.map((p) => p.image)), []);

  useEffect(() => {
    let active = true;
    Promise.all([loadPassages("full"), loadPassages("study")]).then(([full, study]) => {
      if (!active) return;
      setOrigin(history.state?.deskReturn);
      setItems([...full, ...study]);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => restoreReadingLink(root.current, point?.link,
    root.current?.querySelector(".desk-rail")?.clientHeight), [point]);

  if (param !== null && !validSelection(ids, 1)) {
    return <p role="alert">链接中的段号重复、越界或超过三段。<Link className="ink-link" href="/desk/">回到我的书案 →</Link></p>;
  }
  const group = ids.length >= 2 ? deskKey(ids) : "";
  const pairing = guides[group];
  const change = (next: string[]) => {
    setDesk(next, ranges);
    // 外来链接只预览。主动改动案面后转回会话书案，不让历史中的旧参数盖过新选段。
    if (param !== null) window.history.replaceState(null, "", "/desk/");
    setBrief(next.length >= 2 && brief);
    setOrigin(undefined);
  };

  return (
    <div ref={root} onClickCapture={(e) => {
      const link = readingLink(e);
      if (!link || !ids.length || !items.length) return;
      // 只记本次浏览中的摘句序号。书案已变时，不用旧折页覆盖新选段。
      const picks = Array.from(e.currentTarget.querySelectorAll(".desk-passage details"), (fold) =>
        Array.from(fold.querySelectorAll("button")).findIndex((button) => button.ariaPressed === "true"));
      const deskReturn: DeskReturn = { order, brief, picks, link };
      history.replaceState({ ...history.state, deskReturn }, "");
    }}>
      {failed ? <p role="alert">原文未能载入。请联网后刷新，已保存的札记仍可在书斋查看。</p> :
        !items.length ? <p role="status">正在取两种读本…</p> :
          ids.length < 3 && <Picker items={items} ids={ids} change={change} />}
      <div className="desk-controls">
        <span role="status">{ids.length === 3 ? "案上已满 · 移去一段可换" : `已选 ${ids.length} / 3 段`}</span>
        {ids.length < 3 && <Link className="ink-link" prefetch={false} href="/search/" onClick={() => setDesk(ids, ranges)}>
          {ids.length ? "带去检索" : "从检索选段"} →
        </Link>}
        {param !== null && <button type="button" onClick={() => change(ids)}>
          {tray.ids.length ? "用这组替换案上选段" : "留在我的案上"}
        </button>}
        {param !== null
          ? <Link className="ink-link" prefetch={false} href="/desk/">回我的书案</Link>
          : !!ids.length && <button type="button" onClick={() => change([])}>清空案面</button>}
        {group && <CopyGroup key={order} ids={ids} />}
      </div>
      {!!ids.length && <h2 className="desk-question">{pairing?.title ?? (group ? "并卷细读" : "再选一段，就能并卷细读")}</h2>}
      {!!ids.length && !!items.length && <>
        <div className="desk-rail">
          <div className="ink-choices" role="group" aria-label="对读方式">
            <button type="button" aria-pressed={!brief} onClick={() => setBrief(false)}>整段</button>
            <button type="button" aria-pressed={brief} onClick={() => setBrief(true)}>只看摘句</button>
          </div>
          {group && <a className="ink-link" href="#desk-note">写札记 ↓</a>}
        </div>
        <div className="desk-board" data-count={ids.length}>
          {ids.map((id, index) => {
            const item = items.find((p) => p.passageId === id);
            if (!item) return <p key={id} role="alert">本机索引缺少这一段，请联网刷新。</p>;
            const span = ranges[id];
            const focus = span && span[1] <= item.original.length ? item.original.slice(...span) : pairing?.quotes[id];
            return <DeskPassage item={item} index={index} ids={ids} key={id} change={change} picked={point?.picks[index]}
              focus={focus} brief={brief} />;
          })}
        </div>
        <p className="desk-credit">全本依中文维基文库电子本，精读为旧录选段，节略处不补字。<Link className="ink-link" href="/attributions/" prefetch={false}>查底本 →</Link></p>
      </>}
      {group && <DeskNoteEditor key={group} ids={ids} />}
      {!ids.length && <section className="desk-examples">
        <h2>不妨从这几组读起</h2>
        <div>
          {pairings.map(({ title, label, lines, image }) => (
            <Link prefetch={false} key={title} href={deskHref(lines.map((l) => l.id))}>
              <Image className="chapter-painting" src={image} width={360} height={203} alt="" />
              <small className="rubric">{label}</small>
              <strong>{title}</strong>
            </Link>
          ))}
        </div>
      </section>}
      {!group && <Link prefetch={false} className="ink-link" href="/bookmarks/#comparisons">重读我的对读札记 →</Link>}
    </div>
  );
}
