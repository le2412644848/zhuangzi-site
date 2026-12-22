"use client";

import { useSyncExternalStore } from "react";

import { validSelection } from "./desk";

const KEY = "zhuangzi-desk";
const RANGES = `${KEY}-ranges`;
interface Tray {
  ids: string[];
  ranges: Record<string, [number, number]>;
}
let current: Tray | undefined;
const empty: Tray = { ids: [], ranges: {} };
const listeners = new Set<() => void>();

// 检索只留下原文的起止字位，不保存查询词。按段号跟随换序，移去时一并清掉。
function selection(ids: string[], ranges: Tray["ranges"]): Tray {
  const kept: Tray["ranges"] = {};
  for (const id of ids) {
    const span = ranges?.[id];
    if (Array.isArray(span) && span.length === 2 && span.every(Number.isSafeInteger) &&
        span[0] >= 0 && span[0] < span[1]) kept[id] = span;
  }
  return { ids, ranges: kept };
}

function snapshot() {
  if (current) return current;
  let ids: string[] = [];
  let ranges: Tray["ranges"] = {};
  try {
    const session = sessionStorage.getItem(KEY);
    const saved = (session ?? localStorage.getItem(KEY))?.split(",");
    if (validSelection(saved)) ids = saved;
    if (session) ranges = JSON.parse(sessionStorage.getItem(RANGES) ?? "{}");
  } catch { /* 旧案或字位损坏时仍可按段号打开。 */ }
  current = selection(ids, ranges);
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useDesk() {
  return useSyncExternalStore(subscribe, snapshot, () => empty);
}

// 同时打开几卷，各标签页互不抢案。新会话从最近一次主动选段恢复，预览外来链接不写入。
export function setDesk(ids: string[], ranges: Tray["ranges"]) {
  if (!validSelection(ids)) return;
  current = selection(ids, ranges);
  try {
    sessionStorage.setItem(KEY, ids.join(","));
    sessionStorage.setItem(RANGES, JSON.stringify(current.ranges));
  } catch { /* 禁用会话存储时，仍可在站内选段。 */ }
  try {
    localStorage.setItem(KEY, ids.join(","));
  } catch { /* 不影响当前书案。 */ }
  for (const notify of listeners) notify();
}
