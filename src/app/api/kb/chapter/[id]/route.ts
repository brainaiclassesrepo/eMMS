import { apiAuth, handle } from "@/lib/actions/api";
import { processNcertChapter } from "@/lib/kb/process";

export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { supabase } = await apiAuth();
    const { id } = await params;
    return { chapter: await processNcertChapter(supabase, id) };
  });
}
