import { z } from "zod";
import { apiAuth, handle } from "@/lib/actions/api";
import { meterAI } from "@/lib/ai/gemini";
import { regenerateOne, SelectionSchema } from "@/lib/ai/generators";
import type { Question } from "@/lib/ai/schemas";

export const maxDuration = 120;

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase } = await apiAuth();
    const body = z.object({ selection: SelectionSchema, question: z.record(z.string(), z.unknown()), instruction: z.string().max(300).optional() }).parse(await req.json());
    const record = await meterAI("regenerate_question");
    const r = await regenerateOne(supabase, body.selection, body.question as unknown as Question, body.instruction);
    await record(r.usage);
    return { question: r.question };
  });
}
