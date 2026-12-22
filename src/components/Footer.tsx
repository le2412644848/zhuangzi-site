"use client";

import Link from "next/link";

// 链接仍在静态 HTML 里；共享的导航树只打包一次，不逐页序列化到 RSC。
const groups = {
  阅读: [
    ["chapters", "篇章"], ["concepts", "核心概念"], ["quotes", "名句精选"],
    ["fables", "寓言故事"], ["reading-routes", "主题路线"],
  ],
  探索: [
    ["search", "全文搜索"], ["timeline", "时间线"], ["map", "庄子地理"],
    ["concordance", "词语索引"], ["heatmap", "词频热图"], ["zhuangzi", "庄子生平"],
  ],
  互动: [
    ["ask-zhuangzi", "问庄子"], ["compare", "诸子对谈"], ["translate-challenge", "翻译挑战"],
    ["recite", "名句背诵"], ["dream", "庄周梦蝶"], ["reading-path", "今日如何读庄子"],
  ],
  工具: [
    ["bookmarks", "我的书斋（收藏·批注）"], ["desk", "跨篇对读台"], ["report", "阅读报告"], ["cards", "名言卡片"],
  ],
} as const;

export default function Footer({ year }: { year: number }) {
  return (
    <footer className="site-footer cv-auto no-print">
      <nav aria-label="页脚导航">
        <div>
          <Link href="/" prefetch={false} className="site-brand">莊子</Link>
          <p>三十三篇，千古文章。<br />以无为之姿，游无穷之境。</p>
        </div>
        {Object.entries(groups).map(([name, links]) => (
          <div key={name}>
            <strong>{name}</strong>
            {links.map(([path, label]) => (
              <Link key={path} href={`/${path}/`} prefetch={false}>{label}</Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="footer-credit">
        <p><span aria-hidden="true">遊</span> &copy; {year} 莊子數位典藏 · 逍遥游于无何有之乡</p>
        <Link href="/privacy/" prefetch={false}>隐私说明</Link>
        <Link href="/attributions/" prefetch={false}>引用与致谢</Link>
        <p>按 <kbd>?</kbd> 查看快捷键</p>
      </div>
    </footer>
  );
}
