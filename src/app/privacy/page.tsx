import type { Metadata } from "next";
import Link from "next/link";

import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { LANDSCAPE_KEY } from "@/lib/landscapes";
import { buildPageMetadata, CONTENT_LAST_MODIFIED } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "隐私说明",
  description:
    "莊子數位典藏的隐私说明 — 本站不设账号、不在服务器保存个人数据；说明浏览器本地存储的内容、涉及的第三方服务（地图瓦片、AI 接口）及数据清除方式。",
  path: "/privacy",
});

const LOCAL_DATA = [
  { key: "siteTheme", what: "配色主题选择（宣纸/竹简/墨韵/青花/夜读）" },
  { key: LANDSCAPE_KEY, what: "手选的首页山水。选回「随时令」即移除此项，按本机月份换景，不读取地理位置" },
  { key: "readingSettings", what: "字号、行距与版心宽度" },
  { key: "verticalMode", what: "横排或竖排" },
  { key: "zhuangzi-jiazhu-mode", what: "双行夹注偏好" },
  { key: "reading_history", what: "每篇最近浏览的读本与时间，兼读旧版 zhuangzi-reading-history。清除最近浏览不会移除书签和读毕记录" },
  { key: "zhuangzi-reading-progress", what: "全本和精读分别保存的续读点、研读日期与读毕标记" },
  { key: "zhuangzi-bookmarks", what: "你收藏的段落" },
  { key: "zhuangzi-annotations", what: "个人批注及修改前的旧稿，删除批注时一并移除旧稿" },
  { key: "zhuangzi-desk", what: "最近主动放上书案的段号，新会话可接着对读。清空案面不删除札记" },
  { key: "zhuangzi-desk-notes:*", what: "共同札记及旧稿。各标签页分别写入，按段落组合合并，随书斋备份。兼读旧键 zhuangzi-desk-notes" },
  { key: "zhuangzi-highlights", what: "原文、参考译文的圈点及选字位置。新圈点不再追加到手记，旧批注文字不自动删改" },
  { key: "recite_stats", what: "名句背诵的完成数、全对数与连续答对数" },
  { key: "translate_stats", what: "翻译挑战的尝试次数与累计得分" },
  { key: "deepseek_key", what: "你自备的 DeepSeek API Key（仅用于 AI 问答功能）" },
];

const THIRD_PARTIES = [
  {
    name: "高德地图（Amap）",
    where: "「庄子地理」页面的地图底图瓦片",
    data: "你的 IP 地址、浏览器信息、所浏览的地图区域",
    note: "由高德（中国大陆服务商）提供，仅在你打开地图页时请求。",
  },
  {
    name: "cdnjs (Cloudflare)",
    where: "地图标记图标",
    data: "你的 IP 地址、Referer",
    note: "已自托管（public/vendor/leaflet/），不再产生此项第三方请求。",
  },
  {
    name: "DeepSeek API",
    where: "「问庄子」「诸子对谈」「译文挑战」等 AI 功能",
    data: "你输入的问题文本、你自备的 API Key",
    note: "仅在你主动使用 AI 功能时发生；不使用则完全不发生请求。",
  },
];

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd("隐私说明", "/privacy") }}
      />
      <div className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.04em] text-[var(--text-primary)] mb-3">
          隐私说明
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          最后更新：{CONTENT_LAST_MODIFIED}
        </p>
        <div className="ink-divider" />
      </div>

      <div className="space-y-10 text-sm leading-[1.85] text-[var(--text-primary)]">
        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            总述
          </h2>
          <p className="text-[var(--text-secondary)]">
            本站是一个静态的古籍阅读站：没有账号系统，没有后端数据库，
            也不在服务器上保存任何与你个人相关的数据。
            阅读记录、收藏与批注只保存在当前浏览器的 localStorage 中，不会自动同步到其他设备。
            清空站点数据会丢失这些记录，请先在<Link href="/bookmarks/" className="underline" prefetch={false}>书斋</Link>导出备份。
            段落批注、问读回答和对读札记的未存草稿、各标签页自己的选段和检索命中的字位暂存于 sessionStorage，不写入书斋或备份。保存或清空输入后移除对应草稿。
            对读台的原文链接只含段号，不带札记。定制读法在浏览器内生成，不调用 AI。
          </p>
          <p className="mt-3 text-[var(--text-secondary)]">
            <Link className="underline" href="/report/" prefetch={false}>私人手卷</Link>与
            <Link className="underline" href="/report/#almanac" prefetch={false}>思想年鉴</Link>
            每次打开时从现有记录整理，不另存活动日志。研读按日去重，不统计在线时长。
            概念来自你收藏或批注的段落及其对读标签，不分析手记内容，也不发给 AI。
            删除眉批时，年鉴中的相关文字与旧稿也会消失。查看出处时，浏览器历史项会记住卷页、年份和展开位置，方便返回，不包含手记正文。
          </p>
          <p className="mt-3 text-[var(--text-secondary)]">
            导出的备份、同步码和同步链接含个人记录、圈点及旧稿，未经加密，请勿公开。合入前可预览，确认后按保存时间保留同段各稿。共享批注链接只含选定的一稿。
            新链接把这些内容放在 # 后，不随网页请求发出，但取得完整链接的人都能读到。旧版链接若使用 ? 参数，内容会随请求发出。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            浏览器本地保存了什么
          </h2>
          <div className="rounded-lg border border-[var(--border-light)] overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-secondary)]">
                <tr>
                  <th scope="col" className="text-left px-3 py-2 font-medium text-[var(--text-primary)]">
                    存储键
                  </th>
                  <th scope="col" className="text-left px-3 py-2 font-medium text-[var(--text-primary)]">
                    内容
                  </th>
                </tr>
              </thead>
              <tbody>
                {LOCAL_DATA.map((row) => (
                  <tr key={row.key} className="border-t border-[var(--border-light)]">
                    <td className="px-3 py-2 font-mono text-[var(--text-accent)] align-top break-all">
                      {row.key}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{row.what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            书斋记录和阅读偏好不会自动上传。清除方式：浏览器设置中清空本站站点数据，
            或在开发者工具的 Application → Local Storage 中删除对应条目。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            关于 API Key（重要）
          </h2>
          <p className="text-[var(--text-secondary)]">
            AI 功能采用「自备密钥」（BYOK）模式：密钥由你自己提供，
            以明文形式保存在浏览器 localStorage，并在你发起提问时随请求
            经本站的边缘函数转发给 DeepSeek。这意味着：
          </p>
          <ul className="mt-3 space-y-2 text-[var(--text-secondary)] list-disc pl-5">
            <li>密钥会途经本站的服务端转发环节，本站不记录、不落盘、不缓存该密钥；</li>
            <li>
              但请理解此架构的固有限制 ——
              明文存于 localStorage 意味着任何针对本站的脚本注入都可能读取它。
              建议使用<strong>额度受限的专用密钥</strong>，并在不再使用后
              到 DeepSeek 控制台吊销。
            </li>
            <li>不使用 AI 功能时，本站不会向任何 AI 服务发起请求。</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            第三方请求
          </h2>
          <div className="space-y-4">
            {THIRD_PARTIES.map((tp) => (
              <div key={tp.name} className="rounded-lg border border-[var(--border-light)] p-3">
                <div className="font-medium text-[var(--text-accent)] text-sm mb-1">{tp.name}</div>
                <dl className="text-xs space-y-1 text-[var(--text-secondary)]">
                  <div>
                    <dt className="inline font-medium">出现位置：</dt>
                    <dd className="inline"> {tp.where}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">可能获得：</dt>
                    <dd className="inline"> {tp.data}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">说明：</dt>
                    <dd className="inline"> {tp.note}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            统计与追踪
          </h2>
          <p className="text-[var(--text-secondary)]">
            本站目前<strong>未启用</strong>任何访问统计或广告追踪，
            不设置追踪 Cookie，不做跨站画像。
            若将来启用（例如 Cloudflare Web Analytics 这类不使用 Cookie、
            不采集个人标识的方案），会在此处更新说明。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            内容来源与著作权
          </h2>
          <p className="text-[var(--text-secondary)]">
            《庄子》原文及清代以前注疏属公有领域。
            本站的白话翻译、题解、逐字注与考据训诂引述了陈鼓应《庄子今注今译》、
            方勇《庄子纂要》等现代学术著作，相关权利归原作者及出版方所有。
            <strong>本站定位为个人学习研究用途（不对外运营、不用于商业目的）</strong>，
            仅作学习研究之引用。逐条来源与致谢见
            <Link href="/attributions" className="text-[var(--text-accent)] hover:underline"> 引用与致谢 </Link>
            页；如权利人认为使用不当，请联系以便调整或移除。
          </p>
        </section>
      </div>

      <div className="mt-14 pt-6 border-t border-[var(--border-light)] text-center">
        <Link
          href="/"
          className="text-sm text-[var(--text-accent)] hover:text-[var(--color-accent-deep)] transition-colors"
        >
          返回首页
        </Link>
      </div>
    </div>
  );
}
