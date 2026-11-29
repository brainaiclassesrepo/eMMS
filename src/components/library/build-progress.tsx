"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, Download, FileText, Scissors, Database, AlertTriangle, RotateCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Ch = { id: string; book_id: string; number: number; title: string; status: string; status_detail: string | null };
type Bk = { id: string; title: string; cover_url: string | null; subject_id: string | null };

const STAGES = [
  { key: "downloading", label: "Download", icon: Download },
  { key: "extracting", label: "Read text", icon: FileText },
  { key: "splitting", label: "Split chapters", icon: Scissors },
  { key: "indexing", label: "Index", icon: Database },
];
const stageIndex = (s: string) => (s === "ready" ? 4 : s === "indexing" ? 3 : s === "extracting" ? 1 : s === "downloading" ? 0 : -1);

/**
 * Processes every not-yet-ready chapter of the given books, two at a time, calling the server once per chapter
 * (each call fits in a free-tier serverless function). Shows live, animated progress.
 */
export function BuildProgress({ bookIds, onDone, autoStart = true }: { bookIds: string[]; onDone?: () => void; autoStart?: boolean }) {
  const supabase = createClient();
  const [books, setBooks] = useState<Bk[]>([]);
  const [chapters, setChapters] = useState<Ch[]>([]);
  const [running, setRunning] = useState(false);
  const started = useRef(false);

  const load = useCallback(async () => {
    const [{ data: b }, { data: c }] = await Promise.all([
      supabase.from("books").select("id, title, cover_url, subject_id").in("id", bookIds),
      supabase.from("chapters").select("id, book_id, number, title, status, status_detail").in("book_id", bookIds).order("number"),
    ]);
    setBooks((b ?? []) as Bk[]);
    setChapters((c ?? []) as Ch[]);
    return (c ?? []) as Ch[];
  }, [bookIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAll = useCallback(async (retryErrors = false) => {
    setRunning(true);
    const list = await load();
    const queue = list.filter((c) => c.status !== "ready" && (retryErrors || c.status !== "error"));
    const worker = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const id = c.id;
        setChapters((all) => all.map((x) => (x.id === id ? { ...x, status: "downloading" } : x)));
        const tick = setInterval(async () => {
          const { data } = await supabase.from("chapters").select("status, title").eq("id", id).single();
          if (data) setChapters((all) => all.map((x) => (x.id === id ? { ...x, ...data } : x)));
        }, 1500);
        try {
          const r = await fetch(`/api/kb/chapter/${id}`, { method: "POST" });
          const j = await r.json();
          if (j.chapter) setChapters((all) => all.map((x) => (x.id === id ? { ...x, ...j.chapter } : x)));
          else setChapters((all) => all.map((x) => (x.id === id ? { ...x, status: "error", status_detail: j.error ?? "Failed" } : x)));
        } catch (e) {
          setChapters((all) => all.map((x) => (x.id === id ? { ...x, status: "error", status_detail: String(e) } : x)));
        } finally {
          clearInterval(tick);
        }
      }
    };
    await Promise.all([worker(), worker()]);
    await load();
    setRunning(false);
    onDone?.();
  }, [load, onDone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (autoStart) runAll(); else load();
  }, [autoStart, runAll, load]);

  const total = chapters.length || 1;
  const ready = chapters.filter((c) => c.status === "ready").length;
  const failed = chapters.filter((c) => c.status === "error").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-primary-soft/60 p-4">
        <ProgressRing value={(ready / total) * 100} size={72} stroke={8} />
        <div className="flex-1">
          <div className="text-lg font-extrabold">{running ? "Building your knowledge base…" : failed ? "Almost done" : "Knowledge base ready"}</div>
          <div className="text-sm text-muted">{ready} of {chapters.length} chapters ready{failed ? ` · ${failed} need a retry` : ""}</div>
        </div>
        {!running && failed > 0 && <Button variant="outline" onClick={() => runAll(true)}><RotateCw className="h-4 w-4" />Retry failed</Button>}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {books.map((b) => {
          const chs = chapters.filter((c) => c.book_id === b.id);
          const done = chs.filter((c) => c.status === "ready").length;
          const active = chs.find((c) => ["downloading", "extracting", "indexing"].includes(c.status));
          const st = active ? stageIndex(active.status) : done === chs.length ? 4 : -1;
          return (
            <motion.div layout key={b.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex gap-3">
                {b.cover_url ? <img src={b.cover_url} alt="" className="h-20 w-15 rounded-lg border border-border object-cover" /> : <div className="h-20 w-15 rounded-lg bg-bg-soft" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{b.title}</div>
                  <div className="text-xs text-muted">{done}/{chs.length} chapters{active ? ` · Ch ${active.number}: ${STAGES[Math.max(0, stageIndex(active.status))]?.label}` : ""}</div>
                  <div className="mt-2 flex gap-1.5">
                    {STAGES.map((s, i) => (
                      <div key={s.key} className={cn("flex h-7 flex-1 items-center justify-center rounded-lg text-[10px] font-bold transition-colors", i < st || st === 4 ? "bg-success/15 text-success" : i === st ? "bg-primary text-primary-fg" : "bg-bg-soft text-muted")} title={s.label}>
                        <s.icon className={cn("h-3.5 w-3.5", i === st && st !== 4 && "animate-pulse")} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {chs.map((c) => (
                  <span key={c.id} title={`${c.number}. ${c.title}${c.status_detail ? " – " + c.status_detail : ""}`}
                    className={cn("flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold",
                      c.status === "ready" ? "bg-success text-white" : c.status === "error" ? "bg-danger text-white" : c.status === "pending" ? "bg-bg-soft text-muted" : "animate-pulse bg-primary text-primary-fg")}>
                    {c.status === "ready" ? <CheckCircle2 className="h-3.5 w-3.5" /> : c.status === "error" ? <AlertTriangle className="h-3.5 w-3.5" /> : c.status === "pending" ? c.number : <CircleDashed className="h-3.5 w-3.5 animate-spin" />}
                  </span>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
