/**
 * 生成「按需加载」的懒加载数据（章节页首屏减重 v3）。
 *
 * 背景：静态导出下 RSC payload 始终包含整页树（HTML 之外的第二份全文），
 * 译本对照与段落考据这类「展开才看」的内容如果全部直出，首屏 HTML 会
 * 携带两三百 KB 的冗余。本脚本在构建期把这两类数据按篇拆成独立 JSON
 * （public/data/…），客户端组件在用户展开对应折叠区时才 fetch ——
 * 首屏只出现「有几个版本 / 几条注」的数字。
 *
 * 产物（均不进首屏 bundle）：
 *   public/data/search-index.json
 *     全文检索与跨篇互证共用的精读索引；同时供独立的按需回退模块读取。
 *   public/data/catalog-index.json
 *     检索与命令台的题名索引，不含篇末结语、概念长文及名句译文。
 *   public/data/translations/<chapterId>.json
 *     { [passageId]: { default: string, versions: {translator,text}[] } }
 *   public/data/kaoju/<chapterId>.json
 *     { entries: { chen: KaojuEntry[], fang: KaojuEntry[] },
 *       passages: { [passageId]: { chen: number[], fang: number[] } } }  // 各自篇级表的下标
 *
 * 运行：node scripts/gen-lazy-data.mjs（npm run build 流程内自动执行）
 */
import { existsSync, mkdirSync, readdirSync,readFileSync, writeFileSync } from "node:fs";
import { dirname,join } from "node:path";
import { fileURLToPath } from "node:url";

import { scopeKaoju } from "../src/lib/kaoju-scope.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "src", "data");
const OUT_DIR = join(ROOT, "public", "data");
const searchOnly = process.argv.includes("--search-only");

const readJson = (p) => JSON.parse(readFileSync(join(DATA, p), "utf8"));

const chaptersDir = join(DATA, "chapters");
const chapterFiles = existsSync(chaptersDir)
  ? readdirSync(chaptersDir).filter((f) => /^\d{2}-.+\.json$/.test(f)).sort()
  : [];

const chapters = chapterFiles.map((file) => readJson(join("chapters", file)));
const searchIndex = chapters.map(({ id, title, category, passages }) => ({
  id, title, category,
  passages: passages.map((p) => ({
    id: p.id, o: p.original, t: p.translation,
    ...(p.concepts?.length ? { c: p.concepts } : {}),
  })),
}));
const sJson = JSON.stringify(searchIndex);
const indexFile = join(OUT_DIR, "search-index.json");
if (!existsSync(indexFile) || readFileSync(indexFile, "utf8") !== sJson) {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(indexFile, sJson);
  console.log(`[gen-lazy-data] 已生成搜索索引 search-index.json(${(Buffer.byteLength(sJson) / 1024).toFixed(0)}KB)`);
}
const catalog = JSON.stringify({
  chapters: readJson("chapters/metadata.json").map(({ id, title, category, summary }) =>
    ({ id, title, category, summary })),
  concepts: readJson("concepts/index.json").concepts.map(({ id, name, summary }) => ({ id, name, summary })),
  quotes: readJson("quotes.json").quotes.map(({ id, text, theme, chapter, passageId, chapterId, explanation }) =>
    ({ id, text, theme, chapter, passageId, chapterId, explanation })),
});
const catalogFile = join(OUT_DIR, "catalog-index.json");
if (!existsSync(catalogFile) || readFileSync(catalogFile, "utf8") !== catalog) writeFileSync(catalogFile, catalog);
// 本机记录校验只需要两个读本的篇段上限，不把原文和提要带进共享 JS。
const fullCounts = new Map(readJson("edition.json").map((ch) => [ch.id, ch.paragraphs.length]));
const bounds = JSON.stringify(Object.fromEntries(chapters.map((ch) =>
  [ch.id, [ch.passages.length, fullCounts.get(ch.id)]])));
const boundsFile = join(OUT_DIR, "passage-bounds.json");
if (!existsSync(boundsFile) || readFileSync(boundsFile, "utf8") !== bounds) writeFileSync(boundsFile, bounds);
if (searchOnly) process.exit(0);

const kaoju = readJson("kaoju.json");
const kaojuFang = readJson("kaoju_fang.json");
const passageKaoju = readJson("passage_kaoju.json");
const passageKaojuFang = readJson("passage_kaoju_fang.json");

mkdirSync(join(OUT_DIR, "translations"), { recursive: true });
mkdirSync(join(OUT_DIR, "kaoju"), { recursive: true });

// 旧词条的 seq 在同一篇内会重号。按完整内容核对，绝不按序号或词头猜注。
function noteIndices(entries, chapterId) {
  const positions = new Map(entries.map((entry, i) => [JSON.stringify(entry), i]));
  return (entry) => {
    const index = positions.get(JSON.stringify(entry));
    if (index === undefined) throw new Error(`${chapterId} 篇级表中找不到相同的「${entry.term}」注文`);
    return index;
  };
}

let tBytes = 0;
let kBytes = 0;
for (const chapter of chapters) {
  const chapterId = chapter.id;
  const key = chapterId.split("-")[0];

  // 译本：仅保留 passageId → 全部版本（含默认白话，作为对照基准）
  const translations = {};
  for (const p of chapter.passages ?? []) {
    if (p.translations && p.translations.length > 0) {
      translations[p.id] = {
        default: p.translation,
        versions: p.translations,
      };
    }
  }
  const tJson = JSON.stringify(translations);
  if (Object.keys(translations).length > 0) {
    writeFileSync(join(OUT_DIR, "translations", `${chapterId}.json`), tJson);
    tBytes += Buffer.byteLength(tJson);
  }

  // 考据：篇级词条（陈鼓应+方勇）+ 段落级注（陈鼓应+方勇）
  const entries = {
    chen: kaoju[key] ?? [],
    fang: kaojuFang[key] ?? [],
  };
  const passages = {};
  const pk = scopeKaoju(chapter.passages, entries.chen, passageKaoju[key] ?? {});
  const pkf = scopeKaoju(chapter.passages, entries.fang, passageKaojuFang[key] ?? {});
  const chenIndex = noteIndices(entries.chen, chapterId);
  const fangIndex = noteIndices(entries.fang, chapterId);
  for (const { id: pid } of chapter.passages) {
    passages[pid] = {
      chen: pk[pid].map(chenIndex),
      fang: pkf[pid].map(fangIndex),
    };
  }
  const kJson = JSON.stringify({ entries, passages });
  writeFileSync(join(OUT_DIR, "kaoju", `${chapterId}.json`), kJson);
  kBytes += Buffer.byteLength(kJson);
}

console.log(
  `[gen-lazy-data] 已生成 ${chapterFiles.length} 篇译本(${(tBytes / 1024).toFixed(0)}KB) + 考据(${(kBytes / 1024).toFixed(0)}KB) 懒加载数据 → public/data/`
);
