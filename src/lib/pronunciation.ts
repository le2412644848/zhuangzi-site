import { pinyin } from "pinyin-pro";

import { classicalPinyin, passageReadings } from "@/data/classical-pinyin";
import { readingText } from "@/lib/reading-text";

// 只归一读音检索键，不用搜索的别名、去标点等规则，也不用它反推底本字形。
const readingKey = (text: string) => readingText(text).replaceAll("為", "为");
const rare = new Map(Object.entries(classicalPinyin).map(([word, sound]) => [readingKey(word), sound]));

function rulesFor(passageId: string) {
  const split = passageId.lastIndexOf("-");
  const chapter = passageReadings[passageId.slice(0, split)];
  const slot = passageId.slice(split + 1);
  return Object.entries(chapter ?? {})
    .filter(([slots]) => slots.split(" ").includes(slot))
    .flatMap(([, phrases]) => Object.entries(phrases).map(([phrase, sounds]) => ({
      chars: [...readingKey(phrase)], sounds: sounds.split(" "),
    })))
    .sort((a, b) => b.chars.length - a.chars.length);
}

/** 每个码点保留一格，标点及缺音字留空。整段分词后才覆盖已辨明的字位。 */
export function passagePinyin(passageId: string, text: string): string[] {
  const key = readingKey(text);
  const chars = [...key];
  const parsed = pinyin(key, { type: "all", nonZh: "spaced", toneSandhi: false });
  const sounds = chars.map((char, i) => {
    const token = parsed[i];
    if (!/\p{Script=Han}/u.test(char)) return "";
    return (token?.origin === char && token.pinyin) || rare.get(char) || "";
  });
  const rules = rulesFor(passageId);
  for (let i = 0; i < chars.length; i++) {
    const rule = rules.find((r) => r.chars.every((char, j) => chars[i + j] === char));
    if (!rule || rule.chars.length !== rule.sounds.length) continue;
    for (const [j, sound] of rule.sounds.entries()) sounds[i + j] = sound;
    i += rule.chars.length - 1;
  }
  return sounds;
}
