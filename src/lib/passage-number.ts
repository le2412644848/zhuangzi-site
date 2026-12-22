import bounds from "../../public/data/passage-bounds.json";

/**
 * 由 passageId 推出篇内节号（1-based）。
 *
 * 精读 passageId 恒为 `${chapterId}-${n}`（scripts/validate-data.mjs 保证唯一，
 * tests/passage-number.test.ts 对全量数据校验与 metadata 的 passageIds 一致），
 * 因此客户端无需为了节号打包 50KB 的 metadata.json。
 */
export function passageNumberFromId(chapterId: string, passageId: string): number | null {
  const prefix = `${chapterId}-`;
  if (!passageId.startsWith(prefix)) return null;
  const rest = passageId.slice(prefix.length);
  if (!/^[1-9]\d*$/.test(rest)) return null;
  return Number(rest);
}

/** 全本另用 t 前缀；不重排精读的旧锚点、收藏和札记。 */
export function isTextPassage(passageId: string): boolean {
  return /-t[1-9]\d*$/.test(passageId);
}

export function validChapter(chapterId: unknown): chapterId is keyof typeof bounds {
  return typeof chapterId === "string" && Object.hasOwn(bounds, chapterId);
}

export function validPassage(chapterId: string, passageId: string) {
  if (!validChapter(chapterId) || typeof passageId !== "string" || !passageId.startsWith(`${chapterId}-`)) return false;
  const suffix = /^(t?)([1-9]\d*)$/.exec(passageId.slice(chapterId.length + 1));
  return !!suffix && Number(suffix[2]) <= bounds[chapterId][suffix[1] ? 1 : 0]!;
}

export function passageLabel(chapterId: string, passageId: string): string {
  if (isTextPassage(passageId)) return `全本第${passageId.split("-t").pop()}段`;
  const n = passageNumberFromId(chapterId, passageId);
  return n ? `精读第${n}节` : "精读";
}

export function passageHref(chapterId: string, passageId: string, find?: string): string {
  const path = `/chapters/${chapterId}/${isTextPassage(passageId) ? "text/" : ""}`;
  return `${path}${find ? `?find=${encodeURIComponent(find)}` : ""}#passage-${encodeURIComponent(passageId)}`;
}
