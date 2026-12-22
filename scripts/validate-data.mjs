/**
 * 构建期数据形状校验（TODO 3.10 落地）。
 *
 * 用 scripts/data-schema.mjs 的 Zod Schema 对 src/data/ 全部 JSON
 * 做 safeParse。此前这些数据经 `as Chapter` 等未校验断言进入应用，
 * 形状变化只会在运行时静默少内容；本脚本把校验提前到构建期，
 * 任何形状不合规都直接中断构建。
 *
 * 运行：node scripts/validate-data.mjs（已接入 npm run build / verify）
 */
import { readdirSync,readFileSync } from "node:fs";
import { dirname,join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import {
  Chapter,
  Concept,
  ConcordanceWord,
  Edition,
  Fable,
  KaojuMap,
  MapLocation,
  PassageKaojuMap,
  Quote,
  ReadingRoute,
  RelatedPassage,
  TimelineEntry,
} from "./data-schema.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "src", "data");

const readJson = (p) => JSON.parse(readFileSync(join(DATA, p), "utf8"));
const zArrayOf = (schema) => z.array(schema);

const failures = [];
const check = (label, data, schema) => {
  const r = schema.safeParse(data);
  if (r.success) {
    console.log(`  ✅ ${label}`);
    return r.data;
  }
  console.error(`  ❌ ${label}`);
  for (const issue of r.error.issues.slice(0, 8)) {
    console.error(`     ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
  failures.push(label);
  return null;
};

console.log("— 篇章数据 —");
const chapters = [];
for (const f of readdirSync(join(DATA, "chapters")).filter((x) => /^\d{2}-.+\.json$/.test(x))) {
  const chapter = check(`chapters/${f}`, readJson(`chapters/${f}`), Chapter);
  if (chapter) chapters.push(chapter);
}
const edition = check("edition.json", readJson("edition.json"), Edition);

console.log("— 概念 / 考据 —");
check("concepts/index.json", readJson("concepts/index.json").concepts, zArrayOf(Concept));
check("kaoju.json", readJson("kaoju.json"), KaojuMap);
check("kaoju_fang.json", readJson("kaoju_fang.json"), KaojuMap);
check("passage_kaoju.json", readJson("passage_kaoju.json"), PassageKaojuMap);
check("passage_kaoju_fang.json", readJson("passage_kaoju_fang.json"), PassageKaojuMap);

console.log("— 其他语料 —");
const quotes = check("quotes.json", readJson("quotes.json").quotes, zArrayOf(Quote));
const fables = check("fables.json", readJson("fables.json").fables, zArrayOf(Fable));
check("related.json", readJson("related.json").conceptMap, z.record(z.string(), z.array(RelatedPassage)));
check("concordance.json", readJson("concordance.json").words, zArrayOf(ConcordanceWord));
check("timeline.json", readJson("timeline.json"), zArrayOf(TimelineEntry));
check("map-locations.json", readJson("map-locations.json"), zArrayOf(MapLocation));
const routes = check("reading-routes.json", readJson("reading-routes.json").routes, zArrayOf(ReadingRoute));

if (failures.length > 0) {
  console.error(`\n❌ 数据校验失败 ${failures.length} 项：${failures.join("、")}`);
  console.error("   数据形状与 scripts/data-schema.mjs 不一致，构建中止。");
  process.exit(1);
}
// 出处校验不使用通假、搜索别名或模糊匹配，也不允许跨省略号拼接引文。
const glyphs = readJson("reading-characters.json");
const normalize = (s) => Array.from(s, (c) => glyphs[c] ?? c).join("")
  .replace(/…+|\.{3,}/g, "\0").replace(/[\p{P}\s]/gu, "");
const originals = new Map();
let count = 0;
let variants = 0;
for (const chapter of chapters) {
  const base = edition[chapter.order - 1];
  if (base?.id !== chapter.id || normalize(base.source) !== chapter.title) throw new Error(`篇次错误：${chapter.title}`);
  for (const p of chapter.passages) originals.set(p.id, normalize(p.original));
  for (const [i, p] of base.paragraphs.entries()) {
    if (p.id !== `${chapter.id}-t${i + 1}` || originals.has(p.id)) throw new Error(`底本段号错误：${p.id}`);
    originals.set(p.id, normalize(p.text));
    count += p.text.match(/\p{Script=Han}/gu)?.length ?? 0;
    let end = 0;
    for (const [at, lemma] of p.variants ?? []) {
      if (at < end || ![...p.text].slice(at).join("").startsWith(lemma)) throw new Error(`异文错位：${p.id} ${lemma}`);
      end = at + [...lemma].length;
      variants++;
    }
  }
}
const routeIds = new Set();
const notes = new Set();
for (const { id, chapters: ids, inquiry } of routes) {
  if (routeIds.has(id) || ids.some((cid) => !edition.some((ch) => ch.id === cid))) {
    throw new Error(`阅读路线重复或篇目不存在：${id}`);
  }
  routeIds.add(id);
  if (!inquiry) continue;
  const passage = `${inquiry.chapterId}-t${inquiry.paragraph}`;
  if (!ids.includes(inquiry.chapterId) || !originals.has(passage) || notes.has(passage)) {
    throw new Error(`问读手记段落不存在或与其他问读共用：${id} → ${passage}`);
  }
  notes.add(passage);
}
for (const row of [...quotes, ...fables]) {
  const key = normalize(row.text ?? row.anchor);
  const ch = chapters.find((c) => c.id === row.chapterId);
  if (!key || key.includes("\0") || ch?.title !== row.chapter || !row.passageId.startsWith(`${row.chapterId}-`) ||
      !originals.get(row.passageId)?.includes(key)) {
    throw new Error(`未找到连续原文：${row.id} → ${row.passageId} ${key}`);
  }
}
for (const story of fables) {
  const chapter = edition.find((ch) => ch.id === story.chapterId);
  const key = normalize(story.fullAnchor ?? story.anchor);
  const matches = chapter.paragraphs.filter((p) => originals.get(p.id).includes(key));
  if (!key || key.includes("\0") || matches.length !== 1) {
    throw new Error(`寓言全本定位不唯一：${story.name} → ${key}（${matches.length} 处）`);
  }
}
console.log(`\n✅ 全本 ${edition.length} 篇 / ${count} 字 / ${variants} 处异文；${quotes.length} 句与 ${fables.length} 则寓言均有连续原文`);
console.log(`✅ ${routes.length} 条阅读路线，${notes.size} 条问读各有独立的全本手记落点`);
