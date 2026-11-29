// Single-school, single-class build. Change these IDs (and seed.sql) to add more classes later.
export const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "00000000-0000-4000-8000-000000000001";
export const CLASS_ID = process.env.NEXT_PUBLIC_CLASS_ID ?? "00000000-0000-4000-8000-000000000006";
export const CLASS_GRADE = 6;
export const APP_NAME = "EMMS";
export const APP_FULL_NAME = "E Manav Mangal School";

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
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
