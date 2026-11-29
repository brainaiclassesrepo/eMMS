"use server";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";

const Row = z.object({ student_id: z.string().uuid(), status: z.enum(["present", "absent", "late"]) });

export async function saveAttendance(date: string, rows: z.input<typeof Row>[]) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const d = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(date);
    if (d > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) throw new Error("You can't mark attendance for a future date.");
    const clean = rows.map((r) => ({ ...Row.parse(r), date: d, marked_by: user.id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("attendance").upsert(clean, { onConflict: "student_id,date" });
    if (error) throw new Error(error.message);
    return { count: clean.length };
  });
}
