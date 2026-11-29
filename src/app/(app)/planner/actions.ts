"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";
import { CLASS_ID } from "@/lib/config";

const PlanSchema = z.object({
  id: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  section_id: z.string().uuid().nullable(),
  subject_id: z.string().uuid().nullable(),
  chapter_id: z.string().uuid().nullable(),
  topic: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  material_ids: z.array(z.string().uuid()).max(10).default([]),
});
export type PlanInput = z.input<typeof PlanSchema>;

export async function savePlan(input: PlanInput) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { id, ...v } = PlanSchema.parse(input);
    const { error } = id
      ? await supabase.from("lesson_plans").update(v).eq("id", id)
      : await supabase.from("lesson_plans").insert({ ...v, class_id: CLASS_ID, created_by: user.id });
    if (error) throw new Error(error.message);
    revalidatePath("/planner"); revalidatePath("/");
  });
}

export async function setPlanDone(id: string, done: boolean) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { error } = await supabase.from("lesson_plans").update({ done }).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/planner"); revalidatePath("/");
  });
}

export async function deletePlan(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    await supabase.from("lesson_plans").delete().eq("id", id);
    revalidatePath("/planner"); revalidatePath("/");
  });
}

/** Copies a week's plans forward by 7 days (for a repeating timetable). */
export async function copyWeek(weekStart: string) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const start = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(weekStart);
    const end = new Date(new Date(start).getTime() + 6 * 864e5).toISOString().slice(0, 10);
    const { data } = await supabase.from("lesson_plans").select("date, section_id, subject_id, chapter_id, topic, notes").eq("class_id", CLASS_ID).gte("date", start).lte("date", end);
    if (!data?.length) throw new Error("Nothing planned this week to copy.");
    const rows = data.map((r) => ({ ...r, date: new Date(new Date(r.date).getTime() + 7 * 864e5).toISOString().slice(0, 10), class_id: CLASS_ID, created_by: user.id }));
    const { error } = await supabase.from("lesson_plans").insert(rows);
    if (error) throw new Error(error.message);
    revalidatePath("/planner");
    return { count: rows.length };
  });
}
