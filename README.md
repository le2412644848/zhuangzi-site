# 莊子數位典藏

《庄子》三十三篇分为「全本原文」与「选段精读」两个读本。可按篇目、题画、名句、寓言或典故查找原文，
也可以从「一问 · 多篇」读起，沿着引句跨篇对读。

* 技术栈：Next.js 16（App Router）· TypeScript · Tailwind CSS v4
* 交付形态：`output: "export"` 全静态导出，部署于 Cloudflare Pages
* 全本：中文维基文库 33 篇固定修订版，共 691 段、65,160 个汉字、498 处异文
* 精读：旧录 161 节，保留原节号、参考译文、逐字注与考据资料，不是全本逐段译注

### 会通 · 查一个词，读几处原文

* `/search/?q=有用与无用`：篇名、概念、寓言、名句、问读与对读按题名和关联词检索，不把编辑题签当成引文。点「只看字面用例」排除通检、异文等关联。
* `/concordance/?q=道` 与 `/heatmap/`：全本 359 次、201 段，精读 62 次、39 节。简繁合计，按起字位置计次，不跨标点、删节或段界。点篇名可回查该篇各段。词表选录 193 项，表外字词也可查。
* `/concepts/dao/` →「并排对读选句」：摘句与原段一一对应。也可从检索结果或篇章工具「加入对读」。当前标签页会记住检索命中的字位，复制链接只带 2–3 个段号。换序共用札记，增减段落另存。草稿限当前标签页，保存后可在 `/bookmarks/#comparisons` 重读、备份和合入旧稿。
* `/reading-path/`：时间、兴趣、阅读基础即时生成 75 种选读组合，不请求 AI。不限时间时优先提供续读；短读与查阅不改通读书签。

### V3.6 精研 · 内七篇逐段译读

* 从 `/chapters/?view=gallery` 的「句读」读内七篇，「问读」另入主题路线。内篇全本 146 段均有本站试译和句读。623 则随文笺中 502 则附《庄子集释》电子录文出处，818 处引文按录文段号核对。外篇、杂篇仍为原文与异文；旧精读的 161 节独立编号，原译不被新译替换。
* 两种读本均可在篇首「版本说明」点引句查全本。后退时回到展开的说明和原链接，前进重新标亮引句。查阅不改通读书签，点「从此处通读」才接续当前段。
* `/chapters/01-xiaoyao-you/text/?find=不龟手#passage-01-xiaoyao-you-t13`：点「不龟手」辨读 `jūn`，对照第十四段同一张药方的另一种用处。随文笺共设 223 处对读，同篇原句并列，109 处跨篇对读可跳回原段。
* `/chapters/04-renjian-shi/text/?find=敢问心斋#passage-04-renjian-shi-t9`：三处「心斋」分别是纠正、追问和回答。点问句中的「心斋」转到《大宗师》「何谓坐忘」，看这次是谁在问。
* `/chapters/03-yangsheng-zhu/text/?find=每至于族#passage-03-yangsheng-zhu-t4`：点「族」对照第三段的「族庖」，点「视为止」转读《达生》。青线查义，朱线辨读，点线标底本异文。键盘用 Enter 或空格开笺，Esc 收笺回到原字。
* 音节按 Unicode 码点排齐。`src/data/classical-pinyin.ts` 只在指定读本、段号及词组校音；其余按普通话词典推读，不代表全书已经校定。取音、异读与出处见 `/attributions/#readings`。

### 从《山木》试读

* `/chapters/20-shanmu/text/`：清简阅读。点段号看异文、收藏和批注，切到繁体可核对底本原字。
* `/chapters/20-shanmu/`：选段精读。第 1、2 节与全本按引句互链，不按段号套用译注。
* `/reading-routes/wuyong/`：从大瓠、栎社树读到木与雁。手记和《山木》全本第 2 段批注相通，改写保留旧稿。
* `/bookmarks/`、`/report/`：浏览记录、续读位置与读毕状态分开保存。读毕需在篇末手动标记，两个读本互不覆盖。

### 对读与问读

三十三篇精读都默认收起旧译和考据。点节号旁的全本段号查原句，反向点全本标「读」的段号回到对应精读。合录的选段按原句出现次序列出多个入口，不把译注移到全本。

从首页或 `/reading-routes/` 选一问。每问含三幕、留笔、展开下文、读本比较与余问；手记沿用全本批注，书斋可回到 `#pause`。

| 问读 | 路径 | 手记对应原段 |
| --- | --- | --- |
| 庄周梦蝶 | `/reading-routes/mengdie/` | 齐物论 31 |
| 濠梁之辩 | `/reading-routes/haoliang/` | 秋水 27 |
| 相忘于江湖 | `/reading-routes/xiangwang/` | 大宗师 7 |
| 鼓盆而歌 | `/reading-routes/gupen/` | 至乐 6 |
| 有用与无用 | `/reading-routes/wuyong/` | 山木 2 |

### 四时山水与私人书斋

* 首页默认按本机月份换景：3–5 月《游春图》、6–8 月《夏山图》、9–11 月《鹊华秋色图》、12–2 月《渔村小雪图》。可固定一幅或选「原景」回到夏珪《溪山清远图》。首屏仅加载当前尺寸与配色的改编图，点「展卷」才请求画心。出处与许可见 `/attributions/#landscape`。
* `/report/` 的「南华读书图」从最近有记录的一篇展开。横滑画面、按左右键或选篇名翻卷，分别续读全本与精读。`/report/#seals` 的「阅」与「研」只认手动读毕，不把旧版 `progress: 100` 视作读完。
* `/report/#almanac` 按本地日历汇总研读日期，同日跨篇或换读本不重复计天。每稿按保存年份归档；概念只来自摘藏、眉批所在段落及其有引句的对读关系。查原文再返回会恢复卷页、年份与原入口。
* 手卷和年鉴在浏览器中根据现有记录生成，不另存活动日志，也不补算已丢失的日期。浏览器、域名或端口不同，书斋数据不互通。换设备或清除站点数据前可在 `/bookmarks/` 备份。同步码与备份包含旧稿，未经加密，请勿公开。
* 查阅名句、问读或搜索结果不移动通读书签。段落批注和问读回答各自暂存草稿，限当前标签页；重新打开批注可接着写。只有主动保存才写入书斋并参与备份。
* 划词圈点独立于手记，按段号、原译层和字位恢复。恢复备份和同步码均先预览；同段异稿按保存时间保留，时间相同时本机稿优先。
* 多标签页同时写一组对读札记时，各稿独立落盘，重开、备份时合读。下次保存只收起已经合入新稿的分支。仍可读取旧的 `zhuangzi-desk-notes` 整本记录，备份和同步码格式不变。

---

## 快速开始

```bash
npm install
npm run dev          # http://localhost:3000
```

常用脚本：

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发服务器 |
| `npm run build` | 生产构建（导出到 `out/`，为每页注入 CSP 脚本 hash，并刷新 SW 缓存版本号） |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint（覆盖 `src/`、`tests/`、`scripts/`、`functions/`、`public/sw.js` 与根目录配置；带缓存，警告即失败） |
| `npm test` | 生成按需数据，核对底本与注文、检索、四时画卷、书斋、主题与简繁、Service Worker、边缘函数和 manifest |
| `npm run verify` | typecheck + lint + 数据 schema 校验 + test，提交前跑一遍 |
| `npm run check:output` | 静态产物校验，包括跨页段落链接、引句与实际原文、SEO 和 CSP 脚本 hash |
| `npm run budget` | 首屏体积预算检查（需先 build） |
| `npm run smoke` | 无头 Chrome 冒烟（需先 build）：CSP、客户端路由、内篇回指、版本说明往返与草稿、续读、问读、概念对读、双标签同刻存札、检索与热图返回、404、断网首次开笺、查词、圈点及切换字形 |
| `npm run deploy` | 构建 → 产物自检 → 发布到 Cloudflare Pages |
| `npm start` | 用 `wrangler pages dev` 本地预览 `out/`（含 `_headers` 与 `/api/chat`，最接近线上） |
| `npm run clean` | 删除 `.next/`、`out/`、`.cache/` |

构建后建议再跑以下校验（CI 已包含）：

```bash
npm run check:output
npm run budget
node scripts/check-passage-regression.mjs
npm run smoke
```

若本机 HTTP 代理改写了浏览器收到的首页 CSP，可另跑 `npm run smoke -- --replay-home` 排查。
仅首个文档由 Node 读取本地测试服务器的原始响应，核对与 `out/index.html` 字节一致后连同响应头交给 Chrome。
脚本拦截测试仍在浏览器内执行，后续导航和离线测试仍走原流程。此模式不替代 CI 的默认直连检查。

---

## 架构

```
src/
  app/                  App Router 路由
    layout.tsx          根布局：站点级 metadata、JSON-LD、主题内联脚本
    <route>/page.tsx    各路由自带 metadata（`buildPageMetadata()`）；交互部分下沉为客户端岛，
                        不再用「只导出 metadata 的 layout.tsx」
                        （因为对应 page.tsx 是 "use client"，无法自己导出）
    chapters/[id]/      选段精读（构建期读取考据数据）
    chapters/[id]/text/ 全本原文（底本原字、简化字形和异文）
    desk/               跨篇对读与共同札记，构建时按段号核对引句
    reading-path/       今日读法（构建期选句，浏览器内按条件组合）
    reading-routes/[id]/  一问多篇（`stories.ts` 编排，build 时按电子本原字截取引文）
    report/             南华读书图、思想年鉴、三十三篇印谱
    concepts/[id]/      概念详情页
  components/           UI 组件（多数为 "use client"）
  data/                 全部内容数据（JSON + 类型化入口）
  lib/
    site.ts             站点常量：SITE_URL / canonicalUrl() / buildPageMetadata()
    theme.ts            主题调色板（单一数据源）
    kaoju.ts            ⚠️ 服务端专用：静态 import 约 5MB 考据 JSON
    kaoju-utils.ts      纯函数，客户端可安全引用
    chapter-notes.ts    按篇还原旧录注文，兼读旧缓存
    study-index.ts      精读检索与跨篇互证共用的按需索引
    catalog-search.ts   检索页、联想与命令台共用的题名和编辑关联
    frequency.ts        两种读本的连续字词计数与逐篇分布
    reading-journal.ts  书斋记录按篇、按年归集
    search.ts           按需加载两个读本，支持简繁、异文和典故检索
functions/api/chat.js   Cloudflare Pages Function：DeepSeek 代理
scripts/                构建期与一次性数据脚本
tests/                  Vitest 测试
```

### 两条必须遵守的边界

**1. 考据原始数据只能在服务端引用。**
`src/lib/kaoju.ts` 静态 import 了四个 JSON，合计约 5MB，已标记 `server-only`。
客户端使用 `src/lib/kaoju-utils.ts` 中的纯函数，需要时再按篇请求 `public/data/` 下的资料。

**2. canonical 必须每个路由各自声明，根布局绝不能声明。**
Next.js 的 metadata 会向下继承。根布局一旦写 `alternates.canonical`，
所有未在自身 `generateMetadata` 覆盖它的路由都会输出「canonical = 首页」，
等于告诉搜索引擎这些页面是首页副本。此前共 22 个路由中招（含 `/chapters`、
`/concepts`、`/quotes`、`/fables`、`/timeline`）。
新增路由时请用 `buildPageMetadata({ title, description, path })`，
并由 `scripts/check-output.mjs` 在 CI 中把关。

---

## 数据模型

全本数据位于 `src/data/edition.json`，每篇保存修订号、原字和异文位置。
段号为 `<篇目 id>-t<序号>`，不复用精读的旧节号。来源、字形转换和导入流程见
[`scripts/data/README.md`](scripts/data/README.md)。

选段精读 JSON（`src/data/chapters/NN-slug.json`）：

```jsonc
{
  "id": "01-xiaoyao-you",
  "title": "逍遥游",
  "category": "内篇",          // 内篇 | 外篇 | 杂篇
  "order": 1,
  "summary": "…",
  "intro": "…",                 // 篇首题解
  "conclusion": "…",
  "passages": [
    {
      "id": "01-xiaoyao-you-1", // 必须以篇 id 为前缀
      "original": "…",
      "translation": "…",
      "commentary": "【逐字注】…【章旨】…",
      "concepts": ["xiaoyao"],  // 必须存在于 concepts/index.json
      "annotations": [{ "term": "野马", "text": "…" }],
      "translations": [{ "translator": "陈鼓应", "text": "…" }]
    }
  ]
}
```

* `metadata.json` 是上述文件的轻量派生（含 `passageIds`，`passageNumber()` 依赖它）。
  正文与它不一致时 `npm test` 会失败。
* `annotations[].term` 若未出现在 `original` 中，则无法内联渲染；
  这类主题性词条（如「庖丁解牛」「朝三暮四」）会显示在段落下方的**要义**区，
  不再被静默丢弃。
* 考据数据按两位篇序号索引：`kaoju.json["01"]`。
  `getKaojuByChapter` 用 `chapterId.split("-")[0]` 取键，
  键位约定变化会让整篇注释静默消失 —— 已由测试覆盖。

### 内容来源与版权（重要）

* 古籍原作属公有领域。全本采用[中文维基文库《莊子》](https://zh.wikisource.org/wiki/莊子)，
  贡献者的录文及本站分段、简化字与异文编排按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 提供。
* 精读中的现代译注不适用上述许可。旧录所列陈鼓应、方勇等书目仅供查考，署名、对应范围和使用许可仍须单独核实。
* 代码按 [LICENSE](LICENSE) 授权。文字、字表、宋画及改编说明见站内 `/attributions/`。

---

## 主题系统

五个主题：宣纸（默认）· 竹简 · 墨韵 · 青花 · 夜读（深色）。

调色板**只在 `src/lib/theme.ts` 定义**，以下三者全部由它派生：

1. `<head>` 内的防闪烁内联脚本（`buildInlineThemeScript()`）
2. `ThemeProvider` 运行时切换
3. `<meta name="theme-color">` 与 `color-scheme`

> 曾经这三处各有一份手抄副本。后果是 `globals.css` 把辅助文字色从
> `#A89880`（2.67:1，不达 WCAG AA）修正为更深的值，但另两处仍写旧值，
> 且以**行内样式**落到 `:root`（优先级高于样式表），修复被完全抵消。
> `tests/theme-contrast.test.ts` 现在会对五个主题逐一校验对比度，
> 改坏任何一处都会红。

新增主题：在 `theme.ts` 的 `themes` 里加一项，补齐 `ThemeColors` 全部字段即可；
测试会自动覆盖新主题的对比度与变量完整性。

---

## 部署

推送到 `main` 触发 `.github/workflows/ci.yml`：
`verify`（typecheck / lint / 数据校验 / test）与 `build`（构建 / 体积预算 / 产物自检 /
章节页回归）并行 → Lighthouse → 部署（三者全过才执行，且仅 `main`）。

需要配置：

| 类型 | 名称 | 说明 |
| --- | --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` | Pages 部署权限 |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | |
| Variable | `SITE_URL` | 站点根 URL，如 `https://zhuangzi.example.com` |

**绑定自定义域名只需改 `SITE_URL`**：canonical、sitemap、robots、OG
全部由 `src/lib/site.ts` 的 `SITE_URL` 派生（可用 `NEXT_PUBLIC_SITE_URL` 覆盖）。

### AI 功能（问庄子 / 诸子对谈 等）

采用 BYOK：访问者自备 DeepSeek API Key，存于其浏览器 `localStorage`，
经 `functions/api/chat.js` 转发。该函数已加同源校验、限流、输入上限、
模型白名单、上游错误脱敏与超时保护（`tests/chat-function.test.ts` 覆盖）。

### 缓存与离线

* **响应头**（`public/_headers`）：`/_next/static/*` 与 `/fonts/slices/*`（文件名带内容哈希）
  是一年 `immutable`；图片、其余字体用短 `max-age` + `stale-while-revalidate`；
  JSON 一小时，但页面正文块 `**/blocks.json` 每次校验（须与同次构建的 RSC 载荷配套）。
  HTML 与 RSC 载荷用 Pages 默认的 `max-age=0, must-revalidate`。
* **Service Worker**（`public/sw.js`）：哈希资源进不随发版清空的 `zhuangzi-immutable`；
  页面、RSC 载荷与 `blocks.json` Network-First（慢网 4 秒超时先用缓存）；`slips.json` 随构建换版、Cache-First，其余 JSON 用 SWR；
  其余缓存名里的版本号由构建脚本替换为 build ID，发版即失效。
  站内跳转实际打开读页后，非省流量模式会在空闲时补存整页 HTML 与必要静态资源。等 SW 接管并完成缓存后才可断网刷新；未访问的篇章和外部注本不随书预存。
  对已缓存的内篇全本，即使联网时没有开过笺，断网重开也能查本篇词笺、标亮引句、看拼音、切繁简、圈点和写批注。
  打开 `/search/` 或 `/concordance/` 后，即使尚未查词，也会在 SW 接管后空闲补齐两个读本的检索数据。词频可以离线查，跳到原段仍需相应篇章已缓存。
  打开 `/report/` 后，联网且未开启省流量模式时，印谱在空闲期以低优先级补齐手卷共用的三十三幅小景（共约 327 KB）。首页不预取这些画，也不预取「展卷」画心。
  离线且无缓存时显示自包含的 `/offline/`（`public/offline/index.html`），列出本机已缓存可读的页面。
* **CSP**：`script-src` 由每页 `<meta>` 里的 sha256 清单收紧（`scripts/inject-csp-meta.mjs`
  构建后现算），新增或修改内联脚本无需改配置；`style-src` 仍需 `'unsafe-inline'`。
* 改动 `_headers` / `_redirects` 后用 `npm start` 实测响应头；`check-output.mjs` 会校验 Pages 的硬限制。

> 这一架构的固有弱点是**用户密钥途经本站**。若要长期运营，
> 建议改为服务端自持密钥 + 自建配额，或让浏览器直连 DeepSeek。
> 见 `docs/IMPROVEMENT-ROADMAP.md` 第 2 节。

---

## 性能基线

以下是 `scripts/budget.json` 的回归基线，最新构建的实测值以 `npm run budget` 为准：

| 指标 | 数值 |
| --- | --- |
| 共享 JS（gzip） | 146.4 KB |
| 最重路由 `/chapters/01-xiaoyao-you`（gzip） | 222.6 KB |
| `out/` 总体积 | 26.3 MB |

JS 只计现代浏览器实际下载的脚本：Next 每页输出的 `<script noModule>` polyfill
（38.6 KB）不计入。旧口径（计入 polyfill）下共享基线为 197.5 KB。

门禁有两层（`scripts/check-budget.mjs`）：`BUDGETS` 绝对上限，以及相对
`scripts/budget.json` 基线不得增长超过 5%。有意增长时运行
`node scripts/check-budget.mjs --update` 并在提交信息里说明。

---

## 相关文档

* [`docs/TODO.md`](docs/TODO.md) —— **可直接开工的待办清单**（含优先级、验收标准、
  刻意不做的事项、待拍板事项）。开工前先看这份。
* [`docs/IMPROVEMENT-ROADMAP.md`](docs/IMPROVEMENT-ROADMAP.md) —— 对标主流网站的
  完整审计结论：每项缺陷的证据、影响与修复说明。

---

## UI 优化记录（2026-08-28）

东方新文人美学 × 现代数字典藏 全面升级，经多模态视觉验收（全项达标 · 准予发布）：

* **色彩体系**：澄心堂宣纸 #FAF8F4 暖底、玄青暗夜 #161412、远山竹青 + 朱砂印泥点睛，WCAG AA 对比度全量达标
* **首页 Hero**：断笔禅圆呼吸光晕 + 巨字「遊」水印 + 毛玻璃搜索框
* **核心组件**：Navigation 宣纸透光 + 竹青竖指示线、Card hover 微浮暖调阴影、Button 语义类、Footer 水墨渐隐边线 + 朱砂方印
* **页面**：每日一则线装古籍书页（竖排提字/缎带书签/装订线）、三区段渐变徽章、Stagger 淡入动效
* **主题系统**：五套主题（宣纸/竹简/墨韵/青花/夜读）单一真值源，新增 accent-bamboo / danger token
* **无障碍**：暗色按钮对比度、热图主题感知、danger 色 token 全量修复

线上地址：https://zhuangzi-site.pages.dev
