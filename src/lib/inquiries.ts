import { routes } from "@/data/reading-routes.json";

// 问读入口和书斋共用短索引。手记就是全本该段的批注，不另建一份记录。
export const inquiries = routes.flatMap(({ id, title, description, chapters, inquiry }) => {
  if (!inquiry) return [];
  const { name, chapterId, paragraph, cover } = inquiry;
  return [{
    id, name, title, description, chapters, chapterId, paragraph,
    passageId: `${chapterId}-t${paragraph}`,
    path: `/reading-routes/${id}/`,
    image: `/ink/${cover}.avif`,
  }];
});

export type Inquiry = (typeof inquiries)[number];
