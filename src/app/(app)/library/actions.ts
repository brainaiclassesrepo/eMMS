"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, run } from "@/lib/actions/guard";

export async function updateChapter(id: string, patch: { title?: string; page_start?: number | null; page_end?: number | null }) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const v = z.object({ title: z.string().min(1).max(150).optional(), page_start: z.number().int().min(1).nullable().optional(), page_end: z.number().int().min(1).nullable().optional() }).parse(patch);
    const { error } = await supabase.from("chapters").update(v).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/library", "layout");
  });
}

export async function saveTopics(chapterId: string, titles: string[]) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const clean = titles.map((t) => t.trim()).filter(Boolean).slice(0, 60);
    const { data: existing } = await supabase.from("topics").select("id, title").eq("chapter_id", chapterId).order("sort_order");
    const keep = new Map((existing ?? []).map((t) => [t.title, t.id]));
    await supabase.from("topics").delete().eq("chapter_id", chapterId).not("title", "in", `(${clean.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(",") || '""'})`);
    for (const [i, title] of clean.entries()) {
      const id = keep.get(title);
      if (id) await supabase.from("topics").update({ sort_order: i }).eq("id", id);
      else await supabase.from("topics").insert({ chapter_id: chapterId, title, sort_order: i });
    }
    revalidatePath(`/library/chapter/${chapterId}`);
  });
}

export async function deleteBook(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    const { data: chs } = await supabase.from("chapters").select("storage_path").eq("book_id", id);
    const { data: book } = await supabase.from("books").select("storage_path").eq("id", id).single();
    const paths = [...(chs ?? []).map((c) => c.storage_path), book?.storage_path].filter(Boolean) as string[];
    if (paths.length) await supabase.storage.from("books").remove([...new Set(paths)]);
    const { error } = await supabase.from("books").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/library");
  });
}
