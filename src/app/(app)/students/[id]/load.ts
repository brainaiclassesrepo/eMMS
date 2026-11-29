import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/lib/data/context";
import { pctOf, round, type ATest } from "@/lib/progress/analytics";
import type { Student } from "@/lib/types";

/** One student's tests (by subject), attendance and averages. */
export async function loadStudent(id: string) {
  const ctx = await requireContext();
  const supabase = await createClient();
  const { data: s } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  const student = s as Student;
  const [{ data: tests }, { data: marks }, { data: att }] = await Promise.all([
    supabase.from("assessments").select("*").order("date"),
    supabase.from("marks").select("assessment_id, score, status").eq("student_id", id),
    supabase.from("attendance").select("date, status").eq("student_id", id).order("date", { ascending: false }).limit(120),
  ]);
  const byTest = new Map((marks ?? []).map((m) => [m.assessment_id, m]));
  const rows = ((tests ?? []) as ATest[] & { type: string }[])
    .filter((t) => !t.section_ids?.length || t.section_ids.includes(student.section_id))
    .map((t) => {
      const m = byTest.get(t.id);
      return { id: t.id, name: t.name, date: t.date, subject_id: t.subject_id, max: Number(t.max_marks), score: m?.score ?? null, status: m?.status ?? null, pct: round(pctOf(m ? { ...m, assessment_id: t.id, student_id: id } : undefined, t), 1) };
    });
  const subjects = ctx.subjects.map((sub) => {
    const r = rows.filter((x) => x.subject_id === sub.id);
    const vals = r.map((x) => x.pct).filter((x): x is number => x != null);
    return { ...sub, tests: r, avg: vals.length ? round(vals.reduce((a, b) => a + b, 0) / vals.length, 1) : null };
  }).filter((x) => x.tests.length);
  const vals = rows.map((x) => x.pct).filter((x): x is number => x != null);
  const attList = att ?? [];
  const present = attList.filter((a) => a.status !== "absent").length;
  return {
    ctx, student,
    section: ctx.sections.find((x) => x.id === student.section_id)?.name ?? "",
    rows, subjects,
    overall: vals.length ? round(vals.reduce((a, b) => a + b, 0) / vals.length, 1) : null,
    attendance: { list: attList, pct: attList.length ? Math.round((present / attList.length) * 100) : null, present, total: attList.length },
    threshold: ctx.school.settings.attention_threshold ?? 40,
  };
}
