import "server-only";

import { chaptersMeta } from "@/data/chapters/metadata";
import { getEdition } from "@/lib/edition";
import { findKaoju, getKaojuByChapter, getKaojuFangByChapter, type KaojuEntry } from "@/lib/kaoju";
import { scopeKaoju } from "@/lib/kaoju-scope.mjs";
import { passageHref } from "@/lib/passage-number";
import { passagePinyin } from "@/lib/pronunciation";
import { locateText, readingText } from "@/lib/reading-text";

import { dazong } from "./dazong";
import { dechong } from "./dechong";
import type { ChapterNotes, Draft, Study } from "./notes";
import { qiwu } from "./qiwu";
import { renjian } from "./renjian";
import { xiaoyao } from "./xiaoyao";
import { yangsheng } from "./yangsheng";
import { yingdi } from "./yingdi";

const notes: Record<string, ChapterNotes> = {
  "01-xiaoyao-you": xiaoyao,
  "02-qiwu-lun": qiwu,
  "03-yangsheng-zhu": yangsheng,
  "04-renjian-shi": renjian,
  "05-dechong-fu": dechong,
  "06-dazong-shi": dazong,
  "07-yingdi-wang": yingdi,
};

function comparison(chapterId: string, [title, number, source, note]: NonNullable<Draft["compare"]>) {
  const chapter = chaptersMeta.find((c) => c.title === title);
  const row = chapter && getEdition(chapter.id).paragraphs[number - 1];
  const display = readingText(source);
  const match = row && locateText(row.display, display);
  const start = row?.source.indexOf(source) ?? -1;
  // 高亮不含句末标点，但必须落在这处原字引句内。
  const offset = row && readingText(row.source.slice(0, start)).length;
  if (!chapter || !row || !match || start < 0 || start !== row.source.lastIndexOf(source) ||
    offset === undefined || match[0] < offset || match[1] > offset + display.length) {
    throw new Error(`随文笺对读与底本不符：${title} ${number}「${source}」`);
  }
  // 同篇直接并列，不为了看另一个字义而移动书签。
  const href = chapter.id === chapterId ? null : passageHref(chapter.id, row.id, display);
  return { title, number, source, display, note, href };
}

export function chapterSlips(id: string) {
  const chapter = notes[id];
  if (!chapter) return null;
  const { paragraphs } = getEdition(id);
  if (Object.keys(chapter).length !== paragraphs.length) throw new Error(`译读段数与底本不符：${id}`);
  const rows = paragraphs.map((p) => ({ id: p.id, original: p.display }));
  function scope(entries: KaojuEntry[]) {
    // 旧注中有圈码序号，不改原资料，也不沿用精读的段序。
    const terms = entries.map((e) => ({ ...e, term: e.term.replace(/^[㉑-㉔]/u, "") }));
    return scopeKaoju(rows, terms, Object.fromEntries(rows.map((row) => [row.id, terms])));
  }
  const chen = scope(getKaojuByChapter(id));
  const fang = scope(getKaojuFangByChapter(id));
  const readings: Record<string, string> = {};
  const studies: Record<string, Study> = {};
  const entries = Object.fromEntries(paragraphs.map((p, i) => {
    const study = chapter[i + 1];
    if (!study?.words?.length || !study.text || !study.turn || !study.title) throw new Error(`缺少随文笺或译读：${p.id}`);
    studies[p.id] = { title: study.title, text: study.text, turn: study.turn };
    const sounds = passagePinyin(p.id, p.source);
    readings[p.id] = sounds.join(" ");
    const words = study.words.map(({ line, compare, ...copy }) => {
      const parts = /^([^【】]*)【(\p{Script=Han}+)】([^【】]*)$/u.exec(line);
      if (!parts) throw new Error(`随文笺未标词位：${line}`);
      if (copy.alternate && !copy.basis) throw new Error(`辨读缺少依据：${p.id} ${line}`);
      if (copy.basis && (!Number.isInteger(copy.basis[0]) || copy.basis[0] < 0 || !/「[^」]+」/u.test(copy.basis[1]))) {
        throw new Error(`古注缺少录文段号或引字：${p.id} ${line}`);
      }
      const raw = parts.slice(1);
      const quote = raw.join("");
      const offset = p.source.indexOf(quote);
      if (offset === -1 || offset !== p.source.lastIndexOf(quote)) {
        throw new Error(`随文笺原句须在本段唯一：${p.id}「${quote}」`);
      }
      const start = [...p.source.slice(0, offset), ...raw[0]!].length;
      const end = start + [...raw[1]!].length;
      const sound = sounds.slice(start, end);
      if (sound.includes("")) throw new Error(`随文笺缺音：${p.id} ${line}`);
      const display = raw.map(readingText);
      const term = display[1]!;
      const variant = p.variants.find(([at]) => at === start)?.[2];
      // 仅携带明确同词的短释。单字和重复词只能用逐处核过的本站笺，不能自动挂旧注。
      const unique = p.display.indexOf(term) === p.display.lastIndexOf(term);
      const old = (list: KaojuEntry[] | undefined) => unique ? findKaoju(list, term)?.explanation : undefined;
      return {
        ...copy, start, end, raw, display, variant, sound: sound.join(" "),
        chen: old(chen[p.id]), fang: old(fang[p.id]), compare: compare && comparison(id, compare),
      };
    });
    return [p.id, words] as const;
  }));
  return { readings, entries, studies };
}

export type SlipIndex = NonNullable<ReturnType<typeof chapterSlips>>["entries"];
export type Slip = SlipIndex[string][number];
export type SlipSheet = Pick<NonNullable<ReturnType<typeof chapterSlips>>, "entries" | "readings">;
