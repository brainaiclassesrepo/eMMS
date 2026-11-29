import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { chapterPdfUrl, downloadBytes } from "./ncert";
import { chunkPages, findTopics, guessChapterTitle, looksScanned, pdfPages, sha256 } from "./extract";
import { embedTexts, generateJSON, hasAI } from "@/lib/ai/gemini";

type DB = SupabaseClient;

async function setChapter(db: DB, id: string, patch: Record<string, unknown>) {
  const { error } = await db.from("chapters").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Recomputes a book's overall status/progress from its chapters. */
export async function refreshBookStatus(db: DB, bookId: string) {
  const { data: chs } = await db.from("chapters").select("status").eq("book_id", bookId);
  const list = chs ?? [];
  const done = list.filter((c) => c.status === "ready").length;
  const failed = list.filter((c) => c.status === "error").length;
  const active = list.find((c) => !["ready", "error", "pending"].includes(c.status));
  const status = list.length && done === list.length ? "ready" : failed && done + failed === list.length ? (done ? "ready" : "error") : (active?.status ?? (done ? "indexing" : "pending"));
  await db.from("books").update({
    status, progress: list.length ? Math.round((done / list.length) * 100) : 0, chapter_count: list.length,
    status_detail: failed ? `${failed} chapter(s) failed – retry from the Library` : null,
    ...(status === "ready" ? { downloaded_at: new Date().toISOString() } : {}),
  }).eq("id", bookId);
}

/** Text → topics + chunks (+ embeddings when AI is configured). Replaces existing ones for the chapter. */
export async function indexChapterText(db: DB, opts: { chapterId: string; bookId: string; pages: string[]; addTopics: boolean; keepExisting?: boolean }) {
  const { chapterId, bookId, pages } = opts;
  if (opts.addTopics) {
    const topics = findTopics(pages);
    await db.from("topics").delete().eq("chapter_id", chapterId);
    if (topics.length) await db.from("topics").insert(topics.map((t, i) => ({ chapter_id: chapterId, title: t.title, sort_order: i })));
  }
  const chunks = chunkPages(pages);
  if (!opts.keepExisting) await db.from("chunks").delete().eq("chapter_id", chapterId).eq("book_id", bookId);
  const { data: maxSeq } = await db.from("chunks").select("seq").eq("chapter_id", chapterId).order("seq", { ascending: false }).limit(1);
  const base = (maxSeq?.[0]?.seq ?? -1) + 1;
  let vectors: number[][] | null = null;
  try {
    vectors = await embedTexts(chunks.map((c) => c.content));
  } catch {
    vectors = null; // embeddings are an optimisation; generation still works from full chapter text
  }
  const rows = chunks.map((c, i) => ({
    chapter_id: chapterId, book_id: bookId, seq: base + i, page: c.page, content: c.content,
    embedding: vectors?.[i] ? JSON.stringify(vectors[i]) : null,
  }));
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await db.from("chunks").insert(rows.slice(i, i + 100));
    if (error) throw new Error(error.message);
  }
  return { chunks: rows.length, embedded: !!vectors };
}

/** Download → extract → split → index one NCERT chapter. Safe to re-run. */
export async function processNcertChapter(db: DB, chapterId: string) {
  const { data: ch, error } = await db.from("chapters").select("*, books!chapters_book_id_fkey(id, ncert_code, title, medium)").eq("id", chapterId).single();
  if (error || !ch) throw new Error("Chapter not found");
  const book = ch.books as { id: string; ncert_code: string; title: string; medium: string | null };
  const url = chapterPdfUrl(book.ncert_code, ch.number);
  try {
    await setChapter(db, chapterId, { status: "downloading", status_detail: null, source_url: url });
    await refreshBookStatus(db, book.id);
    const bytes = await downloadBytes(url, 2, 60_000);
    const hash = sha256(bytes);
    const path = `${book.id}/${String(ch.number).padStart(2, "0")}.pdf`;
    const up = await db.storage.from("books").upload(path, bytes, { contentType: "application/pdf", upsert: true });
    if (up.error) throw new Error("Storage: " + up.error.message);

    await setChapter(db, chapterId, { status: "extracting", storage_path: path, file_hash: hash });
    let pages = await pdfPages(bytes);
    // Devanagari text in NCERT PDFs often extracts garbled (legacy font encodings), so Hindi/Sanskrit
    // books are read with Gemini's PDF vision when a key is configured.
    const devanagari = book.medium === "Hindi" || book.medium === "Sanskrit";
    if ((looksScanned(pages) || devanagari) && hasAI()) {
      try {
        pages = await ocrPdf(bytes);
      } catch (e) {
        if (looksScanned(pages)) throw e;
      }
    }

    const title = ch.title?.startsWith("Chapter ") ? guessChapterTitle(pages[0] ?? "", ch.title) : ch.title;
    await setChapter(db, chapterId, {
      status: "indexing", title, page_start: 1, page_end: pages.length, page_count: pages.length, text_content: pages.join("\n\f\n"),
    });
    await indexChapterText(db, { chapterId, bookId: book.id, pages, addTopics: true });
    await setChapter(db, chapterId, { status: "ready" });
  } catch (e) {
    await setChapter(db, chapterId, { status: "error", status_detail: (e as Error).message.slice(0, 300) });
  }
  await refreshBookStatus(db, book.id);
  const { data: after } = await db.from("chapters").select("id, number, title, status, status_detail").eq("id", chapterId).single();
  return after;
}

const ocrSchema = z.object({ pages: z.array(z.string()) });

/** OCR fallback for scanned PDFs using Gemini's PDF vision (free tier). */
export async function ocrPdf(bytes: Uint8Array): Promise<string[]> {
  if (bytes.byteLength > 18 * 1024 * 1024) throw new Error("Scanned PDF is too large for OCR (max 18 MB). Please split it.");
  const { data } = await generateJSON({
    schema: ocrSchema,
    pdf: { data: bytes },
    prompt: "This is a scanned school book. Transcribe the text of every page exactly, in its original language (English, Hindi or Sanskrit). Return one string per page in order. Do not summarise.",
    temperature: 0,
  });
  return data.pages;
}

/** Processes a teacher-uploaded PDF already stored in the books bucket. */
export async function processUpload(db: DB, bookId: string) {
  const { data: book } = await db.from("books").select("*").eq("id", bookId).single();
  if (!book) throw new Error("Upload not found");
  const { data: chs } = await db.from("chapters").select("id, title").eq("book_id", bookId);
  const target = chs?.[0];
  if (!target) throw new Error("Upload has no chapter row");
  try {
    await db.from("books").update({ status: "extracting", progress: 20 }).eq("id", bookId);
    await setChapter(db, target.id, { status: "extracting" });
    const { data: file, error } = await db.storage.from("books").download(book.storage_path!);
    if (error || !file) throw new Error("Couldn't read the uploaded file");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let pages = await pdfPages(bytes);
    let ocr = false;
    if (looksScanned(pages)) {
      if (!hasAI()) throw new Error("This PDF looks scanned. OCR needs the Gemini key.");
      await db.from("books").update({ status_detail: "Scanned PDF – reading it with OCR…" }).eq("id", bookId);
      pages = await ocrPdf(bytes);
      ocr = true;
    }
    await db.from("books").update({ status: "indexing", progress: 60, file_hash: sha256(bytes) }).eq("id", bookId);
    // Tagged to an existing textbook chapter → its chunks also feed that chapter's generations.
    const linkedChapter = (book as { linked_chapter_id?: string | null }).linked_chapter_id;
    await setChapter(db, target.id, { status: "indexing", page_start: 1, page_end: pages.length, page_count: pages.length, text_content: pages.join("\n\f\n") });
    await indexChapterText(db, { chapterId: target.id, bookId, pages, addTopics: true });
    if (linkedChapter) await indexChapterText(db, { chapterId: linkedChapter, bookId, pages, addTopics: false, keepExisting: true });
    await setChapter(db, target.id, { status: "ready" });
    await db.from("books").update({ status: "ready", progress: 100, chapter_count: 1, downloaded_at: new Date().toISOString(), status_detail: ocr ? "Read with OCR" : null }).eq("id", bookId);
  } catch (e) {
    await setChapter(db, target.id, { status: "error", status_detail: (e as Error).message });
    await db.from("books").update({ status: "error", status_detail: (e as Error).message.slice(0, 300) }).eq("id", bookId);
  }
}
