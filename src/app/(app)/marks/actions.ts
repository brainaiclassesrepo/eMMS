"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";
import { CLASS_ID } from "@/lib/config";

const TestSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  type: z.enum(["class_test", "unit_test", "periodic_test", "half_yearly", "annual", "worksheet", "other"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  max_marks: z.coerce.number().positive().max(1000),
  subject_id: z.string().uuid().nullable(),
  section_ids: z.array(z.string().uuid()),
  chapter_weights: z.array(z.object({ chapter_id: z.string().uuid(), weight: z.number().min(0).max(100) })),
});
export type TestInput = z.input<typeof TestSchema>;

export async function saveTest(input: TestInput) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { id, ...v } = TestSchema.parse(input);
    if (id) {
      const { error } = await supabase.from("assessments").update(v).eq("id", id);
      if (error) throw new Error(error.message);
      revalidatePath("/marks");
      return { id };
    }
    const { data, error } = await supabase.from("assessments").insert({ ...v, class_id: CLASS_ID, created_by: user.id }).select("id").single();
    if (error) throw new Error(error.message);
    revalidatePath("/marks");
    return { id: data.id as string };
  });
}

export async function deleteTest(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { error } = await supabase.from("assessments").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/marks");
  });
}

const MarkSchema = z.object({ student_id: z.string().uuid(), score: z.number().min(0).nullable(), status: z.enum(["present", "absent", "not_submitted"]) });

export async function saveMarks(assessmentId: string, rows: z.input<typeof MarkSchema>[]) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { data: t } = await supabase.from("assessments").select("max_marks").eq("id", assessmentId).single();
    if (!t) throw new Error("Test not found");
    const clean = rows.map((r) => MarkSchema.parse(r));
    const over = clean.find((r) => r.score != null && r.score > Number(t.max_marks));
    if (over) throw new Error(`A score is more than the maximum (${t.max_marks}).`);
    const toDelete = clean.filter((r) => r.status === "present" && r.score == null).map((r) => r.student_id);
    const toSave = clean.filter((r) => !(r.status === "present" && r.score == null))
      .map((r) => ({ ...r, score: r.status === "present" ? r.score : null, assessment_id: assessmentId, updated_by: user.id, updated_at: new Date().toISOString() }));
    if (toSave.length) {
      const { error } = await supabase.from("marks").upsert(toSave, { onConflict: "assessment_id,student_id" });
      if (error) throw new Error(error.message);
    }
    if (toDelete.length) await supabase.from("marks").delete().eq("assessment_id", assessmentId).in("student_id", toDelete);
    return { saved: clean.length };
  });
}
