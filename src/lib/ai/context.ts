import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embedTexts } from "./gemini";

export type ChapterInfo = { id: string; number: number; title: string; subject: string; book: string };

/**
 * Builds the grounding text for a generation: the full text of each selected chapter (plus passages from
 * uploads tagged to it). If specific topics are picked, the most relevant passages come first.
 * Budget keeps prompts inside the free tier's comfortable size.
 */
export async function buildChapterContext(
  db: SupabaseClient,
  chapterIds: string[],
  opts: { topics?: string[]; weights?: Record<string, number>; budgetChars?: number } = {}
): Promise<{ text: string; chapters: ChapterInfo[] }> {
  const budget = opts.budgetChars ?? 180_000;
  const { data: chs, error } = await db
    .from("chapters")
    .select("id, number, title, text_content, book_id, books!chapters_book_id_fkey(title), subjects(name)")
    .in("id", chapterIds);
  if (error) throw new Error(error.message);
  if (!chs?.length) throw new Error("Pick at least one chapter that has been processed in the Library.");
  const ordered = chapterIds.map((id) => chs.find((c) => c.id === id)).filter(Boolean) as typeof chs;
  const missing = ordered.filter((c) => !c.text_content);
  if (missing.length === ordered.length) throw new Error("These chapters have no text yet. Process them in the Library first.");

  // Passages from teacher uploads tagged to these chapters
  const { data: extra } = await db.from("chunks").select("chapter_id, content, book_id").in("chapter_id", chapterIds).order("seq").limit(400);

  let topicHits: Map<string, string[]> | null = null;
  if (opts.topics?.length) {
    topicHits = new Map();
    const q = await embedTexts([opts.topics.join("; ")], "RETRIEVAL_QUERY").catch(() => null);
    if (q) {
      const { data: hits } = await db.rpc("match_chunks", { query_embedding: JSON.stringify(q[0]), chapter_filter: chapterIds, match_count: 24 });
      for (const h of (hits ?? []) as { chapter_id: string; content: string }[]) {
        topicHits.set(h.chapter_id, [...(topicHits.get(h.chapter_id) ?? []), h.content]);
      }
    }
  }

  const per = Math.floor(budget / ordered.length);
  const parts: string[] = [];
  for (const c of ordered) {
    const book = (c.books as unknown as { title: string })?.title ?? "";
    const subject = (c.subjects as unknown as { name: string })?.name ?? "";
    const own = (c.text_content ?? "").replace(/\f/g, "\n");
    const uploads = (extra ?? []).filter((x) => x.chapter_id === c.id && x.book_id !== c.book_id).map((x) => x.content).join("\n");
    const focus = topicHits?.get(c.id)?.join("\n\n") ?? "";
    let body = "";
    if (focus) body += `[Most relevant passages for the chosen topics: ${opts.topics!.join(", ")}]\n${focus}\n\n[Full chapter]\n`;
    body += own;
    if (uploads) body += `\n\n[Teacher's uploaded notes for this chapter]\n${uploads}`;
    const weight = opts.weights?.[c.id];
    parts.push(`### Chapter ${c.number}: ${c.title} (${subject} – ${book})${weight ? ` – weight ${weight}%` : ""}\n${body.slice(0, per)}`);
  }
  return {
    text: parts.join("\n\n"),
    chapters: ordered.map((c) => ({
      id: c.id, number: c.number, title: c.title,
      subject: (c.subjects as unknown as { name: string })?.name ?? "", book: (c.books as unknown as { title: string })?.title ?? "",
    })),
  };
}

export function languageRule(lang: "en" | "hi" | "bilingual") {
  if (lang === "hi") return "Write everything in simple Hindi (Devanagari). Keep numbers as digits and units like cm, m, kg.";
  if (lang === "bilingual") return "Write every text field bilingually: the English sentence first, then the Hindi (Devanagari) translation on a new line.";
  return "Write in simple English.";
}
