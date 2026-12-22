import { locateText } from "@/lib/reading-text";

/** 摘句不跨旧录删节。字形表只在对读台用，不随每一段的「加入对读」载入。 */
export function deskPhrases(original: string) {
  const lines = original.split(/…+|\.{3,}/u).flatMap((part) =>
    part.match(/[^。！？；]+[。！？；]*[」』]*/gu) ?? []);
  return [...new Set(lines)].filter((line) => locateText(original, line));
}
