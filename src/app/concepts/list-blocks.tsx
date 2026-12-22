import CollectionHeading from "@/components/CollectionHeading";
import { concepts } from "@/data/concepts";
import { internalHref, renderStatic } from "@/lib/static-html";

export const CONCEPT_LIST_SRC = "/concepts/blocks.json";

/** 列表正文是纯静态内容：作为静态块由 SSR 直出，不进 RSC 载荷 */
export function conceptListBlocks(): Record<string, string> {
  return {
    head: renderStatic(
      <CollectionHeading title="核心概念" subtitle="沿着关键词，读懂三十三篇之间的联系。" art="bamboo" />
    ),
    maphead: renderStatic(
      <>
        <div className="text-center mb-6">
          <h2 className="text-xl font-semibold tracking-[0.04em] mb-2 text-[var(--text-primary)]">
            思想脉络
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            核心概念在内篇七章中的分布与关联
          </p>
        </div>
      </>
    ),
    grid: renderStatic(
      <>
      {/* Concept Cards Grid */}
      <section>
        <div className="text-center mb-8">
          <h2 className="text-xl font-semibold tracking-[0.04em] mb-1 text-[var(--text-primary)]">
            全部概念
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {`${concepts.length} 个核心哲学概念`}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-4xl mx-auto">
          {concepts.map((concept) => (
            <a
              key={concept.id}
              href={internalHref(`/concepts/${concept.id}`)}
              className="card-interactive group p-5 flex flex-col gap-3"
            >
              <h3 className="text-lg font-semibold text-[var(--text-accent)] tracking-wide group-hover:text-[var(--color-accent-deep)] transition-colors">
                {concept.name}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed flex-1">
                {concept.summary}
              </p>
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1">
                <span>{`${concept.relatedChapters.length} 篇相关`}</span>
                {concept.relatedConcepts.length > 0 && (
                  <>
                    <span className="opacity-30">·</span>
                    <span>{`${concept.relatedConcepts.length} 个关联`}</span>
                  </>
                )}
                <span className="ml-auto group-hover:text-[var(--text-accent)] transition-colors">
                  查看 →
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
      </>
    ),
  };
}
