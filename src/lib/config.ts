// Single-school, single-class build. Change these IDs (and seed.sql) to add more classes later.
export const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "00000000-0000-4000-8000-000000000001";
export const CLASS_ID = process.env.NEXT_PUBLIC_CLASS_ID ?? "00000000-0000-4000-8000-000000000006";
export const CLASS_GRADE = 6;
export const APP_NAME = "EMMS";
export const APP_FULL_NAME = "E Manav Mangal School";

/** Tried in order: when one is busy (503) or retired (404), the next is used. GEMINI_MODEL (comma list) overrides. */
export const GEMINI_MODELS = (process.env.GEMINI_MODEL ?? "gemini-3.8-flash,gemini-3.5-flash,gemini-flash-latest").split(",").map((s) => s.trim()).filter(Boolean);
export const GEMINI_MODEL = GEMINI_MODELS[0];
export const GEMINI_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL ?? "gemini-embedding-001";
export const EMBED_DIMS = 768;

// Server-side fetcher allow-list (CLAUDE.md §2.2).
export const FETCH_ALLOWED_HOSTS = [
  "ncert.nic.in",
  "www.ncert.nic.in",
  "diksha.gov.in",
  "cbseacademic.nic.in",
  ...(process.env.SCHOOL_SITE_HOST ? [process.env.SCHOOL_SITE_HOST] : []),
];

/** Public address of the app: NEXT_PUBLIC_SITE_URL, else Vercel's production domain, else localhost. Server-side only. */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
