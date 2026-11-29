import { z } from "zod";
import { apiAuth, handle } from "@/lib/actions/api";
import { processUpload } from "@/lib/kb/process";

export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase } = await apiAuth();
    const { bookId } = z.object({ bookId: z.string().uuid() }).parse(await req.json());
    await processUpload(supabase, bookId);
    const { data } = await supabase.from("books").select("id, status, status_detail").eq("id", bookId).single();
    return data;
  });
}
