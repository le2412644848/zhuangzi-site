import { describe, expect, it } from "vitest";

import { chapters } from "@/data/chapters";
import { passageReadings } from "@/data/classical-pinyin";
import edition from "@/data/edition.json";
import { passagePinyin } from "@/lib/pronunciation";
import { readingText } from "@/lib/reading-text";

const originals = new Map([
  ...edition.flatMap((ch) => ch.paragraphs.map((p) => [p.id, p.text] as const)),
  ...chapters.flatMap((ch) => ch.passages.map((p) => [p.id, p.original] as const)),
]);

function reading(id: string, phrase: string) {
  const text = originals.get(id)!;
  const at = readingText(text).indexOf(readingText(phrase));
  expect(at, `${id} · ${phrase}`).toBeGreaterThanOrEqual(0);
  const start = [...readingText(text).slice(0, at)].length;
  return passagePinyin(id, text).slice(start, start + [...phrase].length).join(" ");
}

describe("随文取音", () => {
  it("通假只落在证文处，不再把常用字一律改音", () => {
    for (const slot of ["1", "t1"]) {
      expect(reading(`01-xiaoyao-you-${slot}`, "北冥有鱼")).toBe("běi míng yǒu yú");
      expect(reading(`01-xiaoyao-you-${slot}`, "鲲之大")).toBe("kūn zhī dà");
      expect(reading(`01-xiaoyao-you-${slot}`, "其名为鲲")).toBe("qí míng wéi kūn");
      expect(reading(`20-shanmu-${slot}`, "庄子行于山中")).toBe("zhuāng zǐ xíng yú shān zhōng");
      expect(reading(`20-shanmu-${slot}`, "见大木")).toBe("jiàn dà mù");
    }
    expect(reading("01-xiaoyao-you-t7", "旬有五日")).toBe("xún yòu wǔ rì");
    expect(reading("01-xiaoyao-you-7", "魏王")).toBe("wèi wáng");
    expect(reading("03-yangsheng-zhu-t5", "神虽王")).toBe("shén suī wàng");
    expect(reading("17-qiushui-t27", "是鱼乐也")).toBe("shì yú lè yě");
    expect(reading("02-qiwu-lun-t5", "乐出虚")).toBe("yuè chū xū");
    expect(reading("02-qiwu-lun-t31", "周与胡蝶")).toBe("zhōu yǔ hú dié");
    expect(reading("02-qiwu-lun-t31", "梦为周与")).toBe("mèng wéi zhōu yú");
    expect(passagePinyin("03-yangsheng-zhu-t3", "神虽王。")).toEqual(["shén", "suī", "wáng", ""]);
  });

  it("内七篇音节与底本、简化字逐码点对应，疑难字不复印为拼音", () => {
    const inner = edition.slice(0, 7).flatMap((ch) => ch.paragraphs);
    expect(inner).toHaveLength(146);
    for (const { id, text } of inner) {
      const sounds = passagePinyin(id, text);
      expect(sounds).toEqual(passagePinyin(id, readingText(text)));
      expect(sounds).toHaveLength([...text].length);
      for (const [i, char] of [...text].entries()) {
        if (/\p{Script=Han}/u.test(char)) expect(sounds[i], char).toMatch(/^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/u);
        else expect(sounds[i]).toBe("");
      }
    }
  });

  it("据句义辨同形异读，跨篇不混音，扩展区字不挤掉后一个音节", () => {
    expect(reading("01-xiaoyao-you-t13", "五石")).toBe("wǔ dàn");
    for (const slot of [13, 14]) expect(reading(`01-xiaoyao-you-t${slot}`, "不龟手")).toBe("bù jūn shǒu");
    expect(reading("02-qiwu-lun-t1", "隐几")).toBe("yìn jī");
    expect(reading("02-qiwu-lun-t25", "予恶乎知恶死")).toBe("yú wū hū zhī wù sǐ");
    expect(reading("04-renjian-shi-t9", "心斋")).toBe("xīn zhāi");
    expect(reading("05-dechong-fu-t4", "登假")).toBe("dēng xiá");
    expect(reading("06-dazong-shi-t2", "登假")).toBe("dēng gé");
    expect(reading("06-dazong-shi-t14", "跰𨇤而")).toBe("pián xiān ér");
    expect(reading("06-dazong-shi-t29", "堕枝体")).toBe("huī zhī tǐ");
    expect(reading("07-yingdi-wang-t9", "不齐")).toBe("bù zhāi");
    expect(reading("07-yingdi-wang-t10", "食豕如食人")).toBe("sì shǐ rú sì rén");
    expect(reading("07-yingdi-wang-t11", "应而不藏")).toBe("yìng ér bù cáng");
  });

  it("养生主取音兼顾旧录异字和断句", () => {
    expect(reading("03-yangsheng-zhu-t1", "吾生也有涯")).toBe("wú shēng yě yǒu yá");
    expect(reading("03-yangsheng-zhu-t1", "而知也无涯")).toBe("ér zhì yě wú yá");
    expect(reading("03-yangsheng-zhu-t2", "砉然嚮然")).toBe("xū rán xiǎng rán");
    expect(reading("03-yangsheng-zhu-t2", "譆")).toBe("xī");
    expect(reading("03-yangsheng-zhu-3", "所好者")).toBe("suǒ hào zhě");
    expect(reading("03-yangsheng-zhu-t3", "官知止")).toBe("guān zhī zhǐ");
    expect(reading("03-yangsheng-zhu-t3", "所解数千")).toBe("suǒ jiě shù qiān");
    expect(reading("03-yangsheng-zhu-t4", "行为遟")).toBe("xíng wèi chí");
    expect(reading("03-yangsheng-zhu-t5", "其人与")).toBe("qí rén yú");
    expect(reading("03-yangsheng-zhu-t5", "有与")).toBe("yǒu yǔ");
    expect(reading("03-yangsheng-zhu-t6", "秦失吊之")).toBe("qín yì diào zhī");
    expect(reading("03-yangsheng-zhu-t7", "不知其尽也")).toBe("bù zhī qí jìn yě");
  });

  it("每条定音都能落在指定读本的连续实字上，重复出现也都生效", () => {
    for (const [chapter, ranges] of Object.entries(passageReadings)) {
      for (const [slots, terms] of Object.entries(ranges)) {
        for (const slot of slots.split(" ")) {
          const id = `${chapter}-${slot}`;
          const text = readingText(originals.get(id)!);
          const sounds = passagePinyin(id, text);
          for (const [term, py] of Object.entries(terms)) {
            const key = readingText(term);
            expect(text, id).toContain(key);
            for (let i = text.indexOf(key); i >= 0; i = text.indexOf(key, i + key.length)) {
              const offset = [...text.slice(0, i)].length;
              expect(sounds.slice(offset, offset + [...key].length).join(" "), `${id} · ${term}`).toBe(py);
            }
          }
        }
      }
    }
  });
});
