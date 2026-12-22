/**
 * 搜索的两条数据路径必须给出同样的结果：
 *   A. 精简索引 public/data/search-index.json（生产默认，scripts/gen-lazy-data.mjs 生成）
 *   B. 同一索引的哈希模块（静态 JSON 取不到时的回退）
 * 两者均与全量篇章数据核对。
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { chapters } from "@/data/chapters";
import { locateText } from "@/lib/reading-text";
import { fullToItems, matchItems, type SlimChapter, slimToItems } from "@/lib/search";
import { relatedByConcept } from "@/lib/study-index";

/** 与 scripts/gen-lazy-data.mjs 中 searchIndex 的构建保持一致 */
const slim: SlimChapter[] = chapters.map((ch) => ({
  id: ch.id,
  title: ch.title,
  category: ch.category,
  passages: ch.passages.map((p) => ({
    id: p.id,
    o: p.original,
    t: p.translation,
    ...(p.concepts?.length ? { c: p.concepts } : {}),
  })),
}));

const QUERIES = [
  "逍遥",
  "北冥有鱼",
  "庖丁解牛",
  "庄周梦为胡蝶",
  "天地与我并生",
  "道",
  "无用之用",
  "子非鱼，安知鱼之乐",
  "相濡以沫",
  "不存在的词组甲乙丙",
];

/** 结果卡片与筛选实际用到的字段：排序（数组顺序 + score）、定位（篇 / 节）、片段来源（原文 / 译文） */
const visible = (items: ReturnType<typeof matchItems>) =>
  items.map((r) => ({
    chapterId: r.item.chapterId,
    chapterTitle: r.item.chapterTitle,
    chapterCategory: r.item.chapterCategory,
    passageId: r.item.passageId,
    concepts: r.item.concepts,
    score: r.score,
    matchField: r.matchField,
    matchText: r.matchText,
    original: r.item.original,
    translation: r.item.translation,
  }));

describe("搜索：精简索引与篇章数据一致", () => {
  const slimItems = slimToItems(slim);
  const fullItems = fullToItems(chapters);

  it("两条路径的条目数相同", () => {
    expect(slimItems.length).toBe(fullItems.length);
    expect(slimItems.length).toBeGreaterThan(100);
  });

  it.each(QUERIES)("查询「%s」排序、定位与片段一致", (q) => {
    expect(visible(matchItems(slimItems, q))).toEqual(visible(matchItems(fullItems, q)));
  });

  it("代表性查询确有命中（防止两边同时为空而假通过）", () => {
    expect(matchItems(slimItems, "逍遥").length).toBeGreaterThan(0);
    expect(matchItems(slimItems, "北冥有鱼")[0]?.item.passageId).toBe("01-xiaoyao-you-1");
  });

  it("已生成的 search-index.json 与当前篇章数据同步", () => {
    const file = join(process.cwd(), "public", "data", "search-index.json");
    if (!existsSync(file)) return; // 构建产物，未构建时跳过
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(slim);
  });

  it("互证只引用本节真实标注的概念，原文按字截取，不拆开扩展区汉字", () => {
    const map = relatedByConcept(slim);
    const excerpts = new Set<string>();
    for (const [tag, related] of map) {
      for (const item of related) {
        const passage = fullItems.find((p) => p.passageId === item.passageId)!;
        expect(passage.concepts).toContain(tag);
        expect(passage.original).toContain(item.original);
        expect(locateText(passage.original, item.original), item.passageId).not.toBeNull();
        expect(item.original.isWellFormed()).toBe(true);
        excerpts.add(item.passageId);
      }
    }
    expect(excerpts.size).toBe(fullItems.length);
    expect(map.has("qiwulun")).toBe(false);
  });
});

describe("搜索：索引加载路径", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("索引可取时只用精简索引", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(slim), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { search } = await import("@/lib/search");
    const r = await search("北冥有鱼", { scope: "study" });
    expect(fetchMock).toHaveBeenCalledWith("/data/search-index.json");
    expect(r[0]?.chapterId).toBe("01-xiaoyao-you");
  });

  it("检索与跨篇互证共用一次请求，互证不指回本篇、不重复列同段", async () => {
    const fetchMock = vi.fn(async () => Response.json(slim));
    vi.stubGlobal("fetch", fetchMock);
    const { relatedPassages } = await import("@/lib/study-index");
    const { search } = await import("@/lib/search");
    const [rows] = await Promise.all([relatedPassages("02-qiwu-lun", 12), search("庄周", { scope: "study" })]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(12);
    expect(rows.some((r) => r.chapterId === "02-qiwu-lun")).toBe(false);
    expect(new Set(rows.map((p) => p.passageId)).size).toBe(12);
  });

  it.each([
    ["网络错误（离线）", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["404", async () => new Response("not found", { status: 404 })],
    ["返回的不是 JSON", async () => new Response("<html>", { status: 200 })],
    ["只返回部分篇目", async () => Response.json(slim.slice(3))],
    ["一篇缺节", async () => Response.json(slim.map((ch, i) => i ? ch : { ...ch, passages: ch.passages.slice(0, 1) }))],
    ["总数一致但篇名路径已过期", async () => Response.json(slim.map((ch, i) => i ? ch : {
      ...ch, id: "01-old", passages: ch.passages.map((p, j) => ({ ...p, id: `01-old-${j + 1}` })),
    }))],
  ])("索引%s时回退到独立模块并给出相同结果", async (_name, impl) => {
    vi.stubGlobal("fetch", vi.fn(impl));
    const { search } = await import("@/lib/search");
    const r = await search("北冥有鱼", { scope: "study" });
    const expected = visible(matchItems(fullToItems(chapters), "北冥有鱼")).slice(0, 50);
    expect(r.length).toBeGreaterThan(0);
    expect(r.map((x) => [x.chapterId, x.passageId, x.score, x.original, x.translation])).toEqual(
      expected.map((x) => [x.chapterId, x.passageId, x.score, x.original, x.translation])
    );
  });
});
