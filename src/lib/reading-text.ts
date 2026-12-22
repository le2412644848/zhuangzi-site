import characters from "@/data/reading-characters.json";

const simplified: Readonly<Record<string, string>> = characters;

/** 仅供阅读字形和检索使用，原字保存在底本中，绝不反向推断。 */
export function readingText(source: string): string {
  return Array.from(source, (char) => simplified[char] ?? char).join("");
}

// 字面统计只合并阅读字形和常用繁体，不作通假、异文替换，也不去掉句读。
export function literalKey(source: string): string {
  return readingText(source).replaceAll("為", "为").replaceAll("偽", "伪").replace(/[裡裏]/g, "里");
}

const equivalent: Readonly<Record<string, string>> = {
  // 精读显示「為、偽」，底本则有「爲、僞」。只在检索和高亮时归一。
  為: "为", 偽: "伪", 裡: "里", 裏: "里", 羣: "群", 牀: "床", 衞: "卫", 鴈: "雁", 鼔: "鼓",
  劒: "剑", 劔: "剑", 荅: "答", 眾: "众", 鬭: "斗", 矉: "颦", "𪾸": "颦",
  鶵: "雏", 斲: "斫", 挐: "拏",
};

// 通假只在特定词中成立，不能把所有「胡」改成「蝴」。
export function searchKey(source: string, keepStops = false): string {
  return Array.from(source, (char) => equivalent[char] ?? simplified[char] ?? char)
    .join("")
    .replace(keepStops ? /\s/gu : /[\p{P}\s]/gu, "")
    .replace(/蝴蝶/g, "胡蝶")
    .replace(/([北南])溟/g, "$1冥")
    .replace(/混沌/g, "浑沌")
    .replace(/学鸠/g, "鸴鸠");
}

/** 归一化只用于比较。命中区间要还原为源字符串的 UTF-16 偏移，供 DOM Range 和摘录共用。 */
export function locateText(source: string, query: string): [number, number] | null {
  const key = searchKey(query);
  if (!key) return null;
  // 同段若先见异体、后见原字，词频回指应优先落在真正计数的字上。
  const literal = literalKey(query);
  const normalized = literalKey(source);
  const at = normalized.indexOf(literal);
  if (at >= 0 && !/…|\.{3,}/.test(literal)) {
    if (normalized === source) return [at, at + literal.length];
    const chars = Array.from(source);
    const start = Array.from(normalized.slice(0, at)).length;
    const offset = chars.slice(0, start).join("").length;
    return [offset, offset + chars.slice(start, start + Array.from(literal).length).join("").length];
  }
  // 双字词须相邻，不能把「其名为鲲。鲲之大」算作「鲲鲲」。长引句容许断句不同，但不跨删节。
  const keepStops = [...key].length === 2 && !/[\p{P}\s]/u.test(query);
  const continuous = source.replace(/…|\.{3,}/g, (s) => "\0".repeat(s.length));
  const index = searchKey(continuous, keepStops).indexOf(key);
  if (index < 0) return null;
  let i = 0;
  let position = 0;
  let start = 0;
  for (const char of continuous) {
    if (!(keepStops ? /\s/u : /[\p{P}\s]/u).test(char)) {
      if (position === index) start = i;
      position += (equivalent[char] ?? simplified[char] ?? char).length;
      if (position === index + key.length) return [start, i + char.length];
    }
    i += char.length;
  }
  return null;
}
