"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import NoteHistory from "@/components/NoteHistory";
import { type DeskNote, getDeskNotes, saveDeskNote, withDeskWrite } from "@/lib/annotations";
import { deskKey } from "@/lib/desk";

export default function DeskNoteEditor({ ids }: { ids: string[] }) {
  const key = deskKey(ids);
  const draftKey = `zhuangzi-desk-draft:${key}`;
  const [note, setNote] = useState<DeskNote>();
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const text = draft ?? note?.text ?? "";
  const dirty = text.trim() !== (note?.text ?? "");

  useEffect(() => {
    const read = () => {
      try {
        setNote(getDeskNotes()[key]);
        setReady(true);
      } catch {
        setError("无法读取本机札记。请检查存储权限和备份，现有记录未改动。");
      }
    };
    const frame = requestAnimationFrame(() => {
      read();
      try { setDraft(sessionStorage.getItem(draftKey)); } catch { /* 可直接保存到本机。 */ }
    });
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [key, draftKey]);

  const edit = (value: string | null) => {
    setDraft(value);
    setMessage("");
    setError("");
    try {
      if (!value?.trim() || value === note?.text) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, value);
    } catch {
      setError("此标签页无法暂存草稿，离开前请先保存或复制文字。");
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      setNote(await withDeskWrite(() => saveDeskNote(ids, text)));
      edit(null);
      setMessage("已存入书斋 · 对读札记");
    } catch {
      setError("未能写入，文字仍在输入框中。请检查浏览器的存储权限和可用空间。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="desk-note" id="desk-note" aria-label="共同札记">
      <header>
        <h2>共同札记</h2>
        <Link href="/bookmarks/#comparisons" className="ink-link" prefetch={false}>重读旧札 →</Link>
      </header>
      <p>只存于本机，不改各段批注。换序沿用同一则，增减段落另起一则。</p>
      <textarea rows={4} value={text} disabled={!ready} readOnly={saving} aria-label="共同札记内容"
        placeholder="把这几段放在一起，我又读出了什么？" onChange={(e) => edit(e.target.value)} />
      {note && <NoteHistory note={note} />}
      {error && <p role="alert">{error}</p>}
      <footer>
        <span role="status">
          {message || (dirty ? "草稿 · 未保存" : note ? `存于 ${new Date(note.createdAt).toLocaleString("zh-CN")}` : "")}
        </span>
        {dirty && <button type="button" disabled={saving} onClick={() => edit(null)}>舍弃草稿</button>}
        <button type="button" className="ink-action" onClick={save} disabled={saving || !text.trim() || !dirty || !ready}>
          {note ? "保存新稿 · 留存旧稿" : "存入我的书斋"}
        </button>
      </footer>
    </section>
  );
}
