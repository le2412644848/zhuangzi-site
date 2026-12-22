import { describe, expect, it, vi } from "vitest";

import { conceptBlocks } from "@/app/concepts/[id]/blocks";
import { deskGuides } from "@/app/desk/guides";
import { deskPhrases } from "@/app/desk/phrases";
import { readingTopics } from "@/app/reading-path/chapter-map";
import { chaptersMeta } from "@/data/chapters/metadata";
import { concepts } from "@/data/concepts";
import { fables } from "@/data/fables.json";
import { pairings } from "@/data/pairings";
import { quotes } from "@/data/quotes.json";
import { catalogMatches } from "@/lib/catalog-search";
import { concordanceWords, heatmapRows } from "@/lib/concordance-data";
import { deskKey, validSelection } from "@/lib/desk";
import { distribution, prepareCorpus } from "@/lib/frequency";
import { passageHref, passageLabel } from "@/lib/passage-number";
import { locateText } from "@/lib/reading-text";
import { loadPassages, search } from "@/lib/search";

vi.mock("server-only", () => ({}));

describe("南华会通：原文与编辑索引不混算", () => {
  it("全部篇名、概念可直接打开；题名和释义不冒充引文", async () => {
    for (const chapter of chaptersMeta) {
      expect(catalogMatches(`《庄子·${chapter.title}》`)[0]?.href)
        .toBe(passageHref(chapter.id, `${chapter.id}-t1`));
    }
    for (const concept of concepts) {
      expect(catalogMatches(concept.name).some((item) => item.href === `/concepts/${concept.id}/`)).toBe(true);
    }
    expect(catalogMatches("《齊物論》")[0]?.kind).toBe("篇名");
    expect(catalogMatches("有用与无用").map((r) => r.kind))
      .toEqual(expect.arrayContaining(["问读", "寓言", "名句", "概念", "对读"]));
    expect(catalogMatches("为什么庄子妻子死了还鼓盆而歌？").some((r) => r.id === "route-gupen")).toBe(true);
    expect(catalogMatches("庄子是否主张无为？").some((r) => r.id === "concept-wuwei")).toBe(true);
    expect(catalogMatches("为什么越努力，反而越累？")[0]?.kind).toBe("对读");
    expect(await search("有用与无用")).toEqual([]);
    expect(await search("齐物论")).toEqual([]);
  });

  it("名句和典故一律标出真实读本；同段题名不计作一次字面命中", async () => {
    for (const row of [...quotes, ...fables]) {
      const result = catalogMatches("name" in row ? row.name : row.text).find((r) => r.id === row.id);
      expect(result?.href).toBe(passageHref(row.chapterId, row.passageId, "anchor" in row ? row.anchor : row.text));
      expect(result?.detail).toContain(passageLabel(row.chapterId, row.passageId));
    }
    const rows = await search("莊周夢蝶");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.matchField === "allusion" && !r.occurrences)).toBe(true);
    expect((await search("仁义存焉", { scope: "full" }))[0]?.occurrences).toBe(0);
  });

  it("对读题签逐句取自所标的全本段落", async () => {
    const texts = new Map((await loadPassages("full")).map((p) => [p.passageId, p.original]));
    for (const group of pairings) {
      expect(validSelection(group.lines.map((l) => l.id), 2)).toBe(true);
      for (const { id, quote } of group.lines) expect(texts.get(id), id).toContain(quote);
    }
  });

  it("从概念并卷，换序后仍对准每个原段链接中的引句；今日对读也不退回段首", async () => {
    const guides = deskGuides();
    const texts = new Map((await loadPassages("full")).map((p) => [p.passageId, p.original]));
    for (const concept of concepts) {
      const html = conceptBlocks(concept).body!;
      const ids = html.match(/href="\/desk\/\?p=([^"]+)"/)?.[1]?.split(",");
      if (!ids) continue;
      const links = [...html.matchAll(/class="concept-example" href="[^"]+\?find=([^#]+)#passage-([^"]+)"/g)];
      expect(links.map((match) => match[2])).toEqual(ids);
      const guide = guides[deskKey([...ids].reverse())]!;
      for (const [, phrase, id] of links) {
        const quote = guide.quotes[id!]!;
        expect(quote, concept.name).toBe(decodeURIComponent(phrase!));
        expect(texts.get(id!), id).toContain(quote);
      }
    }
    for (const topic of readingTopics()) for (const { focus, word, compare } of topic.courses) {
      const ids = [focus, ...compare.map(([id]) => id)];
      const { quotes } = guides[deskKey(ids)]!;
      for (const id of ids) expect(texts.get(id), id).toContain(quotes[id]!);
      expect(quotes[focus], focus).toContain(word);
      for (const [id, anchor] of compare) expect(quotes[id], id).toContain(anchor);
    }
  });

  it("对读的摘句能在两种原段中直接划定，旧录删节两端不合为一句", async () => {
    for (const row of [...await loadPassages("study"), ...await loadPassages("full")]) {
      const lines = deskPhrases(row.original);
      expect(lines.length, row.passageId).toBeGreaterThan(0);
      for (const line of lines) {
        expect(line).not.toMatch(/…|\.{3}/);
        expect(row.original.slice(...locateText(row.original, line)!)).toBe(line);
      }
    }
  });

  it("不把跨标点、删节或通检结果计入连续字次；同段重叠起字分别计数", () => {
    const corpus = prepareCorpus([
      { chapterId: "a", passageId: "a-1", original: "無爲，無為；无，为。无…为" },
      { chapterId: "a", passageId: "a-2", original: "无为，道道道。胡蝶，蝴蝶。" },
    ]);
    const rows = distribution(corpus, "无为");
    expect(rows.total).toBe(3);
    expect(rows.chapters.get("a")).toEqual({ count: 3, sections: 2 });
    expect(distribution(corpus, "道道").total).toBe(2);
    expect(distribution(corpus, "蝴蝶").total).toBe(1);
    const text = "樠胡蝶，蝴蝶。";
    expect(text.slice(...locateText(text, "蝴蝶")!)).toBe("蝴蝶");
  });

  it.each(["full", "study"] as const)("词表、两种热图与逐篇检索口径一致：%s", async (scope) => {
    const words = concordanceWords(scope);
    const matrix = heatmapRows(scope);
    expect(words).toHaveLength(193);
    const probes = scope === "full" ? [["道", 359, 201], ["天", 673, 324], ["無為", 70, 39], ["游", 111, 83]] as const :
      [["道", 62, 39], ["天", 162, 74], ["無為", 19, 10], ["游", 37, 26]] as const;
    for (const [term, total, sections] of probes) {
      const word = term === "無為" ? "无为" : term;
      const direct = (await search(term, { scope, limit: Infinity })).filter((hit) => hit.occurrences > 0);
      expect(direct).toHaveLength(sections);
      expect(direct.reduce((n, hit) => n + hit.occurrences, 0)).toBe(total);
      expect(words.find((entry) => entry.word === word)).toMatchObject({
        total, sections, chapters: new Set(direct.map((row) => row.chapterId)).size,
      });
      const row = matrix.find((entry) => entry.word === word)!;
      for (const [i, ch] of chaptersMeta.entries()) {
        const group = direct.filter((p) => p.chapterId === ch.id);
        expect(row.total[i]).toBe(group.reduce((n, r) => n + r.occurrences, 0));
        expect(row.sections[i]).toBe(group.length);
      }
    }
    for (const entry of matrix) {
      expect(words.find((w) => w.word === entry.word)).toMatchObject({
        total: entry.total.reduce((a, b) => a + b), sections: entry.sections.reduce((a, b) => a + b),
      });
    }
  });

  it("无精读标签也能查到全本；无字面用例明确说明，原有精读关联不丢", () => {
    const body = (id: string) => conceptBlocks(concepts.find((c) => c.id === id)!).body!;
    expect(body("tianlai")).toContain("2 次 · 2 段 · 1 篇");
    expect(body("qi")).toContain("46 次 · 39 段 · 18 篇");
    expect(body("you")).toContain("111 次 · 83 段 · 28 篇");
    expect(body("qiwu")).toContain("正文未连用「齐物」");
    const dao = body("dao");
    expect(dao).toContain("359 次 · 201 段 · 31 篇");
    expect(dao).toContain("编辑关联 · 精读 102 节");
    expect(dao.match(/#passage-[\w-]+-\d+"/g)).toHaveLength(102);
  });
});
