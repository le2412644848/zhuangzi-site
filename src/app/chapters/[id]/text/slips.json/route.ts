import { innerReadings } from "@/data/inner";

import { chapterSlips } from "../slips";

export const dynamic = "force-static";
export const generateStaticParams = () => Object.keys(innerReadings).map((id) => ({ id }));

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slips = chapterSlips(id);
  if (!slips) return new Response(null, { status: 404 });
  return Response.json({ entries: slips.entries, readings: slips.readings });
}
