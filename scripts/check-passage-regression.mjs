/**
 * P0-1.1 章节页减重 · 产物级功能回归检查。
 *
 *  - 章节页 HTML：工具条收拢（展开后的操作由 smoke 检查）、data-passage-root、原文/译文/
 *    pinyin-original、annotation-panel、多译本/考据折叠 summary、逐字注按钮
 *  - 懒加载数据：public/data 已复制进 out/，33 篇译本+考据 JSON 格式正确
 *  - 默认交互状态与 server HTML 一致（split/pinyin 类不出现、批注面板隐藏）
 */
import { existsSync, readdirSync,readFileSync } from "node:fs";
import { dirname,join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log(`  ✅ ${msg}`);
  else {
    console.error(`  ❌ ${msg}`);
    failures++;
  }
};

// 1) 章节页结构
const qiwu = readFileSync(join(OUT, "chapters", "02-qiwu-lun", "index.html"), "utf8");
console.log("— 章节页 02-qiwu-lun 结构 —");
ok(qiwu.includes('data-passage-root'), "data-passage-root 存在");
ok((qiwu.match(/aria-label="(?:收藏|取消收藏)"/g) || []).length >= 1, "收藏按钮");
ok((qiwu.match(/aria-label="批注"/g) || []).length >= 1, "批注按钮");
const chapterDirs = readdirSync(join(OUT, "chapters")).filter((id) => /^\d\d-/.test(id));
const sections = chapterDirs.flatMap((id) => {
  const page = readFileSync(join(OUT, "chapters", id, "index.html"), "utf8");
  return page.split(/ id="passage-[a-z0-9-]+"/).slice(1);
});
ok(chapterDirs.length === 33 && sections.length === 161, "三十三篇、161 节旧锚点");
ok(sections.every((s) => s.includes('aria-label="展开本节工具"') && !s.includes('aria-label="分栏对照"')), "每节首屏仅展示常用工具");
ok(sections.every((s) => /<details class="translation-block[^"]*"><summary>参考译文/.test(s)
  && s.includes("<details><summary>逐字注、章旨与考据</summary>")), "译文和注疏分别收拢");
ok(sections.every((s) => s.includes('class="study-parallel ')), "每节有全本引句链接");
ok(qiwu.includes("annotated-original"), "注释版原文容器");
ok(qiwu.includes("pinyin-original"), "拼音槽容器");
ok(qiwu.includes("annotation-panel"), "批注面板容器");
ok(qiwu.includes("多译本对照"), "多译本对照折叠");
ok(qiwu.includes("陈鼓应注"), "陈鼓应注折叠");
ok(qiwu.includes("查看注释"), "逐字注按钮（WordTooltip）");
ok(qiwu.includes("passage-grid"), "分栏网格容器");
ok(!qiwu.includes("split-view"), "初始无 split-view 类（hydration 一致）");
ok(!qiwu.includes("pinyin-on"), "初始无 pinyin-on 类");
// 1b) 静态块：正文只在 HTML 里出现一次，不进内联 RSC 载荷
console.log("— 静态块（正文不重复进 RSC 载荷）—");
const rscOf = (html) => {
  const chunks = [];
  for (const [, body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    let pos = 0;
    while ((pos = body.indexOf('self.__next_f.push([1,"', pos)) !== -1) {
      const strStart = pos + 'self.__next_f.push([1,'.length;
      let i = strStart + 1;
      while (i < body.length) {
        if (body[i] === "\\") i += 2;
        else if (body[i] === '"') break;
        else i++;
      }
      chunks.push(JSON.parse(body.slice(strStart, i + 1)));
      pos = i + 1;
    }
  }
  return chunks.join("");
};
const qiwuBlocks = JSON.parse(readFileSync(join(OUT, "chapters", "02-qiwu-lun", "blocks.json"), "utf8"));
const qiwuRsc = rscOf(qiwu);
// 取首段原文中段的一截（开头 12 字会作为目录短标题进 ChapterTOC 的 props）
const SAMPLE = qiwuBlocks["02-qiwu-lun-1-o"].replace(/<[^>]+>/g, "").slice(20, 36);
ok(qiwu.replace(/<script[\s\S]*?<\/script>/g, "").includes(SAMPLE), "原文在 HTML 中直出");
ok(!qiwuRsc.includes(SAMPLE), "原文不在内联 RSC 载荷中");
ok(!qiwuRsc.includes("查看注释"), "逐字注不再是逐词客户端岛（RSC 中无其 props）");
ok(qiwu.includes('data-sb="/chapters/02-qiwu-lun/blocks.json#head"'), "篇首静态块标记");
ok(["head", "nav", "02-qiwu-lun-1-o", "02-qiwu-lun-1-t"].every((k) => typeof qiwuBlocks[k] === "string" && qiwuBlocks[k].length > 0), "blocks.json 含篇首/导航/首段原文与译文");
ok(!("ld" in qiwuBlocks), "blocks.json 不含 JSON-LD（仅 HTML 直出）");
ok((qiwu.match(/<script type="application\/ld\+json"/g) || []).length >= 1 && qiwu.includes('"BreadcrumbList"'), "章节页 JSON-LD（含面包屑）仍直出");
const daoHtml = readFileSync(join(OUT, "concepts", "dao", "index.html"), "utf8");
const daoBlocks = JSON.parse(readFileSync(join(OUT, "concepts", "dao", "blocks.json"), "utf8"));
ok(typeof daoBlocks.body === "string" && daoBlocks.body.includes("<h1"), "概念页 blocks.json 含正文");
ok(daoHtml.includes("<h1") && !rscOf(daoHtml).includes("相关段落"), "概念页正文直出且不进 RSC 载荷");
ok(daoHtml.includes('"DefinedTerm"') && daoHtml.includes('"BreadcrumbList"'), "概念页 JSON-LD 仍直出");
// 列表页同样走静态块
for (const [route, marker, sample] of [
  ["chapters", "body", "入门首选"],
  ["concepts", "grid", "个核心哲学概念"],
]) {
  const html = readFileSync(join(OUT, route, "index.html"), "utf8");
  const blocks = JSON.parse(readFileSync(join(OUT, route, "blocks.json"), "utf8"));
  ok(html.includes(`data-sb="/${route}/blocks.json#${marker}"`) && html.includes(blocks[marker]), `/${route} 列表正文直出且与 blocks.json 一致`);
  ok(!rscOf(html).includes(sample), `/${route} 列表正文不进 RSC 载荷`);
  ok(html.includes('<script type="application/ld+json"') && !("ld" in blocks), `/${route} JSON-LD 仍直出`);
}
// 直出的 HTML 与 blocks.json 必须是同一份内容（客户端路由进入与直接加载看到的 DOM 一致）
ok(Object.values(qiwuBlocks).every((html) => qiwu.includes(html)), "章节页每个静态块的直出内容与 blocks.json 逐字节一致");

const routes = JSON.parse(readFileSync(join(ROOT, "src", "data", "reading-routes.json"), "utf8")).routes;
const home = readFileSync(join(OUT, "index.html"), "utf8");
const catalog = readFileSync(join(OUT, "chapters", "index.html"), "utf8");
const routeIndex = readFileSync(join(OUT, "reading-routes", "index.html"), "utf8");
const sitemap = readFileSync(join(OUT, "sitemap.xml"), "utf8");
for (const { id, inquiry } of routes) {
  if (!inquiry) continue;
  const path = `/reading-routes/${id}/`;
  const dir = join(OUT, path);
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const { story, reply } = JSON.parse(readFileSync(join(dir, "blocks.json"), "utf8"));
  const rsc = rscOf(html);
  const quotes = [...(story + reply).matchAll(/<blockquote [^>]*>([^<]+)<\/blockquote>/g)];
  const target = `#passage-${inquiry.chapterId}-t${inquiry.paragraph}`;
  const editions = ["", "text"].map((sub) => readFileSync(join(OUT, "chapters", inquiry.chapterId, sub, "index.html"), "utf8"));
  ok([home, catalog, routeIndex, ...editions].every((page) => page.includes(`href="${path}"`)) &&
    sitemap.includes(`${path}</loc>`) && html.includes('"BreadcrumbList"'),
    `${inquiry.name}：首页、篇目、两种读本、主题图录、站点地图与面包屑齐全`);
  ok([story, reply].every((block) => html.includes(block) && block.includes(target)) &&
    quotes.length > 0 && quotes.every(([, text]) => !rsc.includes(text)),
    `${inquiry.name}：问答回指同一段，${quotes.length} 处引文直出且不进 RSC`);
}

let fullCount = 0;
let studyCount = 0;
let slipCount = 0;
const badStudies = [];
const badText = [];
for (const id of chapterDirs) {
  const dir = join(OUT, "chapters", id, "text");
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const blocks = JSON.parse(readFileSync(join(dir, "blocks.json"), "utf8"));
  const rsc = rscOf(html);
  const sheetPath = join(dir, "slips.json");
  const inner = /^0[1-7]-/.test(id);
  const sheet = existsSync(sheetPath) ? JSON.parse(readFileSync(sheetPath, "utf8")) : null;
  if (inner) {
    const count = Object.keys(blocks).length - 1;
    ok(html.includes(`data-slips="/chapters/${id}/text/slips.json"`) &&
      Object.keys(sheet?.entries ?? {}).length === count && Object.keys(sheet?.readings ?? {}).length === count &&
      !sheet?.studies && !html.includes("data-readings="), `${id} ${count} 段共用篇级字音和词笺，不重复传输译读`);
  } else if (sheet || html.includes("data-slips=") || html.includes("passage-study")) {
    badStudies.push(id);
  }
  for (const [pid, block] of Object.entries(blocks)) {
    if (pid === "head") continue;
    const text = /<p class="original-text\b[^"]*">([\s\S]*?)<\/p>/.exec(block)?.[1].replace(/<[^>]+>/g, "");
    if (!text || !html.includes(block) || rsc.includes(text)) badText.push(pid);
    if (inner) {
      const translation = /<p class="translation-text\b[^"]*">([^<]+)<\/p>/.exec(block)?.[1];
      const turn = /<h3>句读<\/h3><p>([^<]+)<\/p>/.exec(block)?.[1];
      const sounds = sheet?.readings?.[pid]?.split(" ");
      const words = sheet?.entries?.[pid] ?? [];
      const marks = new Map([...block.matchAll(/data-slip="(\d+)"[^>]*>([^<]+)<\/span>/gu)]
        .map(([, start, term]) => [Number(start), term]));
      const aligned = sounds?.length === [...(text ?? "")].length && words.length && marks.size === words.length &&
        words.every((w) => marks.get(w.start) === w.display[1] && sounds.slice(w.start, w.end).join(" ") === w.sound);
      if (!aligned || !translation || !turn || rsc.includes(translation) || rsc.includes(turn) ||
          (id === "03-yangsheng-zhu" && !block.includes('class="text-parallels'))) badStudies.push(pid);
      studyCount++;
      slipCount += marks.size;
    }
    fullCount++;
  }
}
ok(fullCount === 691 && badText.length === 0, `全本 ${fullCount} 段 HTML 与静态块一致，RSC 不含整段正文 ${badText.join("、")}`);
ok(studyCount === 146 && !badStudies.length,
  `内七篇 ${studyCount} 段译读直出且不进 RSC，${slipCount} 则笺的词位和字音与静态原文一致 ${badStudies.join("、")}`);
// 属性名不得被改写成错误名字（逐块与 React 渲染比对在 tests/static-html.test.ts；这里对全部产物兜底）
const BAD_ATTR = /^(classname|htmlfor|strokewidth|strokelinecap|strokelinejoin|fillrule|cliprule|clippath|xlinkhref|viewbox|charset|dangerouslysetinnerhtml|suppresshydrationwarning|key|ref|children|on[a-z]+)$/;
const badAttrs = new Set();
const walk = (dir) => {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, name.name);
    if (name.isDirectory()) walk(full);
    else if (name.name === "blocks.json") {
      for (const html of Object.values(JSON.parse(readFileSync(full, "utf8")))) {
        for (const tag of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
          for (const m of tag[0].matchAll(/\s([a-zA-Z:-]+)=/g)) if (BAD_ATTR.test(m[1])) badAttrs.add(m[1]);
        }
        if (/\[object Object\]|>undefined<|="undefined"/.test(html)) badAttrs.add("[object/undefined 泄漏]");
      }
    }
  }
};
walk(join(OUT, "chapters"));
walk(join(OUT, "concepts"));
walk(join(OUT, "reading-routes"));
ok(badAttrs.size === 0, `全部 blocks.json 无错误属性名${badAttrs.size ? "：" + [...badAttrs].join(", ") : ""}`);
// 工具条图标 sprite：每个图标的 path 全页只定义一次
ok((qiwu.match(/<symbol id="tb-star"/g) || []).length === 1, "工具条 sprite 只出现一次");
ok((qiwu.match(/<use href="#tb-star"/g) || []).length === (qiwu.match(/<section [^>]*data-passage-root/g) || []).length, "每段工具条引用 sprite 而非内联 path");
ok(!qiwu.includes('placeholder="写下你的感悟'), "批注面板不再随首屏直出（首次打开时加载）");
const BUDGET_RSC = 90 * 1024;
ok(qiwuRsc.length < BUDGET_RSC, `章节页内联 RSC ${(qiwuRsc.length / 1024).toFixed(1)}KB < 90KB`);

// 2) 懒加载数据
console.log("— 懒加载数据 —");
const dataOut = join(OUT, "data");
ok(existsSync(dataOut), "out/data 存在");
const tFiles = readdirSync(join(dataOut, "translations")).filter((f) => f.endsWith(".json"));
const kFiles = readdirSync(join(dataOut, "kaoju")).filter((f) => f.endsWith(".json"));
ok(tFiles.length === 33, `译本 JSON ${tFiles.length}/33 篇`);
ok(kFiles.length === 33, `考据 JSON ${kFiles.length}/33 篇`);
const t02 = JSON.parse(readFileSync(join(dataOut, "translations", "02-qiwu-lun.json"), "utf8"));
const pids = Object.keys(t02);
ok(pids.length > 0, `齐物论译本覆盖 ${pids.length} 段`);
ok(pids.every((pid) => t02[pid].default && Array.isArray(t02[pid].versions)), "译本条目结构（default+versions）");
const k02 = JSON.parse(readFileSync(join(dataOut, "kaoju", "02-qiwu-lun.json"), "utf8"));
ok(Array.isArray(k02.entries.chen) && k02.entries.chen.length > 0, `篇级陈鼓应词条 ${k02.entries.chen.length} 条`);
ok(Array.isArray(k02.entries.fang) && k02.entries.fang.length > 0, `篇级方勇词条 ${k02.entries.fang.length} 条`);
ok(Object.keys(k02.passages).length > 0, `段落级考据覆盖 ${Object.keys(k02.passages).length} 段`);
// 3) 首页仍正常
console.log("— 首页 —");
ok(home.includes("莊子"), "首页标题");
ok(home.includes("site-header"), "导航 header");
ok(home.includes("site-footer"), "页脚 footer");

console.log(failures === 0 ? "\n✅ P0-1.1 产物回归检查全部通过" : `\n❌ ${failures} 项失败`);
process.exit(failures === 0 ? 0 : 1);
