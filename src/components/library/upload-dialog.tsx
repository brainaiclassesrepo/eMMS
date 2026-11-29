"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { CLASS_ID } from "@/lib/config";

type ChapterLite = { id: string; book_id: string; subject_id: string | null; number: number; title: string };

export function UploadDialog({ open, onClose, chapters }: { open: boolean; onClose: () => void; chapters: ChapterLite[] }) {
  const { subjects, profile } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [kind, setKind] = useState("reference");
  const [chapterId, setChapterId] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) return toast("Please upload a PDF under 50 MB.", "error");
    setBusy(true);
    const supabase = createClient();
    try {
      setStage("Saving…");
      const { data: book, error } = await supabase.from("books").insert({
        class_id: CLASS_ID, subject_id: subjectId || null, title: title || file.name.replace(/\.pdf$/i, ""), source_type: "uploaded",
        kind, status: "pending", chapter_count: 1, linked_chapter_id: chapterId || null, created_by: profile.id,
      }).select("id").single();
      if (error) throw error;
      const path = `uploads/${book.id}.pdf`;
      setStage("Uploading…");
      const up = await supabase.storage.from("books").upload(path, file, { contentType: "application/pdf" });
      if (up.error) throw up.error;
      await supabase.from("books").update({ storage_path: path }).eq("id", book.id);
      await supabase.from("chapters").insert({ book_id: book.id, subject_id: subjectId || null, number: 1, title: title || file.name.replace(/\.pdf$/i, ""), storage_path: path });
      setStage("Reading the PDF (OCR if scanned)…");
      const r = await fetch("/api/kb/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bookId: book.id }) });
      const j = await r.json();
      if (!r.ok || j.status === "error") throw new Error(j.error ?? j.status_detail ?? "Processing failed");
      toast("Uploaded and indexed");
      onClose();
      setFile(null);
      setTitle("");
      router.refresh();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
      setStage("");
    }
  }

  const subjectChapters = chapters.filter((c) => c.subject_id === subjectId);
  return (
    <Dialog open={open} onClose={onClose} title="Upload a PDF">
      <form onSubmit={submit} className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-bg-soft p-6 text-center hover:border-primary">
          <FileUp className="h-8 w-8 text-primary" />
          <span className="font-semibold">{file ? file.name : "Choose a PDF"}</span>
          <span className="text-xs text-muted">Reference books, notes, sample papers. Scanned PDFs are read with OCR.</span>
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
        </label>
        <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Maths sample paper 2025" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject"><Select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(""); }}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Type"><Select value={kind} onChange={(e) => setKind(e.target.value)}><option value="reference">Reference book</option><option value="textbook">Textbook</option><option value="notes">Notes</option><option value="sample_paper">Sample paper</option><option value="other">Other</option></Select></Field>
        </div>
        <Field label="Chapter (optional)" hint="Tagging a chapter lets generators use this file together with that chapter.">
          <Select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
            <option value="">— Not linked to a chapter —</option>
            {subjectChapters.map((c) => <option key={c.id} value={c.id}>Ch {c.number}. {c.title}</option>)}
          </Select>
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={busy} disabled={!file}>{busy ? stage : "Upload and index"}</Button>
      </form>
    </Dialog>
  );
}
