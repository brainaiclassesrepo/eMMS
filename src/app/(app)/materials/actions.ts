"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";

export async function saveMaterial(id: string, title: string, content: unknown, note = "Edited") {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const t = z.string().min(1).max(150).parse(title);
    const { data: cur } = await supabase.from("materials").select("version").eq("id", id).single();
    if (!cur) throw new Error("Not found");
    const version = cur.version + 1;
    const { error } = await supabase.from("materials").update({ title: t, content, version }).eq("id", id);
    if (error) throw new Error(error.message);
    await supabase.from("material_versions").insert({ material_id: id, version, title: t, content, note, created_by: user.id });
    revalidatePath(`/materials/${id}`);
    return { version };
  });
}

export async function restoreVersion(id: string, version: number) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { data: v } = await supabase.from("material_versions").select("title, content").eq("material_id", id).eq("version", version).single();
    if (!v) throw new Error("Version not found");
    const r = await saveMaterial(id, v.title, v.content, `Restored v${version}`);
    if (!r.ok) throw new Error(r.error);
  });
}

export async function duplicateMaterial(id: string) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { data: m } = await supabase.from("materials").select("*").eq("id", id).single();
    if (!m) throw new Error("Not found");
    const { id: _old, created_at: _c, updated_at: _u, ...rest } = m;
    const { data, error } = await supabase.from("materials").insert({ ...rest, title: `${m.title} (copy)`, version: 1, created_by: user.id }).select("id").single();
    if (error) throw new Error(error.message);
    await supabase.from("material_versions").insert({ material_id: data.id, version: 1, title: `${m.title} (copy)`, content: m.content, note: "Duplicated", created_by: user.id });
    revalidatePath("/materials");
    return { id: data.id as string };
  });
}

export async function deleteMaterial(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { error } = await supabase.from("materials").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/materials");
  });
}

export async function setFinal(id: string, final: boolean) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    await supabase.from("materials").update({ status: final ? "final" : "draft" }).eq("id", id);
    revalidatePath(`/materials/${id}`);
  });
}

const EXAM_TYPES = ["class_test", "unit_test", "periodic_test", "half_yearly", "annual"];

/** Creates a marks assessment from an exam paper, with chapter weights so analytics can go chapter-wise. */
export async function createAssessmentFromExam(id: string, date: string) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { data: m } = await supabase.from("materials").select("id, class_id, title, type, subject_id, chapter_ids, section_ids, options, content").eq("id", id).single();
    if (!m || m.type !== "exam") throw new Error("Exam not found");
    const existing = await supabase.from("assessments").select("id").eq("material_id", id).maybeSingle();
    if (existing.data) return { id: existing.data.id as string };
    const bp = (m.content as { blueprint?: { exam_type?: string; total_marks?: number } }).blueprint ?? {};
    const max = Number(bp.total_marks) || 0;
    if (max <= 0) throw new Error("This paper has no total marks");
    const w = ((m.options as { weights?: Record<string, number> }).weights ?? {}) as Record<string, number>;
    const ids = m.chapter_ids as string[];
    const raw = ids.map((c) => ({ chapter_id: c, weight: Math.max(0, Number(w[c] ?? 0)) }));
    const sum = raw.reduce((a, r) => a + r.weight, 0);
    let weights = sum > 0 ? raw.map((r) => ({ ...r, weight: Math.round((r.weight / sum) * 100) })) : raw.map((r) => ({ ...r, weight: Math.round(100 / Math.max(1, ids.length)) }));
    weights = weights.filter((r) => r.weight > 0);
    const type = EXAM_TYPES.includes(bp.exam_type ?? "") ? bp.exam_type : "other";
    const { data, error } = await supabase.from("assessments").insert({
      class_id: m.class_id, subject_id: m.subject_id, material_id: m.id, name: m.title.slice(0, 120), type,
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(date), max_marks: max, section_ids: m.section_ids, chapter_weights: weights, created_by: user.id,
    }).select("id").single();
    if (error) throw new Error(error.message);
    revalidatePath(`/materials/${id}`);
    return { id: data.id as string };
  });
}
