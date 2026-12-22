import { innerReadings } from "@/data/inner";
import { getEdition } from "@/lib/edition";
import { inquiries } from "@/lib/inquiries";
import { passageHref } from "@/lib/passage-number";

export function EditionBar({ id, full = false }: { id: string; full?: boolean }) {
  const { sourceName, revision, variantCount, paragraphs } = getEdition(id);
  const reading = innerReadings[id];
  return (
    <div className="edition-bar">
      <nav aria-label="切换读本" className="edition-tabs no-print">
        <a href={`/chapters/${id}/text/`} aria-current={full ? "page" : undefined}>全本原文</a>
        <a href={`/chapters/${id}/`} aria-current={full ? undefined : "page"}>选段精读</a>
      </nav>
      <details className="edition-notes">
        <summary>版本说明</summary>
        <div>
          <p>
            全本据中文维基文库贡献者整理的
            <a href={revision} lang="zh-Hant" data-no-script-convert="">《莊子·{sourceName}》</a>，
            本站分为 {paragraphs.length} 段，随录 {variantCount} 处异文。点段号查看异文、收藏或写批注。
            简体为字形转换，切到「繁」可核底本原字；括号及断句沿用来源。
          </p>
          <p>精读沿用旧录节号，顺序、字句可能不同。点全本标「读」的段号或精读节旁的段号，可对读两本共有的原句。现代译注署名及对应范围待核，不是全本逐段译注。</p>
          {reading && (
            <p data-inquiry-copy="">
              全本每段另配本站试译、句读与随文笺。{reading.prompt}
              <a href={passageHref(id, `${id}-t${reading.paragraph}`, reading.phrase)}>从「{reading.phrase}」读起</a>
              {" · "}<a href="/attributions/#readings">取音与出处</a>
            </p>
          )}
          {id === "20-shanmu" && (
            <p>第二段「周将处夫材与不材之间」，精读第二节作「处乎」；「鴈」一作「雁」。全本第 1、2、8 段可点段号对读旧录，其他段落不配旧译。</p>
          )}
          <a href="/attributions/#edition">校订记录与授权 · CC BY-SA 4.0</a>
        </div>
      </details>
    </div>
  );
}

export function InquiryLink({ id }: { id: string }) {
  const related = inquiries.filter((q) => q.chapters.includes(id));
  if (!related.length) return null;
  const main = related.find((q) => q.chapterId === id);
  if (!main && related.length > 1) {
    return (
      <nav className="inquiry-link no-print" data-inquiry-copy="" aria-label="一问多篇">
        <span>一问 · 多篇</span>
        {related.map((q) => <a key={q.id} href={q.path}>{q.name} →</a>)}
      </nav>
    );
  }
  const q = main ?? related[0]!;
  return (
    <a href={q.path} className="inquiry-link no-print" data-inquiry-copy="" aria-label={`一问多篇 · ${q.name}：${q.title}`}>
      <span>一问 · 多篇</span>
      <strong>{q.title}</strong>
      <span aria-hidden="true">→</span>
    </a>
  );
}
