"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronRight, ExternalLink, Pencil, RotateCw, Trash2, Loader2 } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { subjectStyle } from "@/lib/subjects";
import { cn, formatDate } from "@/lib/utils";
import { updateChapter, deleteBook } from "../actions";
import type { Book } from "@/lib/types";

type Ch = { id: string; number: number; title: string; page_start: number | null; page_end: number | null; page_count: number | null; status: string; status_detail: string | null; source_url: string | null; file_hash: string | null };

export function BookDetail({ book, chapters }: { book: Book; chapters: Ch[] }) {
  const { subjects } = useApp();
  const subject = subjects.find((s) => s.id === book.subject_id);
  const st = subjectStyle(subject?.color);
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", page_start: "", page_end: "" });
  const [pending, start] = useTransition();
  const [retrying, setRetrying] = useState<string | null>(null);

  function save(id: string) {
    start(async () => {
      const r = await updateChapter(id, { title: draft.title, page_start: draft.page_start ? +draft.page_start : null, page_end: draft.page_end ? +draft.page_end : null });
      if (!r.ok) return toast(r.error, "error");
      setEditing(null);
      router.refresh();
    });
  }
  async function retry(id: string) {
    setRetrying(id);
    const r = await fetch(`/api/kb/chapter/${id}`, { method: "POST" });
    setRetrying(null);
    const j = await r.json();
    if (!r.ok) toast(j.error, "error");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <Link href="/library" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />Library</Link>
      <Card>
        <CardBody className="flex flex-wrap gap-5 pt-5">
          {book.cover_url && <img src={book.cover_url} alt="" className="h-44 w-32 rounded-xl border border-border object-cover" />}
          <div className="min-w-0 flex-1 space-y-2">
            <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", st.soft, st.text)}>{subject?.name ?? "Other"}</span>
            <h1 className="text-2xl font-extrabold">{book.title}</h1>
            <div className="flex flex-wrap gap-2 text-sm text-muted">
              <Badge>{book.source_type === "fetched" ? "NCERT (official)" : "Uploaded"}</Badge>
              {book.status === "ready" ? <Badge tone="success">Ready</Badge> : <Badge tone="warning">{book.status}</Badge>}
              {book.update_available && <Badge tone="warning">Newer edition on NCERT</Badge>}
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {book.source_url && <div><dt className="inline text-muted">Source: </dt><dd className="inline"><a className="font-semibold text-primary underline" href={book.source_url} target="_blank" rel="noreferrer">{new URL(book.source_url).hostname}<ExternalLink className="ml-1 inline h-3 w-3" /></a></dd></div>}
              {book.downloaded_at && <div><dt className="inline text-muted">Downloaded: </dt><dd className="inline">{formatDate(book.downloaded_at, { day: "numeric", month: "short", year: "numeric" })}</dd></div>}
              {book.edition && <div><dt className="inline text-muted">Edition: </dt><dd className="inline">{book.edition}</dd></div>}
              {book.status_detail && <div className="sm:col-span-2 text-warning">{book.status_detail}</div>}
            </dl>
          </div>
          <Button variant="ghost" className="self-start text-danger" onClick={() => confirm(`Remove "${book.title}" and all its chapters from the library?`) && start(async () => { const r = await deleteBook(book.id); if (!r.ok) toast(r.error, "error"); else router.push("/library"); })}>
            <Trash2 className="h-4 w-4" />Remove
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="divide-y divide-border pt-2">
          {chapters.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-extrabold", st.soft, st.text)}>{c.number}</div>
              {editing === c.id ? (
                <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(c.id); }}>
                  <Input className="min-w-48 flex-1" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Chapter name" autoFocus />
                  <Input className="w-20" type="number" min={1} placeholder="From" value={draft.page_start} onChange={(e) => setDraft({ ...draft, page_start: e.target.value })} aria-label="First page" />
                  <Input className="w-20" type="number" min={1} placeholder="To" value={draft.page_end} onChange={(e) => setDraft({ ...draft, page_end: e.target.value })} aria-label="Last page" />
                  <Button size="sm" loading={pending}>Save</Button>
                  <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(null)}>Cancel</Button>
                </form>
              ) : (
                <>
                  <Link href={`/library/chapter/${c.id}`} className="min-w-0 flex-1">
                    <div className="truncate font-bold">{c.title}</div>
                    <div className="text-xs text-muted">{c.page_count ? `${c.page_count} pages` : ""}{c.page_start ? ` · p. ${c.page_start}–${c.page_end}` : ""}{c.status_detail ? ` · ${c.status_detail}` : ""}</div>
                  </Link>
                  {c.status === "ready" ? <CheckCircle2 className="h-5 w-5 text-success" aria-label="Ready" /> : c.status === "error" ? <AlertTriangle className="h-5 w-5 text-danger" aria-label="Failed" /> : c.status !== "pending" ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <Badge>Waiting</Badge>}
                  {book.source_type === "fetched" && c.status !== "ready" && <Button size="sm" variant="outline" loading={retrying === c.id} onClick={() => retry(c.id)}><RotateCw className="h-4 w-4" />{c.status === "pending" ? "Process" : "Retry"}</Button>}
                  <Button size="icon" variant="ghost" aria-label="Edit chapter name and pages" onClick={() => { setEditing(c.id); setDraft({ title: c.title, page_start: String(c.page_start ?? ""), page_end: String(c.page_end ?? "") }); }}><Pencil className="h-4 w-4" /></Button>
                  <Link href={`/library/chapter/${c.id}`} aria-label="Open chapter"><ChevronRight className="h-5 w-5 text-muted" /></Link>
                </>
              )}
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
