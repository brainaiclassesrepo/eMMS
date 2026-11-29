"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, Sparkles, Trash2, CheckCircle2, AlertTriangle, Layers } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Field } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { ProgressRing } from "@/components/ui/progress-ring";
import { SelectionPanel, initialSel, type Sel } from "@/components/create/selection-panel";
import { GenerateOverlay } from "@/components/create/generate-overlay";
import { useGenerate } from "@/components/create/use-generate";
import { QUESTION_TYPES, QUESTION_TYPE_LABEL, type QuestionType } from "@/lib/ai/schemas";
import type { PickerChapter } from "@/lib/data/chapters";
import { cn } from "@/lib/utils";
import { PRESETS, EXAM_LABEL, bpMarks, blueprintFromItems, type BP, type ExamType } from "./presets";

export function ExamForm({ chapters }: { chapters: PickerChapter[] }) {
  const params = useSearchParams();
  const [sel, setSel] = useState<Sel>(() => initialSel(new URLSearchParams(params.toString()), chapters));
  const initialType = (params.get("exam_type") as ExamType) in PRESETS ? (params.get("exam_type") as ExamType) : "class_test";
  const [bp, setBp] = useState<BP>(() => {
    const p = structuredClone(PRESETS[initialType]) as BP;
    const items = params.get("items");
    const out = items ? blueprintFromItems(p, items) : p;
    const total = Number(params.get("total"));
    if (total > 0) out.total_marks = total;
    const time = Number(params.get("time"));
    if (time > 0) out.duration_min = time;
    return out;
  });
  const g = useGenerate();
  const marks = bpMarks(bp);
  const ok = Math.abs(marks - bp.total_marks) < 0.001;
  const picked = chapters.filter((c) => sel.chapter_ids.includes(c.id));

  const setSection = (i: number, patch: Partial<BP["sections"][number]>) => setBp({ ...bp, sections: bp.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setItem = (si: number, ii: number, patch: Partial<BP["sections"][number]["items"][number]>) =>
    setSection(si, { items: bp.sections[si].items.map((it, j) => (j === ii ? { ...it, ...patch } : it)) });

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <Card><CardBody className="pt-5"><SelectionPanel sel={sel} setSel={setSel} chapters={chapters} /></CardBody></Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Layers className="h-5 w-5 text-primary" />Blueprint</CardTitle></CardHeader>
          <CardBody className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Exam type"><Select value={bp.exam_type} onChange={(e) => setBp({ ...structuredClone(PRESETS[e.target.value as ExamType]), sets: bp.sets })}>{Object.entries(EXAM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Total marks"><Input type="number" min={5} max={100} value={bp.total_marks} onChange={(e) => setBp({ ...bp, total_marks: Number(e.target.value) || 0 })} /></Field>
              <Field label="Duration (min)"><Input type="number" min={10} max={240} value={bp.duration_min} onChange={(e) => setBp({ ...bp, duration_min: Number(e.target.value) || 0 })} /></Field>
            </div>
            {bp.sections.map((sec, si) => (
              <motion.div layout key={si} className="rounded-2xl border border-border bg-bg-soft/60 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-extrabold text-primary-fg">{sec.name}</span>
                  <Input value={sec.title ?? ""} onChange={(e) => setSection(si, { title: e.target.value })} placeholder="Section title" className="h-9 flex-1" aria-label={`Section ${sec.name} title`} />
                  <span className="text-sm font-bold">{sec.items.reduce((a, i) => a + i.count * i.marks_each, 0)} marks</span>
                  <button className="rounded-lg p-2 text-danger hover:bg-danger/10" aria-label={`Remove section ${sec.name}`} onClick={() => setBp({ ...bp, sections: bp.sections.filter((_, j) => j !== si).map((s, j) => ({ ...s, name: String.fromCharCode(65 + j) })) })}><Trash2 className="h-4 w-4" /></button>
                </div>
                {sec.items.map((it, ii) => (
                  <div key={ii} className="flex flex-wrap items-center gap-2 py-1">
                    <Select value={it.type} onChange={(e) => setItem(si, ii, { type: e.target.value as QuestionType })} className="h-9 min-w-44 flex-1 text-sm" aria-label="Question type">
                      {QUESTION_TYPES.map((t) => <option key={t} value={t}>{QUESTION_TYPE_LABEL[t]}</option>)}
                    </Select>
                    <Input type="number" min={1} max={40} value={it.count} onChange={(e) => setItem(si, ii, { count: Math.max(1, Number(e.target.value) || 1) })} className="h-9 w-16 text-center" aria-label="How many" />
                    <span className="text-sm text-muted">×</span>
                    <Input type="number" min={0.5} max={20} step={0.5} value={it.marks_each} onChange={(e) => setItem(si, ii, { marks_each: Number(e.target.value) || 1 })} className="h-9 w-16 text-center" aria-label="Marks each" />
                    <span className="w-16 text-sm text-muted">= {it.count * it.marks_each}</span>
                    <button className="rounded-lg p-1.5 hover:bg-bg-soft" aria-label="Remove row" onClick={() => setSection(si, { items: sec.items.filter((_, j) => j !== ii) })} disabled={sec.items.length === 1}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <button className="mt-1 flex items-center gap-1 text-sm font-bold text-primary" onClick={() => setSection(si, { items: [...sec.items, { type: "short", count: 1, marks_each: 2 }] })}><Plus className="h-4 w-4" />Add question type</button>
              </motion.div>
            ))}
            {bp.sections.length < 6 && <Button variant="outline" size="sm" onClick={() => setBp({ ...bp, sections: [...bp.sections, { name: String.fromCharCode(65 + bp.sections.length), title: "", items: [{ type: "short", count: 2, marks_each: 2 }] }] })}><Plus className="h-4 w-4" />Add section</Button>}
            <div>
              <Label>Question paper sets</Label>
              <Tabs value={bp.sets} onChange={(v) => setBp({ ...bp, sets: v })} options={[{ value: "one", label: "One set" }, { value: "shuffled", label: "Set A + B (shuffled)" }, { value: "different", label: "Set A + B (different questions)" }]} />
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card className="lg:sticky lg:top-20">
          <CardBody className="space-y-4 pt-5">
            <div className="flex items-center gap-4">
              <ProgressRing value={Math.min(100, (marks / Math.max(1, bp.total_marks)) * 100)} size={84} stroke={9} color={ok ? "var(--success)" : marks > bp.total_marks ? "var(--danger)" : "var(--primary)"} label={`${marks}/${bp.total_marks}`} />
              <div>
                <div className={cn("flex items-center gap-1.5 text-lg font-extrabold", ok ? "text-success" : "text-warning")}>{ok ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}{ok ? "Marks match" : marks > bp.total_marks ? `${marks - bp.total_marks} marks too many` : `${bp.total_marks - marks} marks to go`}</div>
                <div className="text-sm text-muted">{EXAM_LABEL[bp.exam_type]} · {bp.duration_min} min · {bp.sections.reduce((a, s) => a + s.items.reduce((b, i) => b + i.count, 0), 0)} questions</div>
              </div>
            </div>
            {picked.length > 0 && (
              <div className="rounded-2xl bg-bg-soft p-3 text-sm">
                <div className="mb-1 font-bold">Chapter weightage</div>
                {picked.map((c) => {
                  const total = picked.reduce((s, x) => s + (sel.weights[x.id] ?? 0), 0);
                  const w = total ? Math.round(((sel.weights[c.id] ?? 0) / total) * 100) : Math.round(100 / picked.length);
                  return <div key={c.id} className="flex items-center gap-2"><span className="w-40 truncate">Ch {c.number} {c.title}</span><div className="h-2 flex-1 rounded-full bg-border"><div className="h-2 rounded-full bg-primary" style={{ width: `${w}%` }} /></div><b className="w-10 text-right">{w}%</b></div>;
                })}
              </div>
            )}
            <Button size="lg" className="w-full" disabled={!ok || !sel.chapter_ids.length}
              onClick={() => g.run({ type: "exam", selection: { ...sel, title: sel.title || `${EXAM_LABEL[bp.exam_type]}: ${picked.map((c) => c.title).join(", ")}`.slice(0, 140) }, blueprint: bp })}>
              <Sparkles className="h-5 w-5" />Generate exam paper
            </Button>
            {!ok && <p className="text-center text-xs text-warning">The marks must add up to the total before you can generate.</p>}
          </CardBody>
        </Card>
      </div>
      <GenerateOverlay open={g.open} stages={g.stages} error={g.error} onClose={g.close} />
    </div>
  );
}
