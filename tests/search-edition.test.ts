import { describe, expect, it } from "vitest";

import { fables } from "@/data/fables.json";
import { locateText } from "@/lib/reading-text";
import { search } from "@/lib/search";

describe("原文检索与回指", () => {
  it.each([
    ["北溟有魚 其名為鯤", "01-xiaoyao-you-t1", "北冥有鱼，其名为鲲"],
    ["天地与我并生，而万物与我为一", "02-qiwu-lun-t17", "天地与我并生，（而）万物与我为一"],
    ["莊周夢蝶", "02-qiwu-lun-t31", "昔者庄周梦为胡蝶"],
    ["蝴蝶", "02-qiwu-lun-t31", "胡蝶"],
    ["庖丁解牛", "03-yangsheng-zhu-t2", "庖丁为文惠君解牛"],
    ["游刃有余", "03-yangsheng-zhu-t4", "游刃必有余地"],
    ["山木与雁", "20-shanmu-t2", "今主人之鴈，以不材，死"],
    ["湛於人偽而晚聞大道也", "31-yufu-t14", "湛于人伪，而晚闻大道也"],
  ])("「%s」定位到实际底本文字", async (word, pid, text) => {
    const result = (await search(word!, { scope: "full" })).find((r) => r.passageId === pid);
    expect(result).toBeDefined();
    const range = locateText(result!.original, result!.matchText);
    expect(range).not.toBeNull();
    expect(result!.original.slice(...range!)).toBe(text);
    expect(result!.translation).toBe("");
  });

  it("异文检索单独标出「一作」，高亮仍取正文", async () => {
    const [result] = await search("仁义存焉", { scope: "full" });
    expect(result).toMatchObject({
      passageId: "10-quqie-t7", matchField: "variant", matchText: "义士存焉", variant: "「義士」一作「仁義」",
    });
    expect(result?.original).not.toContain("仁义存焉");
  });

  it("每一则寓言名都能找到本篇的全本证文", async () => {
    for (const fable of fables) {
      const results = await search(fable.name, { scope: "full", limit: Infinity });
      expect(results.some((r) => r.chapterId === fable.chapterId &&
        locateText(r.original, fable.fullAnchor ?? fable.anchor)), fable.name).toBe(true);
    }
  });

  it("不跨删节，按 UTF-16 回指扩展区汉字", () => {
    expect(locateText("命也…人也", "命也人也")).toBeNull();
    const text = "以为门户则液𣗊，以为柱则蠹";
    expect(text.slice(...locateText(text, "液𣗊以为")!)).toBe("液𣗊，以为");
  });
});
