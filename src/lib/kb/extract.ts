import "server-only";
import { createHash } from "node:crypto";
import { extractText, getDocumentProxy } from "unpdf";

export function sha256(buf: Uint8Array) {
  return createHash("sha256").update(buf).digest("hex");
}

export async function pdfPages(buf: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(buf)); // copy: pdf.js detaches the buffer
  const { text } = await extractText(pdf, { mergePages: false });
  return (text as string[]).map((t) => t.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n"));
}

/** True when the PDF has little real text (probably scanned) and needs OCR. */
export function looksScanned(pages: string[]) {
  const chars = pages.join("").replace(/\s/g, "").length;
  return chars < 200 * Math.max(1, pages.length) * 0.25;
}

const smallWords = new Set(["and", "of", "the", "in", "on", "a", "an", "to", "for", "with", "at", "by", "or"]);
function titleCase(s: string) {
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) => (i > 0 && smallWords.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/** Guesses a chapter title from the first page of an NCERT chapter PDF. Teachers can edit it later. */
export function guessChapterTitle(firstPage: string, fallback: string) {
  const lines = firstPage.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12);
  const picked: string[] = [];
  for (const l of lines) {
    if (/^\d{1,2}$/.test(l) || /^chapter\s*\d+$/i.test(l) || /^(unit|पाठ|अध्याय)\s*\d*$/i.test(l)) {
      if (picked.length) break;
      continue;
    }
    if (/^\d+\.\d+/.test(l) || l.length > 70 || /[.!?]$/.test(l)) break;
    picked.push(l);
    if (picked.join(" ").length > 50) break;
  }
  const t = picked.join(" ").replace(/\s+/g, " ").trim();
  if (!t || t.length < 3) return fallback;
  return /^[^a-z]*$/.test(t) && /[A-Z]/.test(t) ? titleCase(t) : t;
}

/** Topic headings like "1.1 What is Mathematics?" or "2.3 Making Boundaries". */
export function findTopics(pages: string[]) {
  const seen = new Set<string>();
  const topics: { title: string; page: number }[] = [];
  pages.forEach((p, i) => {
    for (const line of p.split("\n")) {
      // NCERT pages carry a "Reprint 2026-27" footer that pdf text extraction can glue onto a heading.
      const m = /^\s*(\d{1,2}\.\d{1,2})\s+([A-Zऀ-ॿ][^\n]{2,70})$/.exec(line.trim().replace(/\s*Reprint\s*\d{4}\s*[-–]\s*\d{2,4}\s*$/i, ""));
      if (m && !/[,;]$/.test(m[2]) && !seen.has(m[1])) {
        seen.add(m[1]);
        topics.push({ title: `${m[1]} ${m[2].trim().replace(/[?.:]$/, (x) => (x === "?" ? "?" : ""))}`, page: i + 1 });
      }
    }
  });
  return topics.slice(0, 40);
}

/** Splits page texts into ~1,200-character chunks on paragraph boundaries, keeping page numbers. */
export function chunkPages(pages: string[], target = 1200) {
  const chunks: { content: string; page: number }[] = [];
  pages.forEach((p, i) => {
    const paras = p.split(/\n{2,}|(?<=[.?!])\n/).map((x) => x.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
    let cur = "";
    for (const para of paras) {
      if ((cur + " " + para).length > target && cur.length > 200) {
        chunks.push({ content: cur.trim(), page: i + 1 });
        cur = "";
      }
      cur += (cur ? "\n" : "") + para;
    }
    if (cur.trim().length > 40) chunks.push({ content: cur.trim(), page: i + 1 });
  });
  return chunks;
}

/** Reads chapter titles from an NCERT prelims "Contents" page. Returns a map number → title. */
export function parseContents(pages: string[]): Map<number, string> {
  const out = new Map<number, string>();
  const idx = pages.findIndex((p) => /^\s*(contents|विषय-?\s*क्रम|विषयसूची|अनुक्रम(णिका)?)\s*$/im.test(p));
  const text = (idx >= 0 ? pages.slice(idx, idx + 3) : pages).join("\n").replace(/Reprint \d{4}-\d{2}/g, "\n");
  for (const m of text.matchAll(/(?:Chapter|Unit)\s+(\d{1,2})\s*\n\s*([^\n]+?)\s+\d{1,3}\s*$/gim)) {
    if (!out.has(+m[1])) out.set(+m[1], m[2].trim());
  }
  if (out.size === 0) {
    for (const m of text.matchAll(/^\s*(\d{1,2})\.\s+(.+?)\s+\d{1,3}\s*$/gm)) {
      if (!out.has(+m[1])) out.set(+m[1], m[2].replace(/\s*\([^)]*\)\s*$/, "").trim());
    }
  }
  return out;
}
