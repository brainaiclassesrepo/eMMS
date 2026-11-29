import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { secureFetch } from "./secure-fetch";
import { generateJSON, hasAI } from "@/lib/ai/gemini";

export type SchoolListResult =
  | { found: false; reason: string; searched?: string }
  | { found: true; url: string; books: { subject: string; title: string; publisher: string; isNcert: boolean }[] };

const listSchema = z.object({
  found: z.boolean(),
  books: z.array(z.object({ subject: z.string(), title: z.string(), publisher: z.string(), isNcert: z.boolean() })),
});

/**
 * Looks for Manav Mangal School's published Class 6 book list on the school's own website.
 * The school's site host is the only non-government host the fetcher will touch.
 */
export async function findSchoolBookList(db: SupabaseClient, schoolId: string, urlOverride?: string): Promise<SchoolListResult> {
  const { data: school } = await db.from("schools").select("website").eq("id", schoolId).single();
  const raw = (urlOverride || school?.website || "").trim();
  if (!raw) return { found: false, reason: "No school website is set, so we're using the official NCERT books." };
  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return { found: false, reason: "The school website address doesn't look right." };
  }
  if (!hasAI()) return { found: false, reason: "Reading the school's list needs the Gemini key; using NCERT books.", searched: url.toString() };
  try {
    const res = await secureFetch(url.toString(), { extraHosts: [url.hostname], timeoutMs: 20_000 });
    const html = await res.text();
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 60_000);
    const { data } = await generateJSON({
      schema: listSchema,
      context: text,
      prompt: "This is text from Manav Mangal School's website. If it contains the book list for Class 6 (Grade VI), list each book with subject, title, publisher and whether it is an NCERT book. If there is no Class 6 book list, return found=false and an empty list.",
      temperature: 0,
    });
    if (!data.found || !data.books.length) return { found: false, reason: "No Class 6 book list was found on the school website, so we're using the official NCERT books.", searched: url.toString() };
    return { found: true, url: url.toString(), books: data.books };
  } catch (e) {
    return { found: false, reason: `Couldn't read the school website (${(e as Error).message}). Using NCERT books.`, searched: url.toString() };
  }
}
