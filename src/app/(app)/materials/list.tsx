"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ClipboardList, Copy, FolderOpen, GraduationCap, NotebookPen, Presentation, Search, Sparkles, LifeBuoy } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { subjectStyle } from "@/lib/subjects";
import { cn, formatDate } from "@/lib/utils";
import { duplicateMaterial } from "./actions";

type M = { id: string; type: string; title: string; subject_id: string | null; chapter_ids: string[]; created_by: string | null; created_at: string; updated_at: string; version: number; language: string };
const ICON: Record<string, typeof ClipboardList> = { worksheet: ClipboardList, remedial: LifeBuoy, exam: GraduationCap, cheat_sheet: NotebookPen, explainer: Presentation };
const LABEL: Record<string, string> = { worksheet: "Worksheet", remedial: "Remedial", exam: "Exam", cheat_sheet: "Cheat sheet", explainer: "Explainer" };

export function MaterialsList({ materials, teachers, chapters }: { materials: M[]; teachers: { id: string; full_name: string | null; email: string }[]; chapters: { id: string; number: number; title: string; subject_id: string | null }[] }) {
  const { subjects, profile } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [teacher, setTeacher] = useState("");
  const [since, setSince] = useState("");

  const list = useMemo(() => materials.filter((m) =>
    (!q || m.title.toLowerCase().includes(q.toLowerCase())) && (!type || m.type === type) && (!subject || m.subject_id === subject) &&
    (!chapter || m.chapter_ids.includes(chapter)) && (!teacher || m.created_by === teacher) && (!since || m.created_at >= since)), [materials, q, type, subject, chapter, teacher, since]);

  if (!materials.length) {
    return <EmptyState icon={<FolderOpen className="h-9 w-9" />} title="Nothing here yet" hint="Do this first: make a worksheet or cheat sheet from a chapter. Everything you create is saved here." action={<Link href="/create"><Button size="lg"><Sparkles className="h-5 w-5" />Create something</Button></Link>} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2"><Search className="absolute left-3 top-3 h-5 w-5 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="pl-10" aria-label="Search" /></div>
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type"><option value="">All types</option>{Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }} aria-label="Subject"><option value="">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label="Chapter"><option value="">All chapters</option>{chapters.filter((c) => !subject || c.subject_id === subject).sort((a, b) => a.number - b.number).map((c) => <option key={c.id} value={c.id}>Ch {c.number} {c.title}</option>)}</Select>
        <Select value={teacher} onChange={(e) => setTeacher(e.target.value)} aria-label="Teacher"><option value="">Everyone</option><option value={profile.id}>Me</option>{teachers.filter((t) => t.id !== profile.id).map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select>
      </div>
      <div className="flex items-center gap-2 text-sm"><span className="text-muted">Since</span><Input type="date" value={since} onChange={(e) => setSince(e.target.value)} className="h-9 w-44" aria-label="Created since" /><span className="ml-auto text-muted">{list.length} item(s)</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((m, i) => {
          const s = subjects.find((x) => x.id === m.subject_id);
          const st = subjectStyle(s?.color);
          const Icon = ICON[m.type] ?? ClipboardList;
          const who = teachers.find((t) => t.id === m.created_by);
          const chs = chapters.filter((c) => m.chapter_ids.includes(c.id)).map((c) => `Ch ${c.number}`).join(", ");
          return (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }} className="group relative">
              <Link href={`/materials/${m.id}`} className="flex h-full gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
                <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", st.soft, st.text)}><Icon className="h-6 w-6" /></div>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 font-bold leading-tight">{m.title}</div>
                  <div className="mt-1 text-xs text-muted">{LABEL[m.type]} · {s?.name ?? "—"}{chs ? ` · ${chs}` : ""}</div>
                  <div className="text-xs text-muted">{who?.full_name ?? who?.email ?? "—"} · {formatDate(m.updated_at)} · v{m.version}</div>
                </div>
              </Link>
              <button className="absolute right-2 top-2 rounded-lg bg-card p-1.5 opacity-0 shadow transition-opacity group-hover:opacity-100 focus:opacity-100" aria-label="Duplicate" disabled={pending}
                onClick={() => start(async () => { const r = await duplicateMaterial(m.id); if (r.ok && r.data) router.push(`/materials/${r.data.id}`); })}><Copy className="h-4 w-4" /></button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
