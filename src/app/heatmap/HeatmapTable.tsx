"use client";

import Link from "next/link";

import type { HeatmapRow } from "@/lib/concordance-data";
import { type Edition, frequencyHref } from "@/lib/frequency";
import { useIndexView } from "@/lib/reading-return";

const WORD_COUNTS = [10, 20, 30, 50];

export default function HeatmapTable({
  rows,
  chapters,
}: {
  rows: Record<Edition, HeatmapRow[]>;
  chapters: string[];
}) {
  const { view, setView, region } = useIndexView<{ maxWords: number; scope: Edition; metric: "total" | "sections" }>(
    { maxWords: 20, scope: "full", metric: "total" },
  );
  const { maxWords, scope, metric } = view;
  const unit = metric === "total" ? "次" : scope === "full" ? "段" : "节";
  const ordered = rows[scope].map((row) => ({
    word: row.word, cells: row[metric], count: row[metric].reduce((n, value) => n + value, 0),
  })).sort((a, b) => b.count - a.count).slice(0, maxWords);
  const jump = (index: number) => {
    const box = document.getElementById("heat-scroll");
    const head = box?.querySelector("thead tr")?.children;
    if (!box || !head) return;
    box.scrollLeft = head[index + 2]!.getBoundingClientRect().left - head[2]!.getBoundingClientRect().left;
  };

  return (
    <>
      <div className="heat-tools">
        <div className="ink-choices" role="group" aria-label="热图读本">
          <button type="button" aria-pressed={scope === "full"} onClick={() => setView({ ...view, scope: "full" })}>全本 · 691 段</button>
          <button type="button" aria-pressed={scope === "study"} onClick={() => setView({ ...view, scope: "study" })}>精读 · 161 节</button>
        </div>
        <div className="ink-choices" role="group" aria-label="统计口径">
          <button type="button" aria-pressed={metric === "total"} onClick={() => setView({ ...view, metric: "total" })}>出现次数</button>
          <button type="button" aria-pressed={metric === "sections"} onClick={() => setView({ ...view, metric: "sections" })}>
            {scope === "full" ? "出现段数" : "出现节数"}
          </button>
        </div>
        <div className="ink-choices" role="group" aria-label="显示高频词数量">
          <span>前</span>
          {WORD_COUNTS.map((n) => (
            <button key={n} type="button" onClick={() => setView({ ...view, maxWords: n })} aria-pressed={maxWords === n}>{n}</button>
          ))}
          <span>项</span>
        </div>
      </div>
      <p className="heat-key" role="status">
        {scope === "full" ? "全本" : "精读"}按{unit}数排列。仅计连续原字，简繁合计，不含异文与译注。
        每行墨色按本词在各篇的最高值分深浅，留白为零。点词目查原段。
      </p>
      <div className="heat-jump ink-choices" role="group" aria-label="横移至篇组">
        <small>横移至</small>
        <button type="button" onClick={() => jump(0)}>内篇</button>
        <button type="button" onClick={() => jump(7)}>外篇</button>
        <button type="button" onClick={() => jump(22)}>杂篇</button>
      </div>
      <div className="heat-scroll" id="heat-scroll" {...region} tabIndex={0} role="region" aria-label="词频分布热图">
        <table>
          <caption className="sr-only">《庄子》{scope === "full" ? "全本" : "精读"}三十三篇中的出现{unit}数</caption>
          <thead>
            <tr>
              <th scope="col">词目</th><th scope="col">总{unit}数</th>
              {chapters.map((ch) => (
                <th key={ch} scope="col"><span>{ch}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map((w) => {
              const max = Math.max(...w.cells, 1);
              return (
                <tr key={w.word}>
                  <th scope="row"><Link href={frequencyHref(w.word, scope)} prefetch={false}>{w.word}</Link></th>
                  <td>{w.count}</td>
                  {w.cells.map((val, i) => {
                    if (val === 0) return <td key={i} />;
                    const intensity = val / max;
                    return (
                      <td
                        key={i}
                        data-hi={intensity > 0.5 ? "" : undefined}
                        style={{ "--i": `${Math.round(intensity > .5 ? 62 + intensity * 38 : 6 + intensity * 45)}%` } as React.CSSProperties}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
