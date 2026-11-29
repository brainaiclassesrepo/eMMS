import { apiAuth, handle } from "@/lib/actions/api";
import { chapterPdfUrl, discoverNcertBooks, downloadBytes } from "@/lib/kb/ncert";
import { sha256 } from "@/lib/kb/extract";
import { CLASS_GRADE, CLASS_ID } from "@/lib/config";

export const maxDuration = 60;

/** Re-checks NCERT for revised editions: chapter count from the live catalogue + hash of chapter 1. */
export async function POST() {
  return handle(async () => {
    const { supabase } = await apiAuth();
    const catalogue = await discoverNcertBooks(CLASS_GRADE);
    const { data: books } = await supabase.from("books").select("id, title, ncert_code, chapter_count").eq("class_id", CLASS_ID).eq("source_type", "fetched");
    const results: { id: string; title: string; update: boolean; reason?: string }[] = [];
    for (const b of books ?? []) {
      const live = catalogue.find((c) => c.code === b.ncert_code);
      let update = false;
      let reason: string | undefined;
      if (!live) reason = "No longer listed on NCERT";
      else if (live.chapters !== b.chapter_count) { update = true; reason = `NCERT now lists ${live.chapters} chapters (you have ${b.chapter_count})`; }
      else {
        const { data: ch1 } = await supabase.from("chapters").select("file_hash").eq("book_id", b.id).eq("number", 1).single();
        try {
          const hash = sha256(await downloadBytes(chapterPdfUrl(b.ncert_code!, 1), 2));
          if (ch1?.file_hash && hash !== ch1.file_hash) { update = true; reason = "Chapter 1 has been revised on NCERT"; }
        } catch { reason = "Couldn't reach NCERT just now"; }
      }
      await supabase.from("books").update({ update_available: update, last_checked_at: new Date().toISOString() }).eq("id", b.id);
      results.push({ id: b.id, title: b.title, update, reason });
    }
    return { results };
  });
}
