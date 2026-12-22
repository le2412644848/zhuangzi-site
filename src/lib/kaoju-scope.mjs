// 服务端直出与构建期懒加载数据必须使用同一份段落筛选规则。
export function normalizeTerm(s) {
  return s.replace(/[（(][^）)]*[）)]/g, "").replace(/[\s\p{P}]/gu, "");
}

const ambiguous = new Set(["先生", "夫子", "弟子", "天下", "圣人", "君子", "是也", "所以"]);

/**
 * 旧资料的 seg 是各自译本的段序，并非本站节号。候选词必须在本节出现，
 * 在本篇只指向一节且只有一种释义；单字、泛称和其余条目留在篇级备查。
 * @typedef {import("./kaoju-utils").KaojuEntry} Entry
 * @param {Array<{id:string,original:string}>} passages
 * @param {Entry[]} entries
 * @param {Record<string,Entry[]>} candidates
 * @returns {Record<string, Entry[]>}
 */
export function scopeKaoju(passages, entries, candidates) {
  const normalized = passages.map((p) => normalizeTerm(p.original));
  const counts = new Map();
  for (const e of entries) {
    const term = normalizeTerm(e.term);
    counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return Object.fromEntries(passages.map(({ id }, i) => {
    const scoped = (candidates[id] ?? []).filter((entry) => {
      const term = normalizeTerm(entry.term);
      return [...term].length >= 2 && !ambiguous.has(term) && counts.get(term) === 1 &&
        normalized[i].includes(term) && !normalized.some((s, j) => j !== i && s.includes(term));
    });
    return [id, scoped];
  }));
}
