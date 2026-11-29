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
