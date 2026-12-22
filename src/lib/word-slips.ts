import type { SlipSheet } from "@/app/chapters/[id]/text/slips";

// 查词、拼音和离线预备共用一份篇级数据。失败不留空缓存，下次点开可重试。
const sheets = new Map<string, Promise<SlipSheet | null>>();

export function loadSlips(src: string) {
  let request = sheets.get(src);
  if (!request) {
    request = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: SlipSheet = await response.json();
      if (!data.entries || !data.readings) throw new Error("invalid slip sheet");
      return data;
    }).catch(() => {
      sheets.delete(src);
      return null;
    });
    sheets.set(src, request);
  }
  return request;
}
