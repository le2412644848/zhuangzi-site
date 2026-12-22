/**
 * kaoju 纯函数与类型（无数据 import，客户端安全）
 * 数据查询请用 @/lib/kaoju（仅服务端组件使用）
 */

import { normalizeTerm } from "./kaoju-scope.mjs";

export { normalizeTerm };

export interface KaojuCitation {
  author: string;
  quote: string;
  source: string;
}

export interface KaojuEntry {
  seq: number;
  seg: number;
  term: string;
  explanation: string;
  citations: KaojuCitation[];
}

export type KaojuMap = Record<string, KaojuEntry[]>;
export type PassageKaojuMap = Record<string, Record<string, KaojuEntry[]>>;

/** 只查本节唯一的同词注，不把长句中的任一词当作整句释义。 */
export function findKaoju(list: KaojuEntry[] | undefined, term: string): KaojuEntry | null {
  if (!list || !term) return null;
  const nt = normalizeTerm(term);
  if ([...nt].length < 2) return null;
  const matches = list.filter((e) => normalizeTerm(e.term) === nt);
  return matches.length === 1 ? matches[0]! : null;
}
