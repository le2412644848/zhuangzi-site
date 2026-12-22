import { describe, expect, it, vi } from "vitest";

import { readingTopics } from "@/app/reading-path/chapter-map";
import { levels, minutes, todayPlan } from "@/app/reading-path/plan";
import { stories } from "@/app/reading-routes/stories";
import { concepts } from "@/data/concepts";
import edition from "@/data/edition.json";
import { chapterTitles } from "@/lib/chapter-lookup";
import { chapterOf, validSelection } from "@/lib/desk";
import { passageHref } from "@/lib/passage-number";
import { locateText, readingText } from "@/lib/reading-text";

vi.mock("server-only", () => ({}));

const topics = readingTopics();
const texts = new Map(edition.flatMap((c) => c.paragraphs.map((p) => [p.id, p.text] as const)));

describe("今日如何读庄子", () => {
  it("短读的原句和下文在同一段连续，字形、标点及链接都取全本", () => {
    for (const topic of topics) for (const [level, course] of topic.courses.entries()) {
      const { lines, links } = todayPlan(topic, 3, level, chapterTitles, null);
      const { id } = course.short;
      const source = texts.get(id)!;
      expect(lines).toHaveLength(2);
      const excerpt = lines!.map((line) => line.raw).join("");
      expect(source, id).toContain(excerpt);
      expect(excerpt.match(/「/g)?.length ?? 0, id).toBe(excerpt.match(/」/g)?.length ?? 0);
      for (const line of lines!) {
        expect(line.text).toBe(readingText(line.raw));
        expect(locateText(source, line.text)).not.toBeNull();
      }
      expect(links[0]?.href).toBe(passageHref(chapterOf(id), id, lines![0]!.text));
    }
  });

  it("改变任一条件会改变阅读入口，不只改题签；每个段号、字词、问读幕次和概念有效", () => {
    const entries = new Set<string>();
    for (const topic of topics) for (const level of levels.keys()) for (const time of minutes) {
      const plan = todayPlan(topic, time, level, chapterTitles, null);
      const links = [...plan.links, ...(plan.gloss ? [plan.gloss] : [])];
      for (const link of links) {
        const { pathname, searchParams, hash } = new URL(link.href, "https://example.org");
        if (pathname === "/desk/") {
          const ids = searchParams.get("p")!.split(",");
          expect(validSelection(ids, 2)).toBe(true);
          expect(new Set(ids.map(chapterOf)).size).toBeGreaterThan(1);
        } else if (pathname.startsWith("/reading-routes/")) {
          const story = stories[pathname.split("/")[2]!]!;
          expect(story).toBeDefined();
          if (hash) expect(story.scenes.some((scene) => `#${scene.slug}` === hash)).toBe(true);
        } else if (pathname.startsWith("/concepts/")) {
          expect(concepts.some((c) => pathname === `/concepts/${c.id}/`)).toBe(true);
        } else {
          const id = hash.slice("#passage-".length);
          expect(pathname).toBe(`/chapters/${chapterOf(id)}/text/`);
          expect(texts.has(id), link.href).toBe(true);
          expect(searchParams.has("read")).toBe(false);
          const word = searchParams.get("find");
          if (word) expect(locateText(texts.get(id)!, word), link.href).not.toBeNull();
        }
      }
      entries.add(links.map((link) => link.href).join("|"));
    }
    expect(entries.size).toBe(topics.length * levels.length * minutes.length);
  });

  it("不限时间优先续读真实书签，无记录时给出可直接读的寓言", () => {
    const group = topics[0]!;
    const chapter = "02-qiwu-lun";
    const href = `/chapters/${chapter}/`;
    const plan = todayPlan(group, 0, 0, chapterTitles, { chapter, label: "精读第3节", href });
    expect(plan.links[0]?.href).toBe(href);
    expect(plan.title).toBe("《齐物论》精读第3节");
    expect(todayPlan(group, 0, 0, chapterTitles, null).links[0]?.href)
      .toBe("/chapters/03-yangsheng-zhu/text/#passage-03-yangsheng-zhu-t2");
  });
});
