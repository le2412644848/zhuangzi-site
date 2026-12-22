import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { journalChapters, journalConcepts } from "@/app/report/catalog";
import { chaptersMeta } from "@/data/chapters/metadata";
import {
  decodeAndImportSyncCode,
  deleteDeskNote,
  encodeSyncCode,
  exportObsidianMarkdown,
  exportUserData,
  getAnnotation,
  getAnnotations,
  getBookmarks,
  getDeskNotes,
  getShareableAnnotationUrl,
  importUserData,
  parseSharedAnnotation,
  saveAnnotation,
  saveDeskNote,
  toggleBookmark,
} from "@/lib/annotations";
import { deskHref, deskKey, validSelection } from "@/lib/desk";
import { changeHighlight, getHighlights, INK_KEY } from "@/lib/highlights";
import { inkOffsets } from "@/lib/ink-ranges";
import { journalLeaves, journalYears } from "@/lib/reading-journal";
import {
  clearRecent,
  getAllProgress,
  getProgress,
  getReadingHistory,
  getReadingShelf,
  mergeReadingData,
  readingStreak,
  recordReading,
  saveProgress,
  setFinished,
} from "@/lib/reading-progress";

vi.mock("server-only", () => ({}));

const id = "20-shanmu";
const title = "山木";
const study = `${id}-1`;
const full = `${id}-t2`;
const catalog = journalChapters();
const concepts = journalConcepts();

function journal() {
  return journalLeaves(catalog, {
    notes: Object.values(getAnnotations()), bookmarks: getBookmarks(),
    visits: getReadingHistory(), progress: getAllProgress(),
  });
}

describe("书斋：浏览、续读、读毕与批注", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("window", Object.assign(new EventTarget(), { scrollY: 275 }));
    vi.stubGlobal("localStorage", {
      get length() { return store.size; },
      key: (i: number) => [...store.keys()][i] ?? null,
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 7, 23, 55));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("不把旧版 progress:100 当作读毕，三个状态均不受旧的 10/20 篇上限影响", () => {
    const old = { chapterId: id, chapterTitle: title, timestamp: Date.now() - 1 };
    store.set("zhuangzi-reading-history", JSON.stringify([{ ...old, progress: 100 }]));
    store.set("zhuangzi-reading-progress", JSON.stringify({ [id]: { ...old, passageId: study, scrollTop: 255 } }));
    expect(getReadingHistory()[0]?.chapterId).toBe(id);
    expect(getReadingShelf()[id]?.study?.completedAt).toBeUndefined();
    for (const ch of chaptersMeta) recordReading(ch.id, ch.title, true);
    expect(getReadingHistory()).toHaveLength(33);
    expect(getAllProgress()).toHaveLength(1);

    setFinished(id, title, false, true);
    for (const ch of chaptersMeta) saveProgress(ch.id, ch.title, `${ch.id}-t1`);
    saveProgress(id, title, full);
    saveProgress(id, title, "");
    clearRecent();
    expect(getReadingHistory()).toHaveLength(0);
    expect(getAllProgress()).toHaveLength(34);
    const row = getReadingShelf()[id];
    expect(row?.study).toMatchObject({ passageId: study, completedAt: Date.now() });
    expect(row?.full?.passageId).toBe(full);
    expect(row?.full?.completedAt).toBeUndefined();
  });

  it("旧同步码不能复活已撤的落印，空记录不能冲掉续读点", () => {
    saveProgress(id, title, full);
    setFinished(id, title, true, true);
    const previous = encodeSyncCode();
    vi.advanceTimersByTime(100);
    setFinished(id, title, true, false);
    decodeAndImportSyncCode(previous);
    mergeReadingData([], [{ ...getProgress(id, true), passageId: "", timestamp: Date.now() + 30 }]);
    expect(getProgress(id, true)?.passageId).toBe(full);
    expect(getProgress(id, true)?.completedAt).toBeUndefined();
  });

  it("按本地日历计连续研读：重读同段也算新的一天，两个版本同日只记一次", () => {
    saveProgress(id, title, full);
    vi.setSystemTime(new Date(2026, 2, 8, 0, 1));
    saveProgress(id, title, full);
    saveProgress(id, title, study);
    vi.setSystemTime(new Date(2026, 2, 9, 10));
    expect(readingStreak(getReadingShelf())).toBe(2);
    vi.setSystemTime(new Date(2026, 2, 10, 10));
    expect(readingStreak(getReadingShelf())).toBe(0);
  });

  it("备份与跨端码保留全本和旧精读的独立札记、旧稿、收藏和读毕状态", () => {
    recordReading(id, title, true);
    saveProgress(id, title, full);
    setFinished(id, title, true, true);
    saveAnnotation(id, study, "原批");
    saveAnnotation(id, full, "初见");
    saveAnnotation(id, full, "重读");
    saveAnnotation(id, full, "重读");
    toggleBookmark(id, full, title, "先生将何处？");
    const backup = exportUserData();
    const sync = encodeSyncCode();
    for (const restore of [() => importUserData(backup), () => decodeAndImportSyncCode(sync)]) {
      store.clear();
      restore();
      expect(getReadingHistory()[0]?.full).toBe(true);
      expect(getReadingShelf()[id]?.full?.completedAt).toBe(Date.now());
      expect(getBookmarks()[0]?.passageId).toBe(full);
      expect(getAnnotation(id, study)?.text).toBe("原批");
      expect(getAnnotation(id, full)).toMatchObject({ text: "重读", previous: [{ text: "初见" }] });
      const md = exportObsidianMarkdown(() => title);
      expect(md).toContain(`/chapters/${id}/text/#passage-${full}`);
      expect(md).toContain(`/chapters/${id}/#passage-${study}`);
      expect(md).toContain("初见");
    }
  });

  it("单稿分享不把文字放进请求，不携带旧稿，旧版链接仍可逐字还原", () => {
    const text = "我有 50% 的疑问：\n#答 & %20 + ？";
    saveAnnotation(id, full, "旧稿");
    saveAnnotation(id, full, text);
    Object.assign(window, { location: { origin: "https://example.com" } });
    const url = new URL(getShareableAnnotationUrl(id, full, text));
    expect(url.origin + url.pathname + url.search).toBe("https://example.com/annotations/");
    expect([...new URLSearchParams(url.hash.slice(1)).values()]).toEqual([id, full, text]);
    const expected = { chapterId: id, passageId: full, text };
    Object.assign(window, { location: url });
    expect(parseSharedAnnotation()).toEqual(expected);
    expect(parseSharedAnnotation(`?${url.hash.slice(1)}`)).toEqual(expected);
    expect(parseSharedAnnotation(`?ch=${id}&p=01-xiaoyao-you-1&a=x`)).toBeNull();
  });

  it("同段异稿先预览，按原日期保留两端分支；跨端码与备份反复合入不叠稿", () => {
    saveAnnotation(id, full, "同一起点");
    const common = exportUserData();
    vi.advanceTimersByTime(100);
    saveAnnotation(id, full, "电脑初读");
    const computer = exportUserData();
    store.clear();
    importUserData(common);
    vi.advanceTimersByTime(100);
    saveAnnotation(id, full, "手机重读");
    const phone = encodeSyncCode();
    const before = [...store];
    expect(importUserData(computer, true)).toMatchObject({ annotations: 1, conflicts: 1 });
    expect([...store]).toEqual(before);
    expect(importUserData(computer)).toMatchObject({ annotations: 1 });
    expect(importUserData(computer)).toMatchObject({ annotations: 0 });
    expect(decodeAndImportSyncCode(phone)).toMatchObject({ annotations: 0 });
    expect(getAnnotation(id, full)).toMatchObject({ text: "手机重读", previous: [{ text: "电脑初读" }, { text: "同一起点" }] });
    store.clear();
    importUserData(computer);
    expect(decodeAndImportSyncCode(phone, true)?.conflicts).toBe(1);
    expect(getAnnotation(id, full)?.text).toBe("电脑初读");
    decodeAndImportSyncCode(phone);
    expect(getAnnotation(id, full)?.text).toBe("手机重读");
    const latest = getAnnotation(id, full)!;
    importUserData(JSON.stringify({ annotations: { [`${id}::${full}`]: { ...latest, text: "同刻另稿" } } }));
    expect(getAnnotation(id, full)).toMatchObject({
      text: "手机重读", previous: [{ text: "同刻另稿" }, { text: "电脑初读" }, { text: "同一起点" }],
    });
  });

  it("对读：换序仍是同一札记，换段另记；各稿不混入段落手记或通读记录", () => {
    const first = "03-yangsheng-zhu-t4";
    const second = "19-dasheng-2";
    const group = [first, second];
    saveProgress(id, title, full);
    saveAnnotation(id, full, "单段眉批");
    const before = new Map(store);
    saveDeskNote(group, "此刻的我");
    vi.advanceTimersByTime(1000);
    const revised = saveDeskNote([second, first], "我又想起");
    expect(revised.previous?.map((v) => v.text)).toEqual(["此刻的我"]);
    expect(saveDeskNote(group, "我又想起")).toEqual(revised);
    expect(getDeskNotes()[deskKey(group)]).toEqual(revised);
    saveDeskNote([...group, full], "另一组");
    const md = exportObsidianMarkdown((ch) => ch);
    expect(md).toContain(deskHref([second, first]));
    expect(md).toContain("此刻的我");
    expect(Object.keys(getDeskNotes())).toHaveLength(2);
    deleteDeskNote(group);
    expect(Object.values(getDeskNotes()).map((n) => n.text)).toEqual(["另一组"]);
    for (const [key, value] of before) expect(store.get(key)).toBe(value);
  });

  it("对读：同刻保留本机稿，合入前预览无副作用，旧备份既可读也不会清空新札", () => {
    const group = [full, "03-yangsheng-zhu-t4", "19-dasheng-2"];
    const key = deskKey(group);
    saveDeskNote(group, "早稿");
    vi.advanceTimersByTime(1000);
    saveDeskNote(group, "甲稿");
    const json = exportUserData();
    const sync = encodeSyncCode();
    store.clear();
    saveDeskNote([...group].reverse(), "乙稿");
    const before = new Map(store);
    expect(importUserData(json, true)).toMatchObject({ comparisons: 1, conflicts: 1, merged: 1, added: 0 });
    expect(decodeAndImportSyncCode(sync, true)).toMatchObject({ comparisons: 1, conflicts: 1 });
    expect(store).toEqual(before);
    expect(decodeAndImportSyncCode(sync)).toMatchObject({ comparisons: 1, merged: 1 });
    expect(getDeskNotes()[key]?.text).toBe("乙稿");
    expect(getDeskNotes()[key]?.previous?.map((p) => p.text)).toEqual(["甲稿", "早稿"]);
    expect(importUserData(json)).toMatchObject({ comparisons: 0, skipped: 1 });
    expect(importUserData('{"version":1,"annotations":{},"bookmarks":[]}')).toMatchObject({ comparisons: 0 });
    expect(getDeskNotes()[key]?.previous).toHaveLength(2);
    store.clear();
    expect(importUserData(json)).toMatchObject({ comparisons: 1, added: 1 });
    expect(getDeskNotes()[key]?.text).toBe("甲稿");
  });

  it("对读：两个标签页读到同一份过期快照，合流、再写和备份均不丢异稿，也不重复共同旧稿", () => {
    const ids = [full, "03-yangsheng-zhu-t4"];
    const key = deskKey(ids);
    saveDeskNote(ids, "共同旧稿");
    const before = new Map(store);
    saveDeskNote(ids, "甲卷");
    const first = new Map(store);
    // 模拟另一渲染进程已取得写锁，但还没收到上一次写入对应的 storage 事件。
    store.clear();
    before.forEach((v, k) => store.set(k, v));
    saveDeskNote([...ids].reverse(), "乙卷");
    first.forEach((v, k) => store.set(k, v));

    const merged = getDeskNotes()[key]!;
    const texts = (n: typeof merged) => [n.text, ...n.previous!.map((d) => d.text)].sort();
    expect(texts(merged)).toEqual(["共同旧稿", "甲卷", "乙卷"].sort());
    const backup = exportUserData();
    const combined = saveDeskNote(ids, "合读");
    expect(texts(combined)).toEqual(["共同旧稿", "甲卷", "乙卷", "合读"].sort());
    expect(importUserData(backup)).toMatchObject({ comparisons: 0, skipped: 1 });
    expect(getDeskNotes()[key]).toEqual(combined);
    deleteDeskNote(ids);
    expect(getDeskNotes()).toEqual({});
    expect(importUserData(backup)?.comparisons).toBe(1);
    expect(texts(getDeskNotes()[key]!)).toEqual(texts(merged));
  });

  it("对读：兼读整本旧键，写满时原稿仍可重开，删除一组不波及另一组", () => {
    const ids = [full, "03-yangsheng-zhu-t4"];
    const other = [full, study];
    const old = (passages: string[]) => ({ passages, text: "旧札", createdAt: Date.now() });
    const legacy = { [deskKey(ids)]: old(ids), [deskKey(other)]: old(other) };
    store.set("zhuangzi-desk-notes", JSON.stringify(legacy));
    expect(getDeskNotes()).toEqual(legacy);
    const current = saveDeskNote(ids, "新札");
    expect(current.previous).toHaveLength(1);
    const before = new Map(store);
    const write = vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => { throw new Error("quota"); });
    expect(() => saveDeskNote(ids, "保存失败")).toThrow("quota");
    write.mockRestore();
    expect(store).toEqual(before);
    expect(getDeskNotes()[deskKey(ids)]).toEqual(current);
    deleteDeskNote(ids);
    expect(getDeskNotes()).toEqual({ [deskKey(other)]: old(other) });
  });

  it("对读：越界、重复、第四段和错组的稿件不写入；空白旧稿不可升为正文", () => {
    const good = [full, "03-yangsheng-zhu-t4"];
    const bad = [[study], [full, full], [full, "03-yangsheng-zhu-t8"], [full, "99-xx-1"], [...good, study, "19-dasheng-2"]];
    for (const ids of bad) {
      expect(validSelection(ids, 2)).toBe(false);
      expect(() => saveDeskNote(ids, "越界")).toThrow();
    }
    const key = deskKey(good);
    const note = { passages: good, text: "此处", createdAt: Date.now() };
    expect(importUserData(JSON.stringify({ comparisons: {
      [key]: { ...note, previous: [null, { text: "  ", createdAt: Date.now() + 1 }] },
      wrong: note, [deskKey([full, study])]: note,
    } }))).toMatchObject({ invalid: 4, comparisons: 1, added: 1 });
    expect(getDeskNotes()[key]?.text).toBe("此处");
    store.set("zhuangzi-desk-notes", "{");
    expect(() => saveDeskNote(good, "新稿")).toThrow();
    expect(store.get("zhuangzi-desk-notes")).toBe("{");
  });

  it("损坏、空壳及未知版本备份不报成功；不能用新记录覆盖本机无法解析的旧稿", () => {
    saveAnnotation(id, full, "本机稿");
    const before = [...store];
    for (const json of ["{", "{}", "null", '{"version":17,"bookmarks":[]}', '{"annotations":[]}',
      JSON.stringify({ annotations: getAnnotations(), bookmarks: "?" })]) {
      expect(importUserData(json)).toBeNull();
    }
    expect([...store]).toEqual(before);
    const valid = exportUserData();
    store.set("zhuangzi-annotations", "{");
    expect(() => importUserData(valid)).toThrow();
    expect(store.get("zhuangzi-annotations")).toBe("{");
  });

  it("预览区分新增、合并、跳过、越界和坏旧稿；旧备份的圈点可还原、可撤销", () => {
    const beforeNote = saveAnnotation(id, full, "本机稿");
    saveProgress(id, title, full);
    const valid = { chapterId: id, passageId: study, createdAt: Date.now(), text: "旧札\n【朱笔圈点】「庄子行于山中」" };
    const copy = JSON.stringify({
      annotations: {
        [`${id}::${study}`]: valid,
        [`${id}::${full}`]: { ...beforeNote, text: "异稿", previous: [null] },
        [`${id}::${id}-4`]: { ...valid, passageId: `${id}-4` },
      },
      bookmarks: [null, { ...valid, preview: "不在本篇", passageId: `${id}-t23` }],
      visits: [{ chapterId: "99-other", chapterTitle: "未知", timestamp: Date.now() }],
      progress: getAllProgress(),
    });
    const before = [...store];
    const preview = importUserData(copy, true);
    expect(preview).toMatchObject({ added: 2, merged: 1, skipped: 1, invalid: 5, highlights: 1 });
    expect([...store]).toEqual(before);
    expect(importUserData(copy)).toEqual(preview);
    expect(importUserData(copy)).toMatchObject({ added: 0, merged: 0, skipped: 4, invalid: 5 });
    changeHighlight(`${id}::${study}`, { text: "庄子行于山中" }, true);
    expect(getHighlights()).toEqual({});
    expect(getAnnotation(id, study)?.text).toBe(valid.text);
    expect(getBookmarks()).toEqual([]);
  });

  it("圈点分开原译、同词位置和两种读本；旧字符串可恢复，不生成回答或旧稿", () => {
    const key = `${id}::${full}`;
    store.set(INK_KEY, JSON.stringify({ [key]: ["先生将何处"] }));
    const note = saveAnnotation(id, full, "不动手记");
    const mark = { text: "之间", start: 5, translation: false };
    changeHighlight(key, mark, false);
    changeHighlight(`${id}::${study}`, { ...mark, translation: true }, false);
    const copy = exportUserData();
    const code = encodeSyncCode();
    store.clear();
    expect(importUserData(copy)?.highlights).toBe(3);
    expect(decodeAndImportSyncCode(code)?.highlights).toBe(0);
    expect(inkOffsets("之間𫍻與物之間", mark)).toEqual([6, 8]);
    expect(inkOffsets("之間𫍻與物之間", { text: "之间" })).toBeNull();
    expect(inkOffsets("先生將何處？", getHighlights()[key]![0]!)).toEqual([0, 5]);
    expect(exportObsidianMarkdown(() => title)).toContain("（参考译文）：之间");
    changeHighlight(key, mark, true);
    expect(getHighlights()[key]).toEqual([{ text: "先生将何处" }]);
    expect(getAnnotation(id, full)).toEqual(note);
    expect(getAnnotation(id, study)).toBeNull();
  });

  it("试译与精读译文的圈点导出后各自展开，均不当作原文", () => {
    const ch = "03-yangsheng-zhu";
    changeHighlight(`${ch}::${ch}-t4`, { text: "手也为此慢下来", translation: true }, false);
    changeHighlight(`${ch}::${ch}-4`, { text: "普通的厨师", translation: true }, false);
    const md = exportObsidianMarkdown(() => "养生主");
    expect(md).toContain(`/chapters/${ch}/text/?ink=translation#passage-${ch}-t4)（本站试译）：手也为此慢下来`);
    expect(md).toContain(`/chapters/${ch}/?ink=translation#passage-${ch}-4)（参考译文）：普通的厨师`);
  });

  it("年鉴将本地跨年与旧版位置分开；同日两个读本、不同篇章均不重复算天", () => {
    const eve = new Date(2024, 11, 31, 23, 58);
    const old = { chapterId: id, chapterTitle: title, passageId: study, timestamp: +eve };
    store.set("zhuangzi-reading-progress", JSON.stringify({ [id]: old }));
    vi.setSystemTime(new Date(2025, 0, 1, 0, 2));
    saveProgress(id, title, full);
    saveProgress(id, title, study);
    setFinished(id, title, false, true);
    saveProgress("02-qiwu-lun", "齐物论", "02-qiwu-lun-t31");
    vi.advanceTimersByTime(86400000);
    saveProgress(id, title, full);
    const [now, past] = journalYears(journal(), concepts);
    expect(now?.year).toBe(2025);
    expect(now?.days.size).toBe(2);
    expect(now?.chapters.get(id)?.days.size).toBe(2);
    expect(now?.chapters.size).toBe(2);
    expect(now?.seals.map((s) => s.full)).toEqual([false]);
    expect(now?.concepts.size).toBe(0);
    expect(past?.year).toBe(2024);
    expect([...past!.days]).toEqual([Date.UTC(2024, 11, 31) / 86400000]);
    expect(past?.seals).toHaveLength(0);
  });

  it("浏览、翻动手卷、撤销落印都不制造完成记录；旧的 progress:100 只入浏览栏", () => {
    store.set("reading_history", JSON.stringify([{ chapterId: id, chapterTitle: title, timestamp: Date.now(), progress: 100 }]));
    const before = [...store];
    const leaves = journal();
    const [year] = journalYears(leaves, concepts);
    expect(leaves).toHaveLength(33);
    expect(year?.visits).toHaveLength(1);
    expect(year?.days.size).toBe(0);
    expect(year?.seals).toHaveLength(0);
    expect([...store]).toEqual(before);
    clearRecent();
    expect(journalYears(journal(), concepts)).toEqual([]);
    setFinished(id, title, true, true);
    setFinished(id, title, true, false);
    const [after] = journalYears(journal(), concepts);
    expect(after?.seals).toHaveLength(0);
    expect(after?.days.size).toBe(1);
  });

  it("跨年旧稿各归其年，问读与全本同一处，概念按有对读关系的段落去重", () => {
    const qi = "02-qiwu-lun";
    const dream = `${qi}-t31`;
    vi.setSystemTime(new Date(2024, 1, 29, 12));
    saveAnnotation(qi, dream, "初稿");
    vi.setSystemTime(new Date(2026, 3, 1, 12));
    saveAnnotation(qi, dream, "第二次");
    vi.advanceTimersByTime(200);
    saveAnnotation(qi, dream, "第三次");
    toggleBookmark(qi, dream, "齐物论", "昔者庄周梦为胡蝶");
    const volumes = journalYears(journal(), concepts);
    expect(volumes.map((v) => v.year)).toEqual([2026, 2024]);
    expect(volumes[0]?.writings.get(dream)?.drafts.map((d) => [d.text, d.current]))
      .toEqual([["第二次", false], ["第三次", true]]);
    expect(volumes[1]?.writings.get(dream)?.drafts[0]).toMatchObject({ current: false, text: "初稿" });
    expect(volumes[0]?.concepts.get("qiwu")?.map((e) => e.passageId)).toEqual([dream]);
    expect(volumes[1]?.clippings).toHaveLength(0);
    expect(volumes[0]?.days.size).toBe(0);
    expect(concepts.tags[dream]).toEqual(concepts.tags[`${qi}-6`]);
    expect(concepts.tags[`${qi}-30`]).toBeUndefined();
  });

  it("坏记录不妨碍同一份备份中的有效批注，不把未知篇名、越界段落写入手卷", () => {
    const note = { chapterId: id, passageId: study, text: "还在", createdAt: Date.now() };
    store.set("zhuangzi-annotations", JSON.stringify({
      bad: null, wrong: { ...note, text: {} },
      [`${id}::${study}`]: { ...note, previous: [null, { text: 12 }, { text: "过往", createdAt: note.createdAt - 10 }] },
    }));
    store.set("zhuangzi-bookmarks", JSON.stringify([null, { ...note, preview: {} }, { ...note, preview: "某句", passageId: `${id}-t888` }]));
    store.set("zhuangzi-reading-progress", "{");
    store.set("reading_history", JSON.stringify([{ chapterId: "99-other", chapterTitle: "未知", timestamp: Date.now() }]));
    const [year] = journalYears(journal(), concepts);
    expect(year?.writings.get(study)?.drafts.map((d) => d.text)).toEqual(["过往", "还在"]);
    expect(year?.clippings).toHaveLength(0);
    expect(year?.visits).toHaveLength(0);
    expect(year?.days.size).toBe(0);
  });
});
