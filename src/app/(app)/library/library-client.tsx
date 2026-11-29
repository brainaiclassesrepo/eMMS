"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, FileUp, Loader2, Plus, RefreshCw, Play, Library } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressRing } from "@/components/ui/progress-ring";
import { useToast } from "@/components/ui/toast";
import { BuildProgress } from "@/components/library/build-progress";
import { UploadDialog } from "@/components/library/upload-dialog";
import { subjectStyle } from "@/lib/subjects";
import { cn, formatDate } from "@/lib/utils";
import type { Book } from "@/lib/types";

type ChapterLite = { id: string; book_id: string; subject_id: string | null; number: number; title: string; status: string };

export function LibraryClient({ books, chapters, openUpload }: { books: Book[]; chapters: ChapterLite[]; openUpload: boolean }) {
  const { subjects, profile } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [subject, setSubject] = useState<string>("all");
  const [resume, setResume] = useState<string[] | null>(null);
  const [upload, setUpload] = useState(openUpload);
  const [checking, setChecking] = useState(false);

  const filtered = useMemo(() => books.filter((b) => subject === "all" || b.subject_id === subject), [books, subject]);
  const groups = useMemo(() => {
    const ids = [...new Set(filtered.map((b) => b.subject_id ?? "none"))];
    return ids
      .map((id) => ({ subject: subjects.find((s) => s.id === id), books: filtered.filter((b) => (b.subject_id ?? "none") === id) }))
      .sort((a, b) => (a.subject?.sort_order ?? 99) - (b.subject?.sort_order ?? 99));
  }, [filtered, subjects]);
  const unfinished = books.filter((b) => b.source_type === "fetched" && b.status !== "ready");

  async function checkUpdates() {
    setChecking(true);
    const r = await fetch("/api/kb/check-updates", { method: "POST" });
    const j = await r.json();
    setChecking(false);
    if (!r.ok) return toast(j.error, "error");
    const n = j.results.filter((x: { update: boolean }) => x.update).length;
    toast(n ? `${n} book(s) have a newer NCERT edition` : "All books are up to date", n ? "info" : "success");
    router.refresh();
  }

  if (!books.length) {
    return (
      <>
        <EmptyState icon={<Library className="h-9 w-9" />} title="Your library is empty"
          hint={profile.role === "admin" ? "Do this first: fetch the official NCERT Class 6 books. It takes a few minutes and everything else in EMMS uses them." : "Ask your class coordinator to fetch the Class 6 books, or upload a PDF yourself."}
          action={<div className="flex flex-wrap justify-center gap-2">
            {profile.role === "admin" && <Link href="/setup"><Button size="lg"><Plus className="h-5 w-5" />Fetch NCERT books</Button></Link>}
            <Button size="lg" variant="outline" onClick={() => setUpload(true)}><FileUp className="h-5 w-5" />Upload a PDF</Button>
          </div>} />
        <UploadDialog open={upload} onClose={() => setUpload(false)} chapters={chapters} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Chip selected={subject === "all"} onClick={() => setSubject("all")}>All subjects</Chip>
        {subjects.filter((s) => books.some((b) => b.subject_id === s.id)).map((s) => (
          <Chip key={s.id} selected={subject === s.id} onClick={() => setSubject(s.id)} color={subjectStyle(s.color).hex}>{s.name}</Chip>
        ))}
        <div className="flex-1" />
        {profile.role === "admin" && <Link href="/setup"><Button variant="outline" size="sm"><Plus className="h-4 w-4" />Add NCERT books</Button></Link>}
        <Button variant="outline" size="sm" onClick={() => setUpload(true)}><FileUp className="h-4 w-4" />Upload PDF</Button>
        <Button variant="outline" size="sm" onClick={checkUpdates} loading={checking}><RefreshCw className="h-4 w-4" />Check for updates</Button>
      </div>

      {unfinished.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
          <Loader2 className="h-5 w-5 text-warning" />
          <div className="flex-1 text-sm"><b>{unfinished.length} book(s) not fully processed.</b> Continue where it stopped.</div>
          <Button size="sm" onClick={() => setResume(unfinished.map((b) => b.id))}><Play className="h-4 w-4" />Continue processing</Button>
        </div>
      )}

      {groups.map((g) => {
        const st = subjectStyle(g.subject?.color);
        return (
          <section key={g.subject?.id ?? "none"}>
            <h2 className={cn("mb-3 flex items-center gap-2 text-lg font-extrabold", st.text)}><st.icon className="h-5 w-5" />{g.subject?.name ?? "Other"}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.books.map((b, i) => {
                const chs = chapters.filter((c) => c.book_id === b.id);
                const ready = chs.filter((c) => c.status === "ready").length;
                return (
                  <motion.div key={b.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ y: -3 }}>
                    <Link href={`/library/${b.id}`} className="flex gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-lg">
                      {b.cover_url ? <img src={b.cover_url} alt="" className="h-32 w-24 shrink-0 rounded-xl border border-border bg-bg-soft object-cover" loading="lazy" />
                        : <div className={cn("flex h-32 w-24 shrink-0 items-center justify-center rounded-xl", st.soft)}><BookOpen className={cn("h-8 w-8", st.text)} /></div>}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="font-extrabold leading-tight">{b.title}</div>
                        <div className="mt-1 text-xs text-muted">{b.source_type === "fetched" ? "NCERT" : "Uploaded"} · {chs.length} chapter{chs.length === 1 ? "" : "s"}</div>
                        <div className="mt-auto flex items-center gap-2 pt-2">
                          {b.status === "ready" ? <Badge tone="success"><CheckCircle2 className="h-3.5 w-3.5" />Ready</Badge>
                            : b.status === "error" ? <Badge tone="danger"><AlertTriangle className="h-3.5 w-3.5" />Needs retry</Badge>
                            : <span className="flex items-center gap-2"><ProgressRing value={chs.length ? (ready / chs.length) * 100 : b.progress} size={32} stroke={4} label="" /><span className="text-xs font-semibold text-muted">{ready}/{chs.length}</span></span>}
                          {b.update_available && <Badge tone="warning">Update available</Badge>}
                        </div>
                        {b.downloaded_at && <div className="mt-1 text-[11px] text-muted">Fetched {formatDate(b.downloaded_at, { day: "numeric", month: "short", year: "numeric" })}</div>}
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </section>
        );
      })}

      <Dialog open={!!resume} onClose={() => { setResume(null); router.refresh(); }} title="Processing books" wide>
        {resume && <BuildProgress bookIds={resume} onDone={() => router.refresh()} />}
      </Dialog>
      <UploadDialog open={upload} onClose={() => setUpload(false)} chapters={chapters} />
      <p className="flex items-center gap-1 text-xs text-muted"><ExternalLink className="h-3.5 w-3.5" />Books are fetched only from official sources (ncert.nic.in). Uploaded books stay private to the school.</p>
    </div>
  );
}
