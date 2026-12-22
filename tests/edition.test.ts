import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { chapterSlips } from "@/app/chapters/[id]/text/slips";
import { sceneTarget } from "@/app/chapters/illustrations";
import { excerpt } from "@/app/reading-routes/[id]/blocks";
import { stories } from "@/app/reading-routes/stories";
import { chapters } from "@/data/chapters";
import { words } from "@/data/concordance.json";
import edition from "@/data/edition.json";
import { fables } from "@/data/fables.json";
import { innerReadings } from "@/data/inner";
import { quotes } from "@/data/quotes.json";
import { conceptMap } from "@/data/related.json";
import { loadChapterNotes } from "@/lib/chapter-notes";
import { getEdition } from "@/lib/edition";
import { inkOffsets } from "@/lib/ink-ranges";
import { inquiries } from "@/lib/inquiries";
import { getPassageKaojuFangMap, getPassageKaojuMap } from "@/lib/kaoju";
import { findKaoju, normalizeTerm } from "@/lib/kaoju-utils";
import { chapterParallels } from "@/lib/parallels";
import { passageHref } from "@/lib/passage-number";
import { locateText, readingText } from "@/lib/reading-text";
import { traditionalDisplay } from "@/lib/script-display";
import { loadSlips } from "@/lib/word-slips";

vi.mock("server-only", () => ({}));

const clean = (s: string) => s.replace(/…+/g, "\0").replace(/[\p{P}\s]/gu, "");
const selected = new Map(chapters.flatMap((c) => c.passages.map((p) => [p.id, p.original] as const)));
const base = new Map(edition.flatMap((c) => c.paragraphs.map((p) => [p.id, readingText(p.text)] as const)));

describe("正本：底本及定位", () => {
  it("逐篇拼回独立提取的修订版正文，不混入异文提示，保留括号和扩展区字", () => {
    const raw = edition.map((ch) => `${ch.revision}:${ch.paragraphs.map((p) => p.text).join("")}`).join("\n");
    expect(createHash("sha256").update(raw).digest("hex")).toBe("1d51554c8dcdce863f171a033467aa795ba262cee8815e23ae4a617f2a1fb6ef");
    expect(base.size).toBe(691);
    expect(edition.flatMap((ch) => ch.paragraphs.flatMap((p) => p.variants ?? []))).toHaveLength(498);
    expect([...base.keys()].some((id) => selected.has(id))).toBe(false);
    expect([...selected.values()].filter((s) => s.includes("…"))).toHaveLength(28);
  });

  it("名句和寓言指向各自读本中的连续证文，不用译文或节述补足", () => {
    expect(quotes).toHaveLength(44);
    expect(fables).toHaveLength(43);
    for (const row of [...quotes, ...fables]) {
      const { chapterId, passageId } = row;
      const corpus = base.has(passageId) ? base : selected;
      expect(passageId.startsWith(`${chapterId}-`)).toBe(true);
      expect(clean(corpus.get(passageId) ?? ""), row.id).toContain(clean("anchor" in row ? row.anchor : row.text));
      expect(passageHref(chapterId, passageId)).toBe(`/chapters/${chapterId}/${corpus === base ? "text/" : ""}#passage-${passageId}`);
    }
    expect(quotes.find((q) => q.id === "q020")?.passageId).toBe("02-qiwu-lun-t17");
    expect(fables.find((f) => f.name === "相濡以沫")?.passageId).toBe("06-dazong-shi-3");
    expect(fables.find((f) => f.name === "浑沌之死")?.passageId).toBe("07-yingdi-wang-7");
    expect(fables.find((f) => f.name === "泽雉")?.passageId).toBe("03-yangsheng-zhu-6");
  });

  it("内七篇逐段有译读，目录能开到相应词笺，繁简两向都能恢复试译圈点", () => {
    const inner = chapters.filter((c) => c.category === "内篇");
    expect(Object.keys(innerReadings).sort()).toEqual(inner.map((ch) => ch.id));
    for (const { id } of inner) {
      const { entries, studies, readings } = chapterSlips(id)!;
      const { paragraphs } = getEdition(id);
      const { paragraph, phrase } = innerReadings[id]!;
      const landing = paragraphs[paragraph - 1]!;
      const pos = landing.display.indexOf(phrase);
      expect(pos, id).toBeGreaterThanOrEqual(0);
      const at = [...landing.display.slice(0, pos)].length;
      expect(entries[landing.id]!.some((w) => w.start < at + [...phrase].length && w.end > at), phrase).toBe(true);
      for (const p of paragraphs) {
        const words = entries[p.id]!;
        expect(words.some((w) => w.compare), p.id).toBe(true);
        const sounds = readings[p.id]!.split(" ");
        for (const w of words) {
          expect([...p.source].slice(w.start, w.end).join(""), p.id).toBe(w.raw[1]);
          expect([...p.display].slice(w.start, w.end).join(""), p.id).toBe(w.display[1]);
          expect(sounds.slice(w.start, w.end).join(" "), p.id).toBe(w.sound);
          if (w.alternate) expect(w.basis, `${p.id} ${w.raw[1]}`).toBeDefined();
          const term = w.display[1]!;
          if ([...term].length === 1 || p.display.indexOf(term) !== p.display.lastIndexOf(term)) {
            expect(w.chen ?? w.fang, `${p.id} ${term}`).toBeUndefined();
          }
        }
        const { text, turn } = studies[p.id]!;
        expect(turn, p.id).toBeTruthy();
        const trad = traditionalDisplay(text, true);
        expect(inkOffsets(trad, { text, translation: true, start: 0 }), p.id).toEqual([0, trad.length]);
        expect(inkOffsets(text, { text: trad, translation: true, start: 0 }), p.id).toEqual([0, text.length]);
      }
    }
    expect(chapterSlips("08-pianmu")).toBeNull();
  });

  it("随文对读在底本和简化字中都能准确标亮原句；跨篇回到全本，同篇不跳页", () => {
    const byTitle = new Map(chapters.map((ch) => [ch.title, getEdition(ch.id).paragraphs]));
    for (const id of Object.keys(innerReadings)) {
      for (const { compare } of Object.values(chapterSlips(id)!.entries).flat()) {
        if (!compare) continue;
        const { title, number, display, source, href } = compare;
        const target = byTitle.get(title)![number - 1]!;
        const dest = target.id.slice(0, target.id.lastIndexOf("-"));
        expect(href).toBe(dest === id ? null : passageHref(dest, target.id, display));
        expect(target.source.slice(...locateText(target.source, display)!), target.id).toBe(source);
        expect(target.display.slice(...locateText(target.display, display)!), target.id).toBe(display);
      }
    }
  });

  it("三处心斋、两处坐忘各有所指，只有两句提问互相回指", () => {
    const xin = chapterSlips("04-renjian-shi")!.entries["04-renjian-shi-t9"]!.filter((w) => w.raw[1] === "心齋");
    const zuo = chapterSlips("06-dazong-shi")!.entries["06-dazong-shi-t29"]!.filter((w) => w.raw[1] === "坐忘");
    expect(xin.map((w) => w.basis?.[0])).toEqual([19, 20, 21]);
    expect(zuo.map((w) => w.basis?.[0])).toEqual([56, 57]);
    expect(xin.map((w) => w.compare?.href)).toEqual([null, passageHref("06-dazong-shi", "06-dazong-shi-t29", "何谓坐忘"), null]);
    expect(zuo[0]?.compare?.href).toBe(passageHref("04-renjian-shi", "04-renjian-shi-t9", "敢问心斋"));
    expect(zuo[1]?.compare?.source).toContain("吾喪我");
  });

  it("取笺与拼音共用请求，暂时离线或取到旧格式后可以重试", async () => {
    const src = "/chapters/04-renjian-shi/text/slips.json";
    const { entries, readings } = chapterSlips("04-renjian-shi")!;
    const request = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json({ entries })).mockResolvedValueOnce(Response.json({ entries, readings }));
    vi.stubGlobal("fetch", request);
    try {
      expect(await loadSlips(src)).toBeNull();
      expect(await loadSlips(src)).toBeNull();
      const [a, b] = await Promise.all([loadSlips(src), loadSlips(src)]);
      expect(a?.entries["04-renjian-shi-t9"]).toEqual(entries["04-renjian-shi-t9"]);
      expect(a).toBe(b);
      expect(request).toHaveBeenCalledTimes(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("两处「族」互指而不互套注文，「刃」「遟」保留底本异文", () => {
    const { entries, studies } = chapterSlips("03-yangsheng-zhu")!;
    expect(getEdition("03-yangsheng-zhu").paragraphs).toHaveLength(7);
    expect(chapters.find((c) => c.id === "03-yangsheng-zhu")?.passages).toHaveLength(8);
    expect(studies["03-yangsheng-zhu-t4"]!.text).toContain("目光为此停住，手也为此慢下来");
    expect(selected.get("03-yangsheng-zhu-4")).not.toContain("每至于族");
    const third = entries["03-yangsheng-zhu-t3"]!;
    const fourth = entries["03-yangsheng-zhu-t4"]!;
    const cook = third.find((w) => w.raw[1] === "族庖")!;
    const knot = fourth.find((w) => w.raw[1] === "族")!;
    expect(cook.compare).toMatchObject({ number: 4, source: "每至於族，吾見其難爲", href: null });
    expect(knot.compare).toMatchObject({ number: 3, source: "族庖月更刀，折也。", href: null });
    expect(knot.gloss).toContain("筋骨");
    expect(knot.basis?.[1]).toContain("交錯聚結爲族");
    expect(knot.chen ?? knot.fang).toBeUndefined();
    expect(fourth.filter((w) => w.variant).map((w) => [w.raw[1], w.variant])).toEqual([["刃", "刀"], ["遟", "遲"]]);
    expect(fourth.find((w) => w.raw[1] === "視爲止")?.compare?.href).toMatch(/#passage-19-dasheng-t6$/);
  });

  it("两种读本的 66 处题画均逐字截取自目标段", () => {
    for (const chapter of chapters) {
      const passages = getEdition(chapter.id).paragraphs.map(({ id, display }) => ({ id, original: display }));
      const study = sceneTarget(chapter);
      const full = sceneTarget({ ...chapter, passages }, true);
      expect(selected.get(study.id)).toContain(study.text);
      expect(base.get(full.id)).toContain(full.text);
    }
  });

  it("精读每节都有双向证文，既不跨省略号，也不拿检索别名或异文代替原字", () => {
    expect(selected.size).toBe(161);
    const originals = new Map(edition.flatMap((ch) => ch.paragraphs.map((p) => [p.id, p.text] as const)));
    for (const { id, passages } of chapters) {
      const links = chapterParallels(id);
      for (const p of passages) {
        const targets = links.get(p.id) ?? [];
        expect(targets.length, p.id).toBeGreaterThan(0);
        const offsets = targets.map(({ phrase }) => clean(p.original).indexOf(clean(phrase)));
        expect(offsets, p.id).toEqual([...offsets].sort((a, b) => a - b));
      }
      for (const [from, list] of links) {
        const destinations = new Set<string>();
        for (const { href, phrase } of list) {
          const to = href.split("#passage-")[1]!;
          expect(destinations.has(to), `${from} → ${to}`).toBe(false);
          destinations.add(to);
          expect(clean((selected.has(from) ? base : selected).get(to) ?? ""), href).toContain(clean(phrase));
          expect(links.get(to)?.map((l) => l.href)).toContain(passageHref(id, from, phrase));
          const traditional = originals.get(to) ?? traditionalDisplay(selected.get(to)!);
          expect(locateText(traditional, phrase), `切繁后无法高亮 ${href}`).not.toBeNull();
        }
      }
    }
  });

  it("合录与倒叙保留旧录次序，重复用语不误配到另一段", () => {
    const targets = (id: string, n: number) =>
      chapterParallels(id).get(`${id}-${n}`)?.map(({ href }) => href.split("-t").pop());
    expect(targets("29-daozhi", 2)).toEqual(["4", "16", "11"]);
    expect(targets("02-qiwu-lun", 6)).toEqual(["31"]);
    expect(targets("28-rangwang", 2)).toEqual(["2"]);
    expect(targets("20-shanmu", 1)).toEqual(["1", "2"]);
    expect(targets("20-shanmu", 2)).toEqual(["2"]);
  });

  it("问读在同段原文停笔与续读；每条手记独立，出处、篇次和原字可核", () => {
    expect(new Set(inquiries.map((q) => q.passageId))).toEqual(new Set([
      "20-shanmu-t2", "02-qiwu-lun-t31", "17-qiushui-t27", "06-dazong-shi-t7", "18-zhile-t6",
    ]));
    for (const q of inquiries) {
      const story = stories[q.id]!;
      const lines = [...story.scenes.flatMap((s) => s.lines), ...story.reply, ...story.coda.lines];
      const cited = lines.filter((line) => typeof line !== "string").map(excerpt);
      expect([...new Set(cited.map((c) => c.chapterId))], q.id).toEqual(q.chapters);
      for (const { id, raw, text } of cited) {
        const paragraph = edition.flatMap((c) => c.paragraphs).find((p) => p.id === id)!;
        expect(paragraph.text, id).toContain(raw);
        expect(base.get(id), id).toContain(text);
        for (const original of [paragraph.text, base.get(id)!]) {
          const range = locateText(original, text);
          expect(range, id).not.toBeNull();
          expect(clean(readingText(original.slice(...range!)))).toBe(clean(text));
        }
      }
    }
    expect(() => excerpt(["齐物论", 31, "庄周梦为蝴蝶"])).toThrow(/底本/);
    expect(() => excerpt(["齐物论", 30, "昔者莊周"])).toThrow(/底本/);
  });

  it("关联阅读和词频索引均能在对应篇目的精读原文中找到", () => {
    for (const p of Object.values(conceptMap).flat()) {
      expect(p.passageId.startsWith(`${p.chapterId}-`)).toBe(true);
      expect(clean(selected.get(p.passageId) ?? "")).toContain(clean(p.original));
    }
    for (const { word, occurrences } of words) {
      for (const p of occurrences) expect(selected.get(p.passageId)).toContain(word);
    }
  });

  it("随文训诂不借用他段释义，也不把单字或句中一词当作整句", () => {
    for (const chapter of chapters) {
      for (const map of [getPassageKaojuMap(chapter.id), getPassageKaojuFangMap(chapter.id)]) {
        for (const [pid, entries] of Object.entries(map)) {
          for (const e of entries) {
            const term = normalizeTerm(e.term);
            expect([...term].length).toBeGreaterThanOrEqual(2);
            expect(normalizeTerm(selected.get(pid)!)).toContain(term);
          }
        }
      }
    }
    const items = getPassageKaojuMap("20-shanmu")["20-shanmu-1"];
    expect(findKaoju(items, "竖子")).toBeTruthy();
    expect(findKaoju(items, "命竖子")).toBeNull();
    expect(findKaoju(items, "先生")).toBeNull();
    expect(findKaoju(items, "先生将何处")).toBeNull();
    expect(JSON.stringify(items)).not.toContain("指王季、文王");
  });

  it("按篇加载还原两家全部注文，旧缓存仍可读，错误引用不串注且可重试", async () => {
    const fetchNotes = vi.fn(async (url: string) => new Response(readFileSync(join(process.cwd(), "public", url), "utf8")));
    vi.stubGlobal("fetch", fetchNotes);
    try {
      const entry = getPassageKaojuMap("20-shanmu")["20-shanmu-1"]![0]!;
      fetchNotes.mockResolvedValueOnce(Response.json({ passages: { "legacy-1": { chen: [99], fang: [] } } }));
      expect(await loadChapterNotes("legacy")).toBeNull();
      fetchNotes.mockResolvedValueOnce(Response.json({ passages: { "legacy-1": { chen: [entry], fang: [] } } }));
      expect((await loadChapterNotes("legacy"))?.passages["legacy-1"]?.chen).toEqual([entry]);
      for (const { id, passages } of chapters) {
        const chen = getPassageKaojuMap(id);
        const fang = getPassageKaojuFangMap(id);
        const notes = await loadChapterNotes(id);
        for (const p of passages) {
          expect(notes?.passages[p.id], p.id).toEqual({ chen: chen[p.id], fang: fang[p.id] });
        }
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
