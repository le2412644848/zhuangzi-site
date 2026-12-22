import { validPassage } from "./passage-number";

export function chapterOf(passageId: string) {
  return passageId.slice(0, passageId.lastIndexOf("-"));
}

export function validSelection(ids: unknown, min = 0): ids is string[] {
  return Array.isArray(ids) && ids.length >= min && ids.length <= 3 &&
    new Set(ids).size === ids.length && ids.every((id) =>
      typeof id === "string" && validPassage(chapterOf(id), id));
}

// 摆放次序可以不同；同一组段落始终翻到同一则札记。
export function deskKey(ids: string[]) {
  if (!validSelection(ids, 2)) throw new Error("Invalid comparison");
  return [...ids].sort().join(",");
}

export function deskHref(ids: string[]) {
  return ids.length ? `/desk/?p=${ids.join(",")}` : "/desk/";
}
