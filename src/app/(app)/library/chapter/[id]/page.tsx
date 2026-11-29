import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/lib/data/context";
import { ChapterView } from "./chapter-view";

export default async function ChapterPage({ params }: { params: Promise<{ id: string }> }) {
  await requireContext();
  const { id } = await params;
  const supabase = await createClient();
  const { data: ch } = await supabase.from("chapters").select("id, book_id, subject_id, number, title, page_count, storage_path, text_content, status, source_url, books!chapters_book_id_fkey(title, source_type)").eq("id", id).maybeSingle();
  if (!ch) notFound();
  const [{ data: topics }, signed, { count: refs }] = await Promise.all([
    supabase.from("topics").select("id, title").eq("chapter_id", id).order("sort_order"),
    ch.storage_path ? supabase.storage.from("books").createSignedUrl(ch.storage_path, 3600) : Promise.resolve({ data: null }),
    supabase.from("chunks").select("id", { count: "exact", head: true }).eq("chapter_id", id).neq("book_id", ch.book_id),
  ]);
  const book = ch.books as unknown as { title: string; source_type: string };
  return <ChapterView chapter={{ ...ch, bookTitle: book.title }} topics={topics ?? []} pdfUrl={signed.data?.signedUrl ?? null} linkedRefs={refs ?? 0} />;
}
