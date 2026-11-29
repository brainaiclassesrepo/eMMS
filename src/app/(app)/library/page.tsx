import { Library } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient } from "@/lib/supabase/server";
import { CLASS_ID } from "@/lib/config";
import { LibraryClient } from "./library-client";
import type { Book } from "@/lib/types";

export const metadata = { title: "Library" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ upload?: string }> }) {
  const ctx = await requireContext();
  const supabase = await createClient();
  const [{ data: books }, { data: chapters }] = await Promise.all([
    supabase.from("books").select("*").eq("class_id", CLASS_ID).order("created_at"),
    supabase.from("chapters").select("id, book_id, subject_id, number, title, status").order("number"),
  ]);
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="Library" subtitle={`${ctx.className} books, chapters and your uploads`} icon={<Library className="h-6 w-6" />} />
      <LibraryClient books={(books ?? []) as Book[]} chapters={chapters ?? []} openUpload={sp.upload === "1"} />
    </>
  );
}
