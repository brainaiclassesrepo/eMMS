import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CLASS_ID } from "@/lib/config";
import type { MaterialType } from "@/lib/types";
import type { Selection } from "@/lib/ai/generators";

export async function saveNewMaterial(db: SupabaseClient, userId: string, m: { type: MaterialType; title: string; sel: Selection; options?: Record<string, unknown>; content: unknown }) {
  const { data, error } = await db.from("materials").insert({
    class_id: CLASS_ID, type: m.type, title: m.title.slice(0, 150), subject_id: m.sel.subject_id, chapter_ids: m.sel.chapter_ids,
    section_ids: m.sel.section_ids, language: m.sel.language, difficulty: m.sel.difficulty,
    options: { ...m.options, topics: m.sel.topics, weights: m.sel.weights }, content: m.content, version: 1, created_by: userId,
  }).select("id").single();
  if (error) throw new Error(error.message);
  await db.from("material_versions").insert({ material_id: data.id, version: 1, title: m.title, content: m.content, note: "Generated", created_by: userId });
  return data.id as string;
}

/** Saves new content as the next version of an existing material (used by Regenerate). */
export async function saveAsNewVersion(db: SupabaseClient, userId: string, id: string, title: string, content: unknown, note: string) {
  const { data: cur, error } = await db.from("materials").select("version").eq("id", id).single();
  if (error || !cur) throw new Error("Material not found");
  const version = cur.version + 1;
  const { error: e1 } = await db.from("materials").update({ title, content, version }).eq("id", id);
  if (e1) throw new Error(e1.message);
  await db.from("material_versions").insert({ material_id: id, version, title, content, note, created_by: userId });
  return id;
}
