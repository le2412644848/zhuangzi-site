import type { Metadata } from "next";
import Link from "next/link";

import { chaptersMeta } from "@/data/chapters/metadata";
import { innerReadings, jishiUrl } from "@/data/inner";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { editionSize, getEdition } from "@/lib/edition";
import { landscapeIds, landscapes } from "@/lib/landscapes";
import { passageHref } from "@/lib/passage-number";
import { buildPageMetadata, CONTENT_LAST_MODIFIED } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "引用与致谢",
  description:
    "莊子數位典藏的内容来源与著作权说明 — 原文与古代注疏的公有领域情况、现代学术著作的引用明细（陈鼓应《庄子今注今译》、方勇《庄子纂要》等）、使用的开源库与第三方服务。",
  path: "/attributions",
});

const ACADEMIC_SOURCES = [
  {
    title: "陈鼓应《庄子今注今译》（商务印书馆）",
    usedFor: "旧录将部分题解、译文与注文标为陈鼓应。该书为旧录所列参考书，不能据此认定每段均为原书原话。",
    note: "版次、页码、转录准确性及许可待核。",
  },
  {
    title: "方勇《庄子纂要》（学苑出版社）",
    usedFor: "旧录所列训诂参考书。另有标为方勇的白话译文，不能据此归入《庄子纂要》。",
    note: "现代整理、译文与其中引录的古注须分开看。具体版本、分段及许可待核。",
  },
  {
    title: "郭庆藩《庄子集释》、王先谦《庄子集解》、成玄英《庄子疏》等历代注疏",
    usedFor: "历代注家引文（清代及以前）",
    note: "古代原著与现代标点、辑校、译注权属不同。旧录转引未逐条核对原刊。",
  },
];

const OPEN_SOURCE = [
  { name: "OpenCC Python", url: "https://github.com/yichen0831/opencc-python", license: "Apache 2.0", usedFor: "生成本站阅读与检索用的单字简化表" },
  { name: "Ma Shan Zheng", url: "https://fonts.google.com/specimen/Ma+Shan+Zheng", license: "OFL 1.1", usedFor: "首页「庄子」题字字形" },
  { name: "pinyin-pro", url: "https://github.com/zh-lx/pinyin-pro", license: "MIT", usedFor: "原文注音" },
  { name: "d3", url: "https://d3js.org/", license: "ISC", usedFor: "知识图谱与词频可视化" },
  { name: "Leaflet", url: "https://leafletjs.com/", license: "BSD-2-Clause", usedFor: "「庄子地理」地图交互" },
  { name: "Next.js", url: "https://nextjs.org/", license: "MIT", usedFor: "站点框架与静态导出" },
  { name: "React", url: "https://react.dev/", license: "MIT", usedFor: "UI 框架" },
];

export default function AttributionsPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd("引用与致谢", "/attributions") }}
      />
      <div className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.04em] text-[var(--text-primary)] mb-3">
          引用与致谢
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          最后更新：{CONTENT_LAST_MODIFIED}
        </p>
        <div className="ink-divider" />
      </div>

      <div className="space-y-10 text-sm leading-[1.85] text-[var(--text-primary)]">
        <section id="edition" className="space-y-3">
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            两种读本 · 版本说明
          </h2>
          <p>
            <strong>全本原文</strong>　采用<a className="underline" href="https://zh.wikisource.org/wiki/莊子">中文维基文库《莊子》</a>三十三篇电子录文。
            每篇「版本说明」链接至所用修订版，可从修订历史查阅贡献者。
            本站按句读重分为 {editionSize} 段，保留底本的括号、标点和原字，把「一作」异文移至段旁。
            这是该电子本的全文，不是据古刻逐字校勘的定本。
          </p>
          <p>
            古籍原作属公有领域。维基文库贡献者的整理成果及本站对该文本的分段、简化字与异文编排按
            <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans"> CC BY-SA 4.0 </a>
            提供。简体为 OpenCC 单字转换，不替换异文；严谨引用请核原字。详见
            <a className="underline" href="/OpenCC-LICENSE.txt">字表许可</a>。
          </p>
          <p>
            <strong>选段精读</strong>　保留旧录 161 节及既有编号，其中 28 节有省略号。具体底本未详，
            部分顺序与全本不同。题解、参考译文、旧录注文和古注转引不属于全本原文，也不适用上述开放许可。
          </p>
          <p>
            <strong>本站编述</strong>　名句今译、寓意、题画及问读提示属于辅助阅读材料，不是古文引句。
            AI 生成的说明仅供参考，不作引文与校勘依据。
          </p>
        </section>

        <section id="readings" className="space-y-2" data-inquiry-copy="">
          <h2 className="text-base font-semibold text-[var(--text-accent)]">句读 · 取音与随文笺</h2>
          <p>
            拼音标普通话今读，不是先秦拟音。本站按读本、段号和连续字词校正部分读音；
            其余由 pinyin-pro 按上下文推读，未逐字校定。缺音处留白。朗读使用设备语音，取音可能不同。
          </p>
          <p>
            内七篇全本每段都有本站试译、句读与随文笺。试译按底本分段，跨段的问答可接着读。外篇、杂篇仍为原文与异文，不把选段精读的旧译移作全本译文。
          </p>
          <p>
            郭象注、成玄英疏与陆德明《经典释文》参看郭庆藩《庄子集释》电子录文，并非据影印本校勘。
            点笺中「核古注」可跳到录文中相应的段落，段号不与本站通用。出处栏「」内保留录文原字；释义和对读提示是本站的理解。反切不等于现代拼音。
          </p>
          <ul className="divide-y divide-[var(--border-color)]">
            {chaptersMeta.map(({ id, title }) => {
              const reading = innerReadings[id];
              if (!reading) return null;
              return (
                <li key={id} className="flex flex-wrap items-center justify-between gap-x-3">
                  <Link className="py-3 underline" prefetch={false}
                    href={passageHref(id, `${id}-t${reading.paragraph}`, reading.phrase)}>
                    {title} · {getEdition(id).paragraphs.length} 段 · {reading.phrase}
                  </Link>
                  <a className="py-3 underline" href={jishiUrl(reading.leaf)} aria-label={`《庄子集释》${title}电子录文`}>
                    集释录文 ↗
                  </a>
                </li>
              );
            })}
          </ul>
          <p>
            同是「登假」，<Link className="underline" href={passageHref("05-dechong-fu", "05-dechong-fu-t4", "彼且择日而登假")} prefetch={false}>《德充符》</Link>依徐氏断句取 xiá，
            <Link className="underline" href={passageHref("06-dazong-shi", "06-dazong-shi-t2", "登假于道")} prefetch={false}>《大宗师》</Link>按到达义取 gé。两处都保留「假」字。
          </p>
          <p>
            《养生主》「官知止」取如字读 zhī，另存向秀读 zhì；「技经」从俞樾说读如「枝」，仍保留底本「技」。
            「怵然为戒」按引以为戒取 wéi，笺中并列《释文》去声说。「视为止，行为遟」两处都按「为此」取 wèi。
            第四段「刃」「遟」两处异文按维基文库本另列，不把注家的解释改写进原文。
            两家旧录只在本段同词能唯一定位时列作参考，单字笺不自动套用旧注。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-accent)]">正本 · 校订记录</h2>
          <p>本次增录三十三篇及 498 处异文。精读第几节与全本第几段分别编号，旧链接不重排。</p>
          <p>两本之间的对读只标出可核对的连续原句，不表示整节与整段相同。遇到合录或调序，依精读中的句序列出全本段号。例如<Link className="underline" href="/chapters/29-daozhi/#passage-29-daozhi-2">《盗跖》第二节</Link>依次对读全本第 4、16、11 段。</p>
          <p><Link className="underline" href="/reading-routes/#inquiries">一问 · 多篇</Link>的引文保留底本用字与断句，点篇名可查上下文；引文外的叙述与设问为本站串讲，并非古注或原文。</p>
          <p>「天地与我并生」移至<Link className="underline" href="/chapters/02-qiwu-lun/text/#passage-02-qiwu-lun-t17">《齐物论》全本第十七段</Link>，底本「而」有括号。名句摘录保留其字，标点从简。</p>
          <p>「朝三暮四」补回第二个「曰」；《胠箧》「仁义存焉」依本次底本作「义士存焉」。「道在屎溺」是故事题名，原答为「在屎溺」。</p>
          <p>「相濡以沫」「泽雉」「浑沌之死」等改指叙事所在节。旧注只在本节有明确同词时附出，单字、泛称、跨节歧义词留作篇级备查。</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            现代学术著作（受著作权保护）
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-3">
            以下是原项目保留的书目线索，不代表逐条核验过的引文。旧录中的现代译注未附完整页码与授权凭据，
            个别译文跨节。核实前请勿作为学术引文或据此转载。个人研读用途不等同于获得公开传播许可。
          </p>
          <div className="space-y-3">
            {ACADEMIC_SOURCES.map((s) => (
              <div key={s.title} className="rounded-lg border border-[var(--border-light)] p-3">
                <div className="font-medium text-[var(--text-accent)] text-sm mb-1">{s.title}</div>
                <dl className="text-xs space-y-1 text-[var(--text-secondary)]">
                  <div>
                    <dt className="inline font-medium">用于：</dt>
                    <dd className="inline"> {s.usedFor}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">说明：</dt>
                    <dd className="inline"> {s.note}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 id="landscape" className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            首页画卷与篇章插画
          </h2>
          <p className="text-[var(--text-secondary)]">
            首页四时山水取下列古画局部，重新构图、设色，另绘日月、舟鸟与花木。夜读图也是本站改编。
            「展卷」展示所据图像的画心，仅作裁切、缩放与压缩，不含本站增绘。藏品著录与所用图像分列如下。
          </p>
          <ul className="my-3 space-y-3">
            {landscapeIds.map((id) => {
              const art = landscapes[id];
              return (
                <li key={id}>
                  <strong>{art.label} · {art.period} {art.author}《{art.title}》</strong>
                  <br />{art.medium}，
                  <a className="underline" href={art.catalog}>{art.museum}藏</a>。
                  <a className="underline" href={`https://commons.wikimedia.org/wiki/File:${art.file}`}>维基共享资源图像</a>
                  {id === "summer"
                    ? <>（<a className="underline" href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>）</>
                    : "（公有领域）"}。
                  {id === "spring" && "本卷归属与年代有异说，沿用旧题。"}
                  {id === "autumn" && "图像据 The Yorck Project 复制图裁切。"}
                  {id === "xishan" && "原卷纵 46.5 厘米、横 889.1 厘米。"}
                </li>
              );
            })}
          </ul>
          <p className="text-[var(--text-secondary)] mt-2">
            目录和篇首的三十三幅小景，以及问读中的梦蝶、濠梁、双鱼、鼓盆、双雁与大瓠等图由本站依原文绘制，部分山水取景自《溪山清远图》。
            画下题句摘自对应篇章，点击可读该节原文。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            开源软件
          </h2>
          <div className="rounded-lg border border-[var(--border-light)] overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-secondary)]">
                <tr>
                  <th scope="col" className="text-left px-3 py-2 font-medium text-[var(--text-primary)]">项目</th>
                  <th scope="col" className="text-left px-3 py-2 font-medium text-[var(--text-primary)]">协议</th>
                  <th scope="col" className="text-left px-3 py-2 font-medium text-[var(--text-primary)]">用途</th>
                </tr>
              </thead>
              <tbody>
                {OPEN_SOURCE.map((s) => (
                  <tr key={s.name} className="border-t border-[var(--border-light)]">
                    <td className="px-3 py-2 align-top">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--text-accent)] hover:underline"
                      >
                        {s.name}
                      </a>
                    </td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)] whitespace-nowrap align-top">{s.license}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)] align-top">{s.usedFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            第三方服务
          </h2>
          <p className="text-[var(--text-secondary)]">
            高德地图（地图底图瓦片）、DeepSeek API（AI 功能，自备密钥模式）
            的使用与数据情况见
            <Link href="/privacy" className="text-[var(--text-accent)] hover:underline"> 隐私说明 </Link>。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[var(--text-accent)] tracking-[0.06em] mb-3">
            本站代码许可
          </h2>
          <p className="text-[var(--text-secondary)]">
            本站程序代码以 MIT 协议开源（见仓库 LICENSE 文件），
            <strong>明确排除</strong> <code className="font-mono text-xs">src/data/</code> 下的
            语料与整理数据 —— 其中含受著作权保护的现代学术著作内容，
            不在开源许可范围内。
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
