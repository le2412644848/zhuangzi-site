import { inquiries } from "@/lib/inquiries";

import { inquiryBlocks } from "../blocks";

export const dynamic = "force-static";
export const generateStaticParams = () => inquiries.map(({ id }) => ({ id }));

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = inquiries.find((item) => item.id === id);
  if (!q) return new Response("{}", { status: 404 });
  return Response.json(inquiryBlocks(q));
}
