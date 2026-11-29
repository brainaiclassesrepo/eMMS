import "server-only";
import { secureFetch } from "./secure-fetch";

export const NCERT_BASE = "https://ncert.nic.in";

export type NcertBook = {
  ncertSubject: string;
  subjectCode: string | null; // our subjects.code, when it maps
  title: string;
  code: string; // e.g. fegp1
  chapters: number;
  medium: string; // English, Hindi, Urdu...
  coverUrl: string;
  pageUrl: string;
  recommended: boolean;
};

const SUBJECT_MAP: Record<string, string> = {
  Mathematics: "maths",
  Science: "science",
  English: "english",
  Hindi: "hindi",
  "Social Science": "social_science",
  Sanskrit: "sanskrit",
};
// English-medium titles we pre-tick (Hindi/Sanskrit books are the language books themselves).
const HINDI_MEDIUM_TWINS = /^(Jigyasa|Samaj Ka|Tajassus)/i;

/** Reads NCERT's live textbook catalogue (textbook.php) and returns the books listed for a grade. */
export async function discoverNcertBooks(grade: number): Promise<NcertBook[]> {
  const res = await fetchWithRetry(`${NCERT_BASE}/textbook.php`);
  if (!res.ok) throw new Error(`NCERT site returned ${res.status}`);
  const html = await res.text();
  return parseCatalogue(html, grade);
}

export function parseCatalogue(html: string, grade: number): NcertBook[] {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
  const blockRe = new RegExp(
    String.raw`tclass\.value==${grade}\)\s*&&\s*\(document\.test\.tsubject\.options\[sind\]\.text=="([^"]+)"\)\)([\s\S]*?)(?=else\s+if|$)`,
    "g"
  );
  const bookRe = /options\[(\d+)\]\.text="([^"]+)";?\s*document\.test\.tbook\.options\[\1\]\.value="textbook\.php\?(\w+)=(\d+)-(\d+)"/g;
  const out: NcertBook[] = [];
  const seen = new Set<string>();
  for (const m of clean.matchAll(blockRe)) {
    const ncertSubject = m[1].trim();
    for (const b of m[2].slice(0, 6000).matchAll(bookRe)) {
      const [, , rawTitle, code, , last] = b;
      if (seen.has(code)) continue;
      seen.add(code);
      const subjectCode = SUBJECT_MAP[ncertSubject] ?? null;
      const medium = /\(([^)]+)\)\s*$/.exec(rawTitle)?.[1] ?? (HINDI_MEDIUM_TWINS.test(rawTitle) || subjectCode === "hindi" ? "Hindi" : subjectCode === "sanskrit" ? "Sanskrit" : "English");
      const isTranslation = /\([^)]+\)\s*$/.test(rawTitle) || HINDI_MEDIUM_TWINS.test(rawTitle) || /^(Tajassus|Jismani)/i.test(rawTitle);
      out.push({
        ncertSubject,
        subjectCode,
        title: rawTitle.trim(),
        code,
        chapters: Number(last),
        medium,
        coverUrl: `/api/kb/cover?code=${code}`,
        pageUrl: `${NCERT_BASE}/textbook.php?${code}=0-${last}`,
        recommended: !!subjectCode && !isTranslation,
      });
    }
  }
  return out;
}

export function chapterPdfUrl(code: string, n: number) {
  return `${NCERT_BASE}/textbook/pdf/${code}${String(n).padStart(2, "0")}.pdf`;
}

export async function fetchWithRetry(url: string, tries = 4, timeoutMs = 90_000): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await secureFetch(url, { timeoutMs });
      if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
      return r as unknown as Response;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw new Error(`Couldn't reach ${new URL(url).hostname}: ${(last as Error)?.message ?? last}`);
}

/** Downloads a full body with retries (NCERT sometimes drops long downloads). */
export async function downloadBytes(url: string, tries = 4, timeoutMs = 90_000): Promise<Uint8Array> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetchWithRetry(url, 2, timeoutMs);
      if (r.status === 404) throw Object.assign(new Error("Not found on NCERT"), { notFound: true });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      if ((e as { notFound?: boolean }).notFound) throw e;
      last = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw new Error(`Download failed: ${(last as Error)?.message ?? last}`);
}
