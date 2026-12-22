import { chaptersMeta } from "@/data/chapters/metadata";

import { textBlocks } from "../blocks";

export const dynamic = "force-static";
export const generateStaticParams = () => chaptersMeta.map(({ id }) => ({ id }));

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chapter = chaptersMeta.find((ch) => ch.id === id);
  if (!chapter) return new Response("{}", { status: 404 });
  return Response.json(textBlocks(chapter));
}
