"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin, run } from "@/lib/actions/guard";
import { CLASS_ID } from "@/lib/config";

export async function saveBasics(input: { name: string; className: string; board: string; academic_year: string; website: string }) {
  return run(async () => {
    const { supabase, profile } = await requireAdmin();
    const v = z.object({ name: z.string().min(2).max(120), className: z.string().min(2).max(40), board: z.string().max(60), academic_year: z.string().max(20), website: z.string().max(200) }).parse(input);
    const { error } = await supabase.from("schools").update({ name: v.name, board: v.board, academic_year: v.academic_year, website: v.website || null }).eq("id", profile.school_id);
    if (error) throw new Error(error.message);
    await supabase.from("classes").update({ name: v.className }).eq("id", CLASS_ID);
  });
}

export async function completeSetup() {
  return run(async () => {
    const { supabase, profile } = await requireAdmin();
    await supabase.from("schools").update({ setup_complete: true }).eq("id", profile.school_id);
    revalidatePath("/", "layout");
  });
}
