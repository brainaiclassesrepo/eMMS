import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CLASS_ID } from "@/lib/config";
import { analyse, type ATest, type AMark, type AStudent } from "@/lib/progress/analytics";
import type { Assessment, Student } from "@/lib/types";

/** Everything Marks & Progress needs, optionally narrowed to one subject. */
export async function getProgress(opts: { subjectId?: string | null; threshold: number }) {
  const supabase = await createClient();
  let tq = supabase.from("assessments").select("*").eq("class_id", CLASS_ID).order("date", { ascending: false });
  if (opts.subjectId) tq = tq.eq("subject_id", opts.subjectId);
  const [{ data: students }, { data: tests }] = await Promise.all([
    supabase.from("students").select("*").order("roll_no"),
    tq,
  ]);
  const testIds = (tests ?? []).map((t) => t.id);
  const { data: marks } = testIds.length ? await supabase.from("marks").select("assessment_id, student_id, score, status").in("assessment_id", testIds) : { data: [] };
  const chapterIds = [...new Set((tests ?? []).flatMap((t) => (t.chapter_weights ?? []).map((c: { chapter_id: string }) => c.chapter_id)))];
  const { data: chapters } = chapterIds.length
    ? await supabase.from("chapters").select("id, number, title, subject_id").in("id", chapterIds)
    : { data: [] as { id: string; number: number; title: string; subject_id: string }[] };
  const analysis = analyse((students ?? []) as AStudent[], (tests ?? []) as ATest[], (marks ?? []) as AMark[], opts.threshold);
  return {
    students: (students ?? []) as Student[],
    tests: (tests ?? []) as Assessment[],
    marks: (marks ?? []) as AMark[],
    chapters: chapters ?? [],
    analysis,
  };
}

/** Attendance % per student over the last `days` days (only days that were marked count). */
export async function getAttendanceSummary(days = 60) {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const { data } = await supabase.from("attendance").select("student_id, status").gte("date", since);
  const acc = new Map<string, { p: number; n: number }>();
  for (const r of data ?? []) {
    const a = acc.get(r.student_id) ?? { p: 0, n: 0 };
    a.n++; if (r.status !== "absent") a.p++;
    acc.set(r.student_id, a);
  }
  return (id: string) => { const a = acc.get(id); return a && a.n ? Math.round((a.p / a.n) * 100) : null; };
}
