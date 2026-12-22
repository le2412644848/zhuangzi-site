import type { Metadata } from "next";

import NotFoundContent from "@/components/NotFoundContent";
import { chaptersMeta } from "@/data/chapters/metadata";

export const metadata: Metadata = {
  title: "未找到",
  robots: { index: false, follow: false },
};

// 每个路由的根布局都引用 404 边界，只传四个快捷入口，不重复整棵搜索界面。
const featured = chaptersMeta
  .filter(({ order }) => [1, 2, 3, 17].includes(order))
  .map(({ id, title, order }) => ({ id, title, order }));

export default function NotFound() {
  return <NotFoundContent chapters={featured} />;
}
