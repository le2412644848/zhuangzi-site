import type { KaojuEntry } from "./kaoju-utils";

type Pair<T> = { chen: T[]; fang: T[] };

export interface ChapterNotes {
  passages: Record<string, Pair<KaojuEntry>>;
}

interface Payload {
  entries?: Pair<KaojuEntry>;
  passages: Record<string, Pair<number | KaojuEntry>>;
}

// 下标与篇级表来自同一份响应。旧版离线缓存的段落直接内联词条，也可展读。
function resolveNotes(refs: (number | KaojuEntry)[], table?: KaojuEntry[]) {
  return refs.map((ref) => {
    const note = typeof ref === "number" ? table?.[ref] : ref;
    if (!note || typeof note.term !== "string" || !Array.isArray(note.citations)) {
      throw new Error("invalid chapter note");
    }
    return note;
  });
}

// 逐字注、朱批与段末考据共用请求。离线失败可在下次展开时重试。
const pending = new Map<string, Promise<ChapterNotes | null>>();

export function loadChapterNotes(chapterId: string) {
  let request = pending.get(chapterId);
  if (!request) {
    request = fetch(`/data/kaoju/${chapterId}.json`).then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { entries, passages }: Payload = await response.json();
      const notes: ChapterNotes = { passages: {} };
      for (const [id, refs] of Object.entries(passages)) {
        if (!id.startsWith(`${chapterId}-`)) throw new Error("unexpected chapter");
        notes.passages[id] = {
          chen: resolveNotes(refs.chen, entries?.chen),
          fang: resolveNotes(refs.fang, entries?.fang),
        };
      }
      return notes;
    }).catch(() => {
      pending.delete(chapterId);
      return null;
    });
    pending.set(chapterId, request);
  }
  return request;
}
