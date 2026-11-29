import { z } from "zod";
import { apiAuth, handle } from "@/lib/actions/api";
import { discoverNcertBooks, downloadBytes, NCERT_BASE } from "@/lib/kb/ncert";
import { parseContents, pdfPages } from "@/lib/kb/extract";
import { CLASS_GRADE, CLASS_ID } from "@/lib/config";

export const maxDuration = 300;

/** Creates book + chapter rows for the ticked NCERT books. Processing happens chapter by chapter. */
export async function POST(req: Request) {
  return handle(async () => {
    const { supabase, profile } = await apiAuth({ admin: true });
    const { codes } = z.object({ codes: z.array(z.string().regex(/^[a-z0-9]{3,16}$/)).min(1).max(20) }).parse(await req.json());
    const catalogue = await discoverNcertBooks(CLASS_GRADE); // re-verify against the live NCERT list; never trust client data
    const { data: subjects } = await supabase.from("subjects").select("id, code").eq("class_id", CLASS_ID);
    const created: string[] = [];
    const started = Date.now();
    for (const code of codes) {
      const b = catalogue.find((x) => x.code === code);
      if (!b) continue;
      const { data: dup } = await supabase.from("books").select("id, subject_id").eq("class_id", CLASS_ID).eq("ncert_code", code).maybeSingle();
      if (dup) {
        // A previous attempt may have timed out after creating the book but before its chapters.
        const { count } = await supabase.from("chapters").select("id", { count: "exact", head: true }).eq("book_id", dup.id);
        if (count) { created.push(dup.id); continue; }
      }
      const { data: book, error } = dup ? { data: dup, error: null } : await supabase.from("books").insert({
        class_id: CLASS_ID, subject_id: subjects?.find((s) => s.code === b.subjectCode)?.id ?? null, title: b.title,
        source_type: "fetched", kind: "textbook", source_url: b.pageUrl, ncert_code: code, cover_url: b.coverUrl, medium: b.medium,
        edition: `NCERT ${new Date().getFullYear()}`, status: "pending", chapter_count: b.chapters, created_by: profile.id,
      }).select("id, subject_id").single();
      if (error) throw new Error(error.message);
      let titles = new Map<number, string>();
      // Chapter titles from the prelims PDF are a nice-to-have: give it a short budget so book creation stays fast.
      if (Date.now() - started < 120_000) try {
        const prelims = downloadBytes(`${NCERT_BASE}/textbook/pdf/${code}ps.pdf`, 1, 15_000).then(pdfPages).then(parseContents);
        titles = await Promise.race([prelims, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("slow")), 20_000))]);
      } catch {
        // No prelims PDF: titles are guessed from each chapter's first page instead.
      }
      const rows = Array.from({ length: b.chapters }, (_, i) => ({ book_id: book.id, subject_id: book.subject_id, number: i + 1, title: titles.get(i + 1) ?? `Chapter ${i + 1}` }));
      const { error: e2 } = await supabase.from("chapters").insert(rows);
      if (e2) throw new Error(e2.message);
      created.push(book.id);
    }
    return { bookIds: created };
  });
}
