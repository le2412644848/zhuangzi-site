import "./research.css";

import Link from "next/link";

const tools = [
  ["search", "全文检索"], ["concordance", "词语索引"], ["heatmap", "词频热图"], ["desk", "对读台"],
] as const;

export default function ResearchNav({ current }: { current: typeof tools[number][0] }) {
  return (
    <nav className="research-nav" aria-label="南华会通">
      {tools.map(([path, label]) => (
        <Link key={path} href={`/${path}/`} prefetch={false}
          aria-current={path === current ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
