"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";

const phone = z.string().trim().max(20).transform((s) => s.replace(/[^\d+]/g, "")).optional().nullable();
const StudentSchema = z.object({
  id: z.string().uuid().optional(),
  section_id: z.string().uuid(),
  roll_no: z.coerce.number().int().min(1).max(999),
  name: z.string().trim().min(1, "Name is needed").max(80),
  parent_name: z.string().trim().max(80).optional().nullable(),
  parent_whatsapp: phone,
  notes: z.string().max(2000).optional().nullable(),
});
export type StudentInput = z.input<typeof StudentSchema>;

export async function saveStudent(input: StudentInput) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const v = StudentSchema.parse(input);
    const row = { section_id: v.section_id, roll_no: v.roll_no, name: v.name, parent_name: v.parent_name || null, parent_whatsapp: v.parent_whatsapp || null, notes: v.notes ?? null };
    const q = v.id ? supabase.from("students").update(row).eq("id", v.id) : supabase.from("students").insert(row);
    const { error } = await q;
    if (error) throw new Error(error.code === "23505" ? `Roll number ${v.roll_no} is already used in this section.` : error.message);
    revalidatePath("/students");
  });
}

export async function saveNotes(id: string, notes: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { error } = await supabase.from("students").update({ notes: notes.slice(0, 2000) }).eq("id", id);
    if (error) throw new Error(error.message);
  });
}

export async function deleteStudent(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { error } = await supabase.from("students").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/students");
  });
}

/** Upserts by (section, roll no). Returns counts so the teacher sees what happened. */
export async function importStudents(rows: StudentInput[]) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    if (rows.length > 500) throw new Error("Please import at most 500 students at a time.");
    const clean = rows.map((r) => StudentSchema.parse(r)).map(({ id: _id, ...r }) => ({ ...r, parent_name: r.parent_name || null, parent_whatsapp: r.parent_whatsapp || null, notes: r.notes ?? null }));
    const { error } = await supabase.from("students").upsert(clean, { onConflict: "section_id,roll_no" });
    if (error) throw new Error(error.message);
    revalidatePath("/students");
    return { count: clean.length };
  });
}
