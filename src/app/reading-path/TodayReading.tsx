"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { cachePictures } from "@/lib/prefetch";
import { type ReadingLink, readingLink, restoreReadingLink } from "@/lib/reading-return";
import { useResume } from "@/lib/use-resume";

import type { Topic } from "./chapter-map";
import { levels, minutes, planImages, todayPlan } from "./plan";

export default function TodayReading({ topics, titles }: { topics: Topic[]; titles: Record<string, string> }) {
  const [choices, setChoices] = useState([1, 0, 0]);
  const [point, setPoint] = useState<ReadingLink>();
  const slip = useRef<HTMLElement>(null);
  const resume = useResume();
  const groups = [
    { name: "有多久", labels: minutes.map((m) => m ? `${m} 分钟` : "不限") },
    { name: "想读什么", labels: topics.map((t) => t.label) },
    { name: "阅读基础", labels: levels },
  ];

  // 只跟随这条浏览历史；返回时恢复原来的选项，不建立读者画像。
  useEffect(() => {
    const prev = history.state?.today;
    if (!Array.isArray(prev) || prev.length !== 3 || !prev.every(Number.isInteger) ||
        minutes[prev[0]] === undefined || !topics[prev[1]] || !levels[prev[2]]) return;
    const frame = requestAnimationFrame(() => {
      setChoices(prev);
      setPoint(history.state?.todayReturn);
    });
    return () => cancelAnimationFrame(frame);
  }, [topics]);

  useEffect(() => restoreReadingLink(slip.current, point), [point]);

  // 切换读法不依赖联网。仅在空闲时补齐这页会用到的本地小景，不预取篇章。
  useEffect(() => cachePictures(planImages(topics, resume?.chapter)), [topics, resume?.chapter]);

  const select = (group: number, value: number) => {
    const next = choices.map((old, i) => i === group ? value : old);
    setChoices(next);
    history.replaceState({ ...history.state, today: next, todayReturn: null }, "");
  };
  const time = minutes[choices[0]!]!;
  const topic = topics[choices[1]!]!;
  const plan = todayPlan(topic, time, choices[2]!, titles, resume);

  return (
    <>
      {resume && time !== 0 && <Link className="today-resume" prefetch={false} href={resume.href}>
        <span>上次读到《{titles[resume.chapter]}》{resume.label}</span>继续阅读 →
      </Link>}
      <div className="today-spread">
        <section className="today-choices" aria-label="选择今天的读法">
          {groups.map(({ name, labels }, group) => (
            <fieldset key={name}>
              <legend>{name}</legend>
              <div>
                {labels.map((label, index) => (
                  <label key={label}>
                    <input type="radio" name={`choice-${group}`} value={index} className="sr-only"
                      checked={choices[group] === index} onChange={() => select(group, index)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </section>
        <p className="sr-only" role="status">{plan.mode} · {plan.title}</p>

        <article key={choices.join("-")} ref={slip} className="today-slip" aria-labelledby="today-title"
          onClickCapture={(e) => {
            const todayReturn = readingLink(e);
            if (todayReturn) history.replaceState({ ...history.state, today: choices, todayReturn }, "");
          }}>
          <header>
            <div>
              <small>{time ? `约 ${time} 分钟` : "不限时间"} · {topic.label}</small>
              <h2 id="today-title">{plan.title}</h2>
              <p>{plan.mode}</p>
            </div>
            <Image src={plan.image} width={360} height={203} className="chapter-painting" alt="" />
          </header>
          {plan.lines?.map(({ raw, text }, i) => (
            <blockquote key={i}><small>{i ? "下文" : "原句"}</small><span data-source-text={raw}>{text}</span></blockquote>
          ))}
          <p className="today-guide">{plan.guide}</p>
          {plan.gloss && <aside>
            <Link prefetch={false} href={plan.gloss.href}>读到「{plan.gloss.term}」 ↗</Link>
            <p>{plan.gloss.text}</p>
          </aside>}
          <footer>
            {plan.links.map((link) => (
              <Link key={link.href} href={link.href} prefetch={false}>{link.text} →</Link>
            ))}
          </footer>
        </article>
      </div>
      <p className="today-fine">选读不移动通读书签。时间供参考，读法由本站编选，不调用外部服务。</p>
    </>
  );
}
