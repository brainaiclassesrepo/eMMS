"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Loader2, RefreshCw, Trash2, ShieldCheck, AlertTriangle, Lightbulb, XCircle } from "lucide-react";
import { Figure } from "@/components/figures/figure";
import { useToast } from "@/components/ui/toast";
import { QUESTION_TYPE_LABEL, type Question } from "@/lib/ai/schemas";
import type { Material } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Editable, setIn } from "./editable";
import { PaperHeader } from "./paper-header";
import { stripStepNumber } from "@/lib/text";

export type PrintMode = "paper" | "key" | "student";
type ExamSection = { name: string; title?: string; questions: Question[] };
export type PaperContent = {
  instructions?: string[];
  time_minutes?: number | null;
  questions?: Question[];
  blueprint?: { total_marks: number; duration_min: number; instructions?: string[]; exam_type: string };
  sets?: Record<string, ExamSection[]>;
};

const LETTERS = ["a", "b", "c", "d", "e", "f"];
const AR_OPTIONS = [
  "Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A.",
  "Both A and R are true, but R is not the correct explanation of A.",
  "A is true, but R is false.",
  "A is false, but R is true.",
];

export function QuestionPaper({ material, title, subject, content, editing, onChange, mode, setLabel, selection }: {
  material: Material; title: string; subject?: string; content: PaperContent; editing: boolean; onChange: (c: PaperContent) => void;
  mode: PrintMode; setLabel: string; selection: Record<string, unknown>;
}) {
  const isExam = material.type === "exam";
  const sections: { path: (string | number)[]; name?: string; title?: string; questions: Question[] }[] = isExam
    ? (content.sets?.[setLabel] ?? []).map((s, i) => ({ path: ["sets", setLabel, i, "questions"], name: s.name, title: s.title, questions: s.questions }))
    : [{ path: ["questions"], questions: content.questions ?? [] }];
  const total = sections.reduce((s, sec) => s + sec.questions.reduce((a, q) => a + (Number(q.marks) || 0), 0), 0);
  const instructions = isExam ? content.blueprint?.instructions?.length ? content.blueprint.instructions : content.instructions : content.instructions;
  const time = isExam ? content.blueprint?.duration_min : content.time_minutes;
  const startNum = sections.map((_, si) => sections.slice(0, si).reduce((a, s) => a + s.questions.length, 0));

  return (
    <div className="text-[15px] leading-relaxed">
      <PaperHeader title={mode === "key" ? `${title} — Answer key` : mode === "student" ? `${title} — Answers with explanations` : title} subject={subject}
        maxMarks={isExam ? content.blueprint?.total_marks ?? total : total} time={time ?? null} setLabel={isExam && Object.keys(content.sets ?? {}).length > 1 ? setLabel : undefined} />
      {mode === "paper" && !!instructions?.length && (
        <div className="mb-4 text-sm">
          <b>General instructions:</b>
          <ol className="list-decimal pl-5">{instructions.map((t, i) => (
            <li key={i}><Editable editing={editing} value={t} onChange={(v) => onChange(isExam ? setIn(content, ["blueprint", "instructions", i], v) : setIn(content, ["instructions", i], v))} /></li>
          ))}</ol>
        </div>
      )}
      {editing && isExam && content.blueprint && Math.abs(total - content.blueprint.total_marks) > 0.001 && (
        <div className="no-print mb-3 rounded-xl bg-warning/15 p-2 text-sm font-semibold text-warning">Marks now add up to {total}, but the paper says {content.blueprint.total_marks}.</div>
      )}
      {sections.map((sec, si) => (
        <section key={si} className="mb-4">
          {sec.name && (
            <h3 className="mb-2 mt-4 border-b border-fg/30 pb-1 text-center font-extrabold uppercase tracking-wide">
              Section {sec.name}{sec.title ? ` – ${sec.title}` : ""} <span className="text-sm font-semibold normal-case">({sec.questions.reduce((a, q) => a + (Number(q.marks) || 0), 0)} marks)</span>
            </h3>
          )}
          <ol className="space-y-3">
            {sec.questions.map((q, qi) => {
              const n = startNum[si] + qi + 1;
              const showType = qi === 0 || sec.questions[qi - 1].type !== q.type;
              return (
                <QuestionItem key={q.id ?? qi} q={q} num={n} showType={showType && !isExam} mode={mode} editing={editing}
                  onChange={(nq) => onChange(setIn(content, [...sec.path, qi], nq))}
                  onDelete={() => onChange(setIn(content, sec.path, sec.questions.filter((_, j) => j !== qi)))}
                  onMove={(dir) => {
                    const j = qi + dir;
                    if (j < 0 || j >= sec.questions.length) return;
                    const arr = [...sec.questions];
                    [arr[qi], arr[j]] = [arr[j], arr[qi]];
                    onChange(setIn(content, sec.path, arr));
                  }}
                  onDropFrom={(from) => {
                    if (from === qi) return;
                    const arr = [...sec.questions];
                    const [m] = arr.splice(from, 1);
                    arr.splice(qi, 0, m);
                    onChange(setIn(content, sec.path, arr));
                  }}
                  index={qi} sectionKey={String(si)} selection={selection} />
              );
            })}
          </ol>
        </section>
      ))}
      {mode === "paper" && <p className="mt-6 text-center text-sm font-bold">— All the best! —</p>}
    </div>
  );
}

function QuestionItem({ q, num, showType, mode, editing, onChange, onDelete, onMove, onDropFrom, index, sectionKey, selection }: {
  q: Question; num: number; showType: boolean; mode: PrintMode; editing: boolean; onChange: (q: Question) => void; onDelete: () => void;
  onMove: (d: -1 | 1) => void; onDropFrom: (from: number) => void; index: number; sectionKey: string; selection: Record<string, unknown>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const set = (k: keyof Question, v: unknown) => onChange({ ...q, [k]: v });

  async function regen() {
    const instruction = prompt("Anything to change? (optional, e.g. 'make it easier' or 'use a cricket example')") ?? undefined;
    setBusy(true);
    const r = await fetch("/api/generate/question", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ selection, question: q, instruction: instruction || undefined }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return toast(j.error, "error");
    onChange({ ...j.question, marks: q.marks });
    toast("New question ready – remember to Save");
  }

  if (mode === "key") {
    return (
      <li className="flex gap-2 text-sm">
        <b className="w-8 shrink-0 text-right">{num}.</b>
        <span className="flex-1"><Editable editing={editing} value={q.answer} onChange={(v) => set("answer", v)} /></span>
        <span className="shrink-0 text-xs text-muted">[{q.marks}]</span>
      </li>
    );
  }

  return (
    <li
      className={cn("group relative break-inside-avoid rounded-xl transition-colors", editing && "border border-dashed border-border p-2", over && "border-primary bg-primary-soft/30")}
      draggable={editing}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", `${sectionKey}:${index}`)}
      onDragOver={(e) => { if (editing) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const [sk, i] = e.dataTransfer.getData("text/plain").split(":"); if (sk === sectionKey) onDropFrom(Number(i)); }}
    >
      {showType && <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-[#7a6a5b]">{QUESTION_TYPE_LABEL[q.type]}</div>}
      <div className="flex gap-2">
        {editing && <GripVertical className="no-print mt-1 h-4 w-4 shrink-0 cursor-grab text-muted" aria-hidden />}
        <b className="w-7 shrink-0 text-right">{num}.</b>
        <div className="min-w-0 flex-1 space-y-1.5">
          {q.type === "case_based" && q.case_text && <div className="rounded-lg bg-[#f6efe6] p-2 text-sm italic"><Editable editing={editing} value={q.case_text} onChange={(v) => set("case_text", v)} /></div>}
          {q.type === "assertion_reason" ? (
            <div className="space-y-1">
              <div><b>Assertion (A):</b> <Editable editing={editing} value={q.assertion} onChange={(v) => set("assertion", v)} /></div>
              <div><b>Reason (R):</b> <Editable editing={editing} value={q.reason} onChange={(v) => set("reason", v)} /></div>
              {q.question && <div className="text-sm"><Editable editing={editing} value={q.question} onChange={(v) => set("question", v)} /></div>}
            </div>
          ) : (
            <Editable editing={editing} value={q.question} onChange={(v) => set("question", v)} as="div" />
          )}
          {q.figure && <Figure spec={q.figure} />}
          {q.type === "mcq" && q.options && (
            <div className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
              {q.options.map((o, i) => <div key={i} className="flex gap-1">({LETTERS[i]}) <Editable editing={editing} value={o} onChange={(v) => set("options", q.options!.map((x, j) => (j === i ? v : x)))} /></div>)}
            </div>
          )}
          {q.type === "assertion_reason" && <div className="grid gap-0.5 text-sm">{(q.options?.length === 4 ? q.options : AR_OPTIONS).map((o, i) => <div key={i}>({LETTERS[i]}) {o}</div>)}</div>}
          {q.type === "match" && q.pairs && <MatchTable pairs={q.pairs} showAnswer={mode !== "paper"} />}
          {q.type === "case_based" && q.sub_questions && <ol className="list-[lower-roman] pl-6">{q.sub_questions.map((s, i) => <li key={i}><Editable editing={editing} value={s} onChange={(v) => set("sub_questions", q.sub_questions!.map((x, j) => (j === i ? v : x)))} /></li>)}</ol>}
          {mode === "student" && <AnswerBlock q={q} editing={editing} set={set} />}
          {editing && mode === "paper" && (
            <div className="no-print rounded-lg bg-success/10 px-2 py-1 text-sm"><b className="text-success">Answer:</b> <Editable editing value={q.answer} onChange={(v) => set("answer", v)} /></div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-semibold">[{editing ? <input type="number" min={0.5} step={0.5} value={q.marks} onChange={(e) => set("marks", Number(e.target.value))} className="w-12 rounded border border-border px-1 text-center" aria-label="Marks" /> : q.marks}]</span>
          {q.verified && mode !== "paper" && (
            <span className={cn("no-print inline-flex items-center gap-0.5 rounded-full px-1.5 text-[10px] font-bold", q.verified === "check" ? "bg-warning/20 text-warning" : "bg-success/15 text-success")} title={q.verified === "check" ? "The computed answer didn't match – please check" : "Answer computed and checked"}>
              {q.verified === "check" ? <AlertTriangle className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}{q.verified === "check" ? "check" : "checked"}
            </span>
          )}
        </div>
      </div>
      {editing && (
        <div className="no-print mt-1 flex justify-end gap-1">
          <button className="rounded-lg p-1.5 hover:bg-bg-soft" onClick={() => onMove(-1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
          <button className="rounded-lg p-1.5 hover:bg-bg-soft" onClick={() => onMove(1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
          <button className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-primary hover:bg-primary-soft" onClick={regen} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Regenerate</button>
          <button className="rounded-lg p-1.5 text-danger hover:bg-danger/10" onClick={onDelete} aria-label="Delete question"><Trash2 className="h-4 w-4" /></button>
        </div>
      )}
    </li>
  );
}

function MatchTable({ pairs, showAnswer }: { pairs: { left: string; right: string }[]; showAnswer: boolean }) {
  // Deterministic shuffle of the right column so print and screen match.
  const order = pairs.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % pairs.length) - ((b * 7 + 3) % pairs.length));
  return (
    <table className="w-full max-w-lg text-sm">
      <thead><tr><th className="text-left">Column A</th><th className="text-left">Column B</th></tr></thead>
      <tbody>{pairs.map((p, i) => (
        <tr key={i}><td className="py-0.5 pr-4">{i + 1}. {p.left}</td><td>{LETTERS[i]}. {showAnswer ? pairs[i].right : pairs[order[i]].right}</td></tr>
      ))}</tbody>
    </table>
  );
}

function AnswerBlock({ q, editing, set }: { q: Question; editing: boolean; set: (k: keyof Question, v: unknown) => void }) {
  return (
    <div className="mt-2 space-y-2 rounded-xl border border-[#d8ead9] bg-[#f3faf3] p-3 text-sm">
      <div><b className="text-[#15803d]">Answer:</b> <Editable editing={editing} value={q.answer} onChange={(v) => set("answer", v)} /></div>
      <div>
        <b>How to get it:</b>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          {q.explanation_steps.map((s, i) => <li key={i}><Editable editing={editing} value={stripStepNumber(s)} onChange={(v) => set("explanation_steps", q.explanation_steps.map((x, j) => (j === i ? v : x)))} /></li>)}
        </ol>
      </div>
      {q.explanation_figure && <Figure spec={q.explanation_figure} />}
      {q.common_mistake && <div className="flex gap-1.5"><XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" /><span><b>Common mistake:</b> <Editable editing={editing} value={q.common_mistake} onChange={(v) => set("common_mistake", v)} /></span></div>}
      {q.why_right && <div className="flex gap-1.5"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" /><span><b>Why this is right:</b> <Editable editing={editing} value={q.why_right} onChange={(v) => set("why_right", v)} /></span></div>}
    </div>
  );
}
