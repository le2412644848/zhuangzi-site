# 数据管线说明

本目录记录 `src/data/` 下数据的来源与可复现流程。

## 哪些数据是「可复现产物」

| 数据 | 生成方式 | 校验 |
| --- | --- | --- |
| `src/data/edition.json`、`src/data/reading-characters.json` | `python scripts/data/import-wikisource.py`（中文维基文库各篇固定修订版与阅读字形表） | `node scripts/validate-data.mjs`、`tests/edition.test.ts` 校核段号、正文指纹、异文位置、名句及寓言 |
| `src/data/chapters/metadata.json` | `node scripts/gen-metadata.mjs`（从各篇 chapter JSON 提取轻量元数据） | CI 中重新生成后 `git diff --exit-code` 必须无差异；`tests/data-integrity.test.ts` 校验与正文同步（含 `passageIds`） |
| `src/data/trad-map.ts` | `node scripts/gen-trad-map.mjs`（从脚本内核过的字对生成，剔除歧义字，不反推底本原字） | `tests/script-conversion.test.ts` 全语料简→繁→简往返一致性 |
| `public/data/`（懒加载译本/考据） | `node scripts/gen-lazy-data.mjs`（`npm run build` 流程内自动执行） | 产物为构建中间物（已 gitignore），`scripts/check-passage-regression.mjs` 校验 33 篇齐全 |

## 两种读本

全本 `/chapters/<id>/text/` 据中文维基文库贡献者整理的《莊子》（[来源](https://zh.wikisource.org/wiki/莊子)，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。逐篇 `revision` 可在 `https://zh.wikisource.org/w/index.php?oldid=<revision>` 核对。仅重新分段、分离异文提示和转换阅读字形，保留底本原字。异文的偏移单位为段内 Unicode 码点，不是 UTF-16。

正常构建读取仓库内的数据，不联网取书。需要复核导入时，使用 Python 3.10+、`lxml`、`requests`、`opencc-python-reimplemented==0.1.7`，脚本优先复用 `.cache/wikisource/` 并核对修订号。变更修订版或分段前，应逐条复查引用及旧链接，不能把已有的 `<id>-t序号` 改指别段。

精读 `/chapters/<id>/` 的 161 节沿用 `<id>-序号`、旧译和注释。不要按序号给全本配译注；对读只链接已核过的字句。维基文库许可不涵盖旧译注，署名、对应范围及使用许可须单独核实。

`src/data/parallels.ts` 按精读句序登记两本共用的引句。`chapterParallels()` 在两个读本内分别查找唯一出处，只忽略标点与空白，不跨删节。`src/data/reading-routes.json` 中的 `inquiry` 登记问读手记对应的全本段号，已发布的落点不要重排。`src/app/reading-routes/stories.ts` 的引文只记录篇名、段号和起讫原字（含标点）；保留串讲与原文的边界。修改后运行 `npm test -- tests/edition.test.ts tests/static-html.test.ts`。

## 内七篇译读与古注

`src/data/inner.ts` 登记各篇目录入口及《庄子集释》电子录文页码。`src/app/chapters/[id]/text/` 下的七份译读按全本段号编排。`line` 以 `【】` 标记原句中的确切词位，连同上下文须在本段唯一。`basis` 的数字是电子录文的 `#pN`，不是本站段号；引字放在 `「」` 内，本站释义另写。`compare` 用目标段原字，不能拿异文替换。语境取音另见 `src/data/classical-pinyin.ts`。

`npm test` 检查字位、语境音、繁简圈点及回指。`npm run build` 将试译、句读写入静态块，字音和词笺另出 `slips.json`；`node scripts/check-passage-regression.mjs` 核两者是否对齐。

复核古注时，将 [《庄子集释》电子录文](https://ancient-china-books.github.io/zhuangzijishi/OEBPS/Text/5783.html) 的 `5783.html` 至 `5789.html` 放在同一目录。构建后运行 `python scripts/data/check-jishi.py .cache/jishi`（目录可替换，需要 `lxml`）。脚本读取导出页实际引用的卷页，逐条在指定段落内查找引字，不联网，不跨段匹配，不做繁简归一。命中只说明引字与该电子本相符，不能代替对注家、断句和版本的考辨。

## 哪些数据是「人工整理的输入」，无生成脚本

以下文件是逐篇人工整理（录入/校订古籍文本、撰写译文与注疏）的结果，
**不存在**「重跑脚本即可再得」的生成器，修改需直接编辑并提交：

- `src/data/chapters/<id>.json`（33 篇正文、译文、题解、逐字注、批注词条）
- `src/data/kaoju.json`、`kaoju_fang.json`（篇级考据训诂）
- `src/data/passage_kaoju.json`、`passage_kaoju_fang.json`（段落级注）
- `src/data/concepts/`、`concordance.json`、`quotes.json`、`fables.json`、
  `related.json`、`timeline.json`、`map-locations.json`、`reading-routes.json`

这些是本站的核心资产（约 6MB 手工整理内容），改动走正常代码评审。

## 一次性导入脚本（archive/）

`archive/` 下的 Python 脚本与 `annotate-chapters.js` 是整理期的一次性导入/修补工具
（不在 lint / 构建 / 测试范围内）：

- 硬编码了机器本地绝对路径（`C:/Users/Administrator/...`），在其他机器/CI 无法运行；
- 部分脚本含测试串（如 `up_test.py` 会把 `TEST_COMMENTARY_27` 写进正文）——
  **禁止重跑**，它们的数据已通过评审入库；
- 保留在仓库仅作整理过程的审计痕迹。

若将来需要再次导入外部数据，请为每篇 chapter JSON 编写**幂等**的转换脚本
（以 passage id 为键做 upsert，不依赖绝对路径），并配套数据完整性测试。

## 新增/修改数据时的流程

1. 直接编辑人工整理数据（见上）；
2. 重跑受影响的可复现产物：`node scripts/gen-metadata.mjs`（如改篇目结构）；
3. 本地 `npm run verify`（typecheck + lint + 数据校验 + 全部测试）与 `npm run build`；
4. 推分支走 CI：CI 会在 `verify` job 中校验 `metadata.json` 与生成器一致。
