import type { Manuscript } from "@/lib/annotations";

export default function NoteHistory({ note }: { note: Manuscript }) {
  if (!Array.isArray(note.previous) || !note.previous.length) return null;
  return (
    <details className="my-2 text-sm text-[var(--text-secondary)]" data-no-script-convert="">
      <summary className="py-1 text-[var(--text-accent)]">上次读到这里时，你曾这样写道…（{note.previous.length}）</summary>
      {note.previous.map((draft, i) => (
        <blockquote key={i} className="mt-2 pl-3 border-l border-[var(--border-strong)] whitespace-pre-wrap break-words leading-loose">
          <time className="block text-xs">{new Date(draft.createdAt).toLocaleString("zh-CN")}</time>
          {draft.text}
        </blockquote>
      ))}
    </details>
  );
}
