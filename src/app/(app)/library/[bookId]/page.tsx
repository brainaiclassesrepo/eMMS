import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/lib/data/context";
import { BookDetail } from "./book-detail";

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  await requireContext();
  const { bookId } = await params;
  const supabase = await createClient();
  const [{ data: book }, { data: chapters }] = await Promise.all([
    supabase.from("books").select("*").eq("id", bookId).maybeSingle(),
    supabase.from("chapters").select("id, number, title, page_start, page_end, page_count, status, status_detail, source_url, file_hash").eq("book_id", bookId).order("number"),
  ]);
  if (!book) notFound();
  return <BookDetail book={book} chapters={chapters ?? []} />;
}
