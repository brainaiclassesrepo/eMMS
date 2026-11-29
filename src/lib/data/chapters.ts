import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CLASS_ID } from "@/lib/config";

export type PickerChapter = { id: string; subject_id: string; number: number; title: string; book: string; topics: string[] };

/** Ready chapters of NCERT textbooks (plus uploaded textbooks) grouped for the generator pickers. */
export async function getPickerChapters(): Promise<PickerChapter[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chapters")
    .select("id, subject_id, number, title, status, books!chapters_book_id_fkey!inner(title, class_id, kind, source_type, linked_chapter_id), topics(title, sort_order)")
    .eq("status", "ready")
    .eq("books.class_id", CLASS_ID)
    .order("number");
  return (data ?? [])
    .filter((c) => c.subject_id && !(c.books as unknown as { linked_chapter_id: string | null }).linked_chapter_id)
    .map((c) => {
      const b = c.books as unknown as { title: string; kind: string; source_type: string };
      return {
        id: c.id, subject_id: c.subject_id!, number: c.number, title: c.title, book: b.source_type === "uploaded" ? `${b.title} (upload)` : b.title,
        topics: ((c.topics ?? []) as { title: string; sort_order: number }[]).sort((x, y) => x.sort_order - y.sort_order).map((t) => t.title),
      };
    });
}
