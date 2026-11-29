import { parseCatalogue } from "@/lib/kb/ncert";
import { guessChapterTitle } from "@/lib/kb/extract";
const html = require("fs").readFileSync("/tmp/probe-https_ncert_nic_in_textbook_php", "utf8");
const books = parseCatalogue(html, 6);
console.log(books.length, books.filter((b) => b.recommended).map((b) => `${b.subjectCode}:${b.title}:${b.code}:${b.chapters}`));
console.log(guessChapterTitle("PATTERNS IN\nMATHEMATICS\n1\n1.1 What is Mathematics?\nMathematics is", "Chapter 1"));
