"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Copy, ClipboardList, FileText, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Input, Textarea } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn, todayISO } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import type { PickerChapter } from "@/lib/data/chapters";
import { savePlan, setPlanDone, deletePlan, copyWeek } from "./actions";

export type Plan = { id: string; date: string; section_id: string | null; subject_id: string | null; chapter_id: string | null; topic: string | null; notes: string | null; material_ids: string[]; done: boolean };
type Mat = { id: string; title: string; type: string; chapter_ids: string[]; subject_id: string | null };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const add = (d: string, n: number) => new Date(new Date(d + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
const TYPE_LABEL: Record<string, string> = { worksheet: "Worksheet", remedial: "Remedial", exam: "Exam", cheat_sheet: "Cheat sheet", explainer: "Explainer" };

export function PlannerClient({ weekStart, plans, tests, materials, chapters }: { weekStart: string; plans: Plan[]; tests: { id: string; name: string; date: string; subject_id: string | null }[]; materials: Mat[]; chapters: PickerChapter[] }) {
  const { subjects, sections } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [edit, setEdit] = useState<Partial<Plan> | null>(null);
  const [, start] = useTransition();
  const today = todayISO();
  const days = DAYS.map((label, i) => ({ label, date: add(weekStart, i) }));
  const range = `${new Date(weekStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${new Date(add(weekStart, 5)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => router.push(`/planner?week=${add(weekStart, -7)}`)}><ChevronLeft className="h-5 w-5" /></Button>
        <span className="min-w-48 text-center font-bold">{range}</span>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => router.push(`/planner?week=${add(weekStart, 7)}`)}><ChevronRight className="h-5 w-5" /></Button>
        <Button variant="ghost" onClick={() => router.push("/planner")}>This week</Button>
        <div className="flex-1" />
        <Button variant="outline" onClick={() => start(async () => { const r = await copyWeek(weekStart); if (!r.ok) toast(r.error, "error"); else { toast(`Copied ${r.data?.count} plans to next week`); router.push(`/planner?week=${add(weekStart, 7)}`); } })}><Copy className="h-4 w-4" />Copy to next week</Button>
        <Button onClick={() => setEdit({ date: days.find((d) => d.date >= today)?.date ?? weekStart })}><Plus className="h-4 w-4" />Add plan</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {days.map((d) => {
          const dayPlans = plans.filter((p) => p.date === d.date);
          const dayTests = tests.filter((t) => t.date === d.date);
          return (
            <div key={d.date} className={cn("flex min-h-48 flex-col rounded-2xl border bg-card p-3", d.date === today ? "border-primary shadow-md" : "border-border")}>
              <div className="mb-2 flex items-baseline justify-between">
                <span className={cn("font-extrabold", d.date === today && "text-primary")}>{d.label} <span className="font-semibold text-muted">{new Date(d.date).getUTCDate()}</span></span>
                {d.date === today && <span className="text-xs font-bold uppercase text-primary">Today</span>}
              </div>
              <div className="flex-1 space-y-2">
                {dayTests.map((t) => (
                  <Link key={t.id} href={`/marks?test=${t.id}`} className="flex items-center gap-1.5 rounded-xl bg-danger/10 px-2 py-1.5 text-xs font-bold text-danger"><ClipboardList className="h-3.5 w-3.5" />{t.name}</Link>
                ))}
                {dayPlans.map((p) => {
                  const sub = subjects.find((s) => s.id === p.subject_id);
                  const st = subjectStyle(sub?.color);
                  const ch = chapters.find((c) => c.id === p.chapter_id);
                  const sec = sections.find((s) => s.id === p.section_id);
                  return (
                    <div key={p.id} className={cn("rounded-xl border-l-4 bg-bg-soft/60 p-2 text-sm", st.border, p.done && "opacity-60")}>
                      <div className="flex items-start gap-2">
                        <input type="checkbox" checked={p.done} onChange={(e) => start(async () => { await setPlanDone(p.id, e.target.checked); router.refresh(); })} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" aria-label="Done" />
                        <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(p)}>
                          <div className={cn("text-xs font-bold", st.text)}>{sub?.name ?? "—"}{sec && ` · ${sec.name}`}</div>
                          <div className={cn("font-semibold leading-snug", p.done && "line-through")}>{ch ? `Ch ${ch.number} ${ch.title}` : p.topic || "Plan"}</div>
                          {ch && p.topic && <div className="text-xs text-muted">{p.topic}</div>}
                        </button>
                      </div>
                      {p.material_ids.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">{p.material_ids.map((id) => {
                          const m = materials.find((x) => x.id === id);
                          return m ? <Link key={id} href={`/materials/${id}`} className="inline-flex max-w-full items-center gap-1 truncate rounded-lg bg-card px-1.5 py-0.5 text-[11px] font-semibold hover:text-primary"><FileText className="h-3 w-3 shrink-0" />{TYPE_LABEL[m.type]}</Link> : null;
                        })}</div>
                      )}
                    </div>
                  );
                })}
              </div>
              <button onClick={() => setEdit({ date: d.date })} className="mt-2 flex items-center justify-center gap-1 rounded-xl border border-dashed border-border py-1.5 text-xs font-semibold text-muted hover:border-primary hover:text-primary"><Plus className="h-3.5 w-3.5" />Add</button>
            </div>
          );
        })}
      </div>
      {edit && <PlanDialog plan={edit} onClose={() => setEdit(null)} chapters={chapters} materials={materials} />}
    </div>
  );
}

function PlanDialog({ plan, onClose, chapters, materials }: { plan: Partial<Plan>; onClose: () => void; chapters: PickerChapter[]; materials: Mat[] }) {
  const { subjects, sections } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    date: plan.date ?? todayISO(), section_id: plan.section_id ?? "", subject_id: plan.subject_id ?? subjects[0]?.id ?? "", chapter_id: plan.chapter_id ?? "",
    topic: plan.topic ?? "", notes: plan.notes ?? "", material_ids: plan.material_ids ?? [],
  });
  const subjChapters = chapters.filter((c) => c.subject_id === f.subject_id);
  const ch = chapters.find((c) => c.id === f.chapter_id);
  const mats = materials.filter((m) => (f.chapter_id ? m.chapter_ids.includes(f.chapter_id) : m.subject_id === f.subject_id)).slice(0, 12);
  const qs = ch ? `?subject=${ch.subject_id}&chapters=${ch.id}${f.topic ? `&topics=${encodeURIComponent(f.topic)}` : ""}` : "";

  function save() {
    start(async () => {
      const r = await savePlan({ id: plan.id, date: f.date, section_id: f.section_id || null, subject_id: f.subject_id || null, chapter_id: f.chapter_id || null, topic: f.topic || null, notes: f.notes || null, material_ids: f.material_ids });
      if (!r.ok) return toast(r.error, "error");
      onClose(); router.refresh();
    });
  }
  return (
    <Dialog open onClose={onClose} title={plan.id ? "Edit plan" : "Add plan"}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Section"><Select value={f.section_id} onChange={(e) => setF({ ...f, section_id: e.target.value })}><option value="">Both sections</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Subject"><Select value={f.subject_id} onChange={(e) => setF({ ...f, subject_id: e.target.value, chapter_id: "", topic: "", material_ids: [] })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Chapter"><Select value={f.chapter_id} onChange={(e) => setF({ ...f, chapter_id: e.target.value, topic: "" })}><option value="">—</option>{subjChapters.map((c) => <option key={c.id} value={c.id}>Ch {c.number} {c.title}</option>)}</Select></Field>
        </div>
        <Field label="Topic">
          <Input value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder="What you'll teach" />
          {ch && ch.topics.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{ch.topics.slice(0, 10).map((t) => <Chip key={t} selected={f.topic === t} onClick={() => setF({ ...f, topic: t })} className="text-xs">{t}</Chip>)}</div>}
        </Field>
        <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Activity, homework, things to bring…" /></Field>
        <Field label="Linked materials">
          {mats.length ? <div className="flex flex-wrap gap-1.5">{mats.map((m) => (
            <Chip key={m.id} selected={f.material_ids.includes(m.id)} onClick={() => setF({ ...f, material_ids: f.material_ids.includes(m.id) ? f.material_ids.filter((x) => x !== m.id) : [...f.material_ids, m.id] })} className="text-xs">{TYPE_LABEL[m.type]}: {m.title.slice(0, 30)}</Chip>
          ))}</div> : <p className="text-sm text-muted">No materials for this chapter yet.</p>}
          {ch && <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            <Link href={`/create/explainer${qs}`} className="text-primary">Explainer</Link>
            <Link href={`/create/worksheet${qs}`} className="text-primary">Worksheet</Link>
            <Link href={`/create/cheat-sheet${qs}`} className="text-primary">Cheat sheet</Link>
          </div>}
        </Field>
        <div className="flex gap-2">
          {plan.id && <Button variant="ghost" onClick={() => start(async () => { await deletePlan(plan.id!); onClose(); router.refresh(); })}><Trash2 className="h-4 w-4 text-danger" /></Button>}
          <Button className="flex-1" onClick={save} loading={pending}>Save</Button>
        </div>
      </div>
    </Dialog>
  );
}
