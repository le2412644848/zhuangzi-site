import { chapterOf, deskHref } from "@/lib/desk";
import { passageHref, passageLabel } from "@/lib/passage-number";
import type { useResume } from "@/lib/use-resume";

import type { Topic } from "./chapter-map";

export const minutes = [3, 10, 20, 40, 0] as const;
export const levels = ["初读", "再读", "深研"] as const;
type Minutes = typeof minutes[number];

interface ReadingPlan {
  mode: string;
  title: string;
  image: string;
  guide: string;
  lines?: { raw: string; text: string }[];
  gloss?: { term: string; text: string; href: string };
  links: { text: string; href: string }[];
}

function image(id: string) {
  return `/ink/chapters/${id.slice(0, 2)}.avif`;
}

export function planImages(topics: Topic[], resumeChapter?: string) {
  const images = new Set<string>();
  for (const { route, courses } of topics) {
    images.add(route.image);
    for (const { short, focus } of courses) {
      images.add(image(short.id));
      images.add(image(focus));
    }
  }
  if (resumeChapter) images.add(image(resumeChapter));
  return images;
}

export function todayPlan(topic: Topic, time: Minutes, level: number, titles: Record<string, string>,
  resume: ReturnType<typeof useResume>): ReadingPlan {
  const course = topic.courses[level]!;
  const { short, tale, start, end, focus, word, gloss, concept, idea, size, question } = course;
  const compare = course.compare.map(([id]) => id);
  const { route } = topic;
  const chapter = chapterOf(focus);
  const title = `《${titles[chapter]}》`;
  const location = (id: string) => `《${titles[chapterOf(id)]}》${passageLabel(chapterOf(id), id)}`;
  const taleStart = passageHref(chapter, `${chapter}-t${start}`);
  const group = [focus, ...compare];
  const parallel = { text: `${group.length === 2 ? "两" : "三"}段对读`, href: deskHref(group) };
  const ideaLink = { text: `查概念 · ${idea}`, href: `/concepts/${concept}/` };
  const scene = route.scenes[level]!;
  const entry = { text: `从「${scene.title}」读起`, href: `${route.path}#${scene.slug}` };

  switch (time) {
    case 3:
      return {
        mode: "多读一句", title: location(short.id), image: image(short.id),
        guide: short.question, lines: short.lines,
        links: [{ text: "回原段看上下文", href: passageHref(chapterOf(short.id), short.id, short.lines[0]!.text) }],
      };
    case 10:
      return {
        mode: `${title}全本第${start}${start === end ? "" : `至${end}`}段`,
        title: tale, image: image(chapter), guide: course.prompt,
        gloss: { term: word, text: gloss, href: passageHref(chapter, focus, word) },
        links: [{ text: "读这则寓言", href: taleStart }, ideaLink],
      };
    case 20:
      return {
        mode: `一问 · 多篇　${levels[level]}从「${scene.title}」切入`,
        title: route.title, image: route.image, guide: route.description,
        links: [entry, { text: "从卷首通览", href: route.path },
          { text: location(scene.id), href: passageHref(chapterOf(scene.id), scene.id) }],
      };
    case 40:
      return {
        mode: "读一篇 · 对读原段", title: `${title}全本 · ${size} 段`, image: image(chapter),
        guide: `先通读本篇，再把「${word}」与${compare.map((id) => `《${titles[chapterOf(id)]}》`).join("、")}放在一起读。${question}`,
        links: [{ text: "从第一段读起", href: passageHref(chapter, `${chapter}-t1`) }, parallel, ideaLink],
      };
    case 0:
      return {
        mode: resume ? "接上次的书签" : "从故事读到问读",
        title: resume ? `《${titles[resume.chapter]}》${resume.label}` : `从「${tale}」开始`,
        image: image(resume?.chapter ?? chapter),
        guide: `${resume ? `想换一卷，也可从「${tale}」读起。` : `先看${title}里的「${word}」。`}再读「${scene.title}」，想一想：${route.title}`,
        links: [
          ...(resume ? [{ text: "继续阅读", href: resume.href }] : []),
          { text: `读「${tale}」`, href: taleStart }, entry, parallel,
        ],
      };
  }
}
