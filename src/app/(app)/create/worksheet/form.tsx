"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, Sparkles, Timer, Users } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectionPanel, initialSel, type Sel } from "@/components/create/selection-panel";
import { GenerateOverlay } from "@/components/create/generate-overlay";
import { useGenerate } from "@/components/create/use-generate";
import { useApp } from "@/components/app-context";
import { QUESTION_TYPES, QUESTION_TYPE_LABEL, type QuestionType } from "@/lib/ai/schemas";
import type { PickerChapter } from "@/lib/data/chapters";
import { cn } from "@/lib/utils";

type Row = { type: QuestionType; count: number; marks: number };
const DEFAULT_MARKS: Record<QuestionType, number> = { mcq: 1, fill_blank: 1, true_false: 1, match: 4, one_word: 1, short: 2, long: 5, word_problem: 3, diagram: 3, case_based: 4, assertion_reason: 1 };

export function parsePlan(s: string | null): Row[] {
  const base = QUESTION_TYPES.map((t) => ({ type: t, count: 0, marks: DEFAULT_MARKS[t] }));
  if (!s) return base.map((r) => ({ ...r, count: ({ mcq: 5, fill_blank: 3, short: 3, word_problem: 2 } as Record<string, number>)[r.type] ?? 0 }));
  for (const part of s.split(",")) {
    const [t, c, m] = part.split(":");
    const r = base.find((x) => x.type === t);
    if (r) { r.count = Math.max(0, Math.min(30, Number(c) || 0)); if (m) r.marks = Number(m) || r.marks; }
  }
  return base;
}

export function WorksheetForm({ chapters }: { chapters: PickerChapter[] }) {
  const params = useSearchParams();
  const { sections } = useApp();
  const [sel, setSel] = useState<Sel>(() => initialSel(new URLSearchParams(params.toString()), chapters));
  const [rows, setRows] = useState<Row[]>(() => parsePlan(params.get("plan")));
  const [time, setTime] = useState(Number(params.get("time")) || 40);
  const remedial = params.get("remedial") === "1";
  const studentIds = (params.get("students") ?? "").split(",").filter(Boolean);
  const g = useGenerate();
  const active = rows.filter((r) => r.count > 0);
  const total = active.reduce((s, r) => s + r.count * r.marks, 0);
  const count = active.reduce((s, r) => s + r.count, 0);
  const picked = chapters.filter((c) => sel.chapter_ids.includes(c.id));
  const setRow = (t: QuestionType, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.type === t ? { ...r, ...patch } : r)));
  const previewNums = useMemo(() => active.map((r, i) => ({ ...r, from: active.slice(0, i).reduce((s, x) => s + x.count, 0) + 1 })), [active]);

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        {remedial && (
          <div className="flex items-center gap-2 rounded-2xl bg-primary-soft p-3 text-sm font-semibold text-primary"><Users className="h-5 w-5" />Remedial worksheet for {studentIds.length} student(s) who need help with these chapters.</div>
        )}
        <Card><CardBody className="pt-5"><SelectionPanel sel={sel} setSel={setSel} chapters={chapters} /></CardBody></Card>
        <Card>
          <CardHeader><CardTitle>Question types</CardTitle><span className="text-sm font-bold text-primary">{count} questions · {total} marks</span></CardHeader>
          <CardBody>
            <div className="divide-y divide-border">
              {rows.map((r) => (
                <div key={r.type} className={cn("flex flex-wrap items-center gap-3 py-2.5", r.count > 0 ? "" : "opacity-70")}>
                  <span className="min-w-40 flex-1 font-semibold">{QUESTION_TYPE_LABEL[r.type]}</span>
                  <div className="flex items-center gap-1" role="group" aria-label={`${QUESTION_TYPE_LABEL[r.type]} count`}>
                    <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setRow(r.type, { count: Math.max(0, r.count - 1) })} aria-label="Fewer"><Minus className="h-4 w-4" /></Button>
                    <span className="w-8 text-center text-lg font-extrabold">{r.count}</span>
                    <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setRow(r.type, { count: Math.min(30, r.count + 1) })} aria-label="More"><Plus className="h-4 w-4" /></Button>
                  </div>
                  <label className="flex items-center gap-1 text-sm text-muted">× <Input type="number" min={0.5} max={20} step={0.5} value={r.marks} onChange={(e) => setRow(r.type, { marks: Number(e.target.value) || 1 })} className="h-9 w-16 text-center" aria-label="Marks each" /> marks</label>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Label className="mb-0 flex items-center gap-1.5"><Timer className="h-4 w-4" />Time</Label>
              <Input type="number" min={5} max={240} value={time} onChange={(e) => setTime(Number(e.target.value) || 30)} className="w-24" /> <span className="text-sm text-muted">minutes</span>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <div className="space-y-3 lg:sticky lg:top-20">
          <Card>
            <CardBody className="pt-5">
              <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Live preview</div>
              <div className="paper-light rounded-xl border border-border bg-white p-4 text-sm shadow-inner">
                <div className="border-b border-fg/40 pb-2 text-center">
                  <div className="font-extrabold uppercase">Manav Mangal School</div>
                  <div className="font-bold">{sel.title || (picked.length ? `${remedial ? "Practice: " : "Worksheet: "}${picked.map((c) => c.title).join(", ")}` : "Worksheet")}</div>
                  <div className="mt-1 flex justify-between text-xs font-semibold"><span>Time: {time} min</span><span>{sel.section_ids.map((id) => sections.find((s) => s.id === id)?.name).join(", ")}</span><span>Marks: {total}</span></div>
                </div>
                <AnimatePresence initial={false}>
                  {previewNums.map((r) => (
                    <motion.div key={r.type} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden">
                      <div className="text-[11px] font-extrabold uppercase text-[#7a6a5b]">{QUESTION_TYPE_LABEL[r.type]} <span className="font-semibold normal-case">({r.marks} mark{r.marks === 1 ? "" : "s"} each)</span></div>
                      {Array.from({ length: Math.min(r.count, 3) }, (_, i) => (
                        <div key={i} className="mt-1 flex gap-2"><b>{r.from + i}.</b><span className="h-2.5 flex-1 translate-y-1.5 rounded bg-[#f0e2cf]" style={{ maxWidth: `${60 + ((r.from + i) * 17) % 35}%` }} /></div>
                      ))}
                      {r.count > 3 && <div className="ml-6 text-xs text-[#7a6a5b]">…{r.count - 3} more</div>}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {!active.length && <p className="mt-3 text-center text-xs text-[#7a6a5b]">Add some question types</p>}
              </div>
              <p className="mt-3 text-xs text-muted">Every question comes with a short answer and a step-by-step explanation, common mistake and "why this is right". Maths answers are computed and checked.</p>
              <Button size="lg" className="mt-3 w-full" disabled={!sel.chapter_ids.length || !count}
                onClick={() => g.run({ type: remedial ? "remedial" : "worksheet", selection: sel, plan: active, time_minutes: time, student_ids: studentIds })}>
                <Sparkles className="h-5 w-5" />Make worksheet
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>
      <GenerateOverlay open={g.open} stages={g.stages} error={g.error} onClose={g.close} />
    </div>
  );
}
