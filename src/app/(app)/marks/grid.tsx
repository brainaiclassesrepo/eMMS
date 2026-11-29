"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2, Pencil, Trash2, FileText, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn, formatDate } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import type { Assessment, Student } from "@/lib/types";
import type { AMark } from "@/lib/progress/analytics";
import type { PickerChapter } from "@/lib/data/chapters";
import { saveMarks, deleteTest } from "./actions";
import { TestDialog } from "./test-dialog";

type Status = "present" | "absent" | "not_submitted";
type Cell = { text: string; status: Status };

export function MarksGrid({ test, students, marks, chapters, threshold }: { test: Assessment; students: Student[]; marks: AMark[]; chapters: PickerChapter[]; threshold: number }) {
  const { sections, subjects } = useApp();
  const router = useRouter();
  const toast = useToast();
  const max = Number(test.max_marks);
  const eligible = useMemo(() => students.filter((s) => !test.section_ids.length || test.section_ids.includes(s.section_id)), [students, test.section_ids]);
  const secs = sections.filter((s) => eligible.some((x) => x.section_id === s.id));
  const [sec, setSec] = useState(secs[0]?.id ?? "");
  const [cells, setCells] = useState<Record<string, Cell>>(() => Object.fromEntries(eligible.map((s) => {
    const m = marks.find((x) => x.student_id === s.id);
    return [s.id, { text: m?.score != null ? String(m.score) : "", status: (m?.status as Status) ?? "present" }];
  })));
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [edit, setEdit] = useState(false);
  const [, start] = useTransition();
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const rows = eligible.filter((s) => s.section_id === sec).sort((a, b) => a.roll_no - b.roll_no);
  const subject = subjects.find((s) => s.id === test.subject_id);
  const st = subjectStyle(subject?.color);

  const invalid = (c: Cell) => c.status === "present" && c.text !== "" && (isNaN(Number(c.text)) || Number(c.text) < 0 || Number(c.text) > max);

  const flush = useCallback(async () => {
    if (!dirty.size) return;
    const ids = [...dirty].filter((id) => !invalid(cells[id]));
    if (!ids.length) { setState("error"); return; }
    setState("saving");
    const r = await saveMarks(test.id, ids.map((id) => ({ student_id: id, status: cells[id].status, score: cells[id].text === "" ? null : Number(cells[id].text) })));
    if (!r.ok) { setState("error"); toast(r.error, "error"); return; }
    setDirty((d) => { const n = new Set(d); ids.forEach((i) => n.delete(i)); return n; });
    setState(Object.values(cells).some(invalid) ? "error" : "saved");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, cells, test.id]);

  useEffect(() => { if (!dirty.size) return; const t = setTimeout(flush, 900); return () => clearTimeout(t); }, [dirty, cells, flush]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (id: string, c: Partial<Cell>) => { setCells((x) => ({ ...x, [id]: { ...x[id], ...c } })); setDirty((d) => new Set(d).add(id)); setState("idle"); };
  const focus = (i: number) => { const s = rows[Math.max(0, Math.min(rows.length - 1, i))]; refs.current[s.id]?.focus(); refs.current[s.id]?.select(); };

  function onKey(e: React.KeyboardEvent<HTMLInputElement>, i: number, id: string) {
    if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); focus(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); focus(i - 1); }
    else if (e.key.toLowerCase() === "a" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); set(id, { status: "absent", text: "" }); focus(i + 1); }
    else if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); set(id, { status: "not_submitted", text: "" }); focus(i + 1); }
  }

  const vals = eligible.map((s) => cells[s.id]).filter((c) => c.status === "present" && c.text !== "" && !invalid(c)).map((c) => Number(c.text));
  const entered = eligible.filter((s) => cells[s.id].text !== "" || cells[s.id].status !== "present").length;
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const chNames = test.chapter_weights.map((c) => chapters.find((x) => x.id === c.chapter_id)).filter(Boolean).map((c) => `Ch ${c!.number}`);

  return (
    <div className="space-y-4">
      <Link href={`/marks${test.subject_id ? `?subject=${test.subject_id}` : ""}`} onClick={() => flush()} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />All tests</Link>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{test.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge className={cn(st.soft, st.text)}>{subject?.name ?? "—"}</Badge>
            <span>{formatDate(test.date, { day: "numeric", month: "short", year: "numeric" })}</span><span>· Max {max}</span>{chNames.length > 0 && <span>· {chNames.join(", ")}</span>}
            {test.material_id && <Link href={`/materials/${test.material_id}`} className="inline-flex items-center gap-1 font-semibold text-primary"><FileText className="h-3.5 w-3.5" />Question paper</Link>}
          </div>
        </div>
        <span className={cn("flex items-center gap-1.5 text-sm font-semibold", state === "error" || Object.values(cells).some(invalid) ? "text-danger" : "text-muted")}>
          {Object.values(cells).some(invalid) ? `Marks must be 0 to ${max}` : state === "saving" || dirty.size ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : state === "error" ? "Fix the red boxes" : state === "saved" ? <><Check className="h-4 w-4 text-success" />All saved</> : null}
        </span>
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
        <Button variant="ghost" size="icon" aria-label="Delete test" onClick={() => confirm("Delete this test and all its marks?") && start(async () => { await deleteTest(test.id); router.push("/marks"); })}><Trash2 className="h-5 w-5 text-danger" /></Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[["Entered", `${entered} / ${eligible.length}`], ["Average", avg != null ? `${(avg).toFixed(1)} (${Math.round((avg / max) * 100)}%)` : "–"], ["Highest", vals.length ? `${Math.max(...vals)}` : "–"]].map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-border bg-card p-3"><div className="text-xs font-bold uppercase tracking-wide text-muted">{l}</div><div className="mt-0.5 text-xl font-extrabold tabular-nums">{v}</div></div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {secs.length > 1 && <Tabs value={sec} onChange={(v) => { flush(); setSec(v); }} options={secs.map((s) => ({ value: s.id, label: s.name }))} />}
        <span className="flex items-center gap-1.5 text-xs text-muted"><Keyboard className="h-4 w-4" />Type marks, Enter for next. Press <kbd className="rounded border border-border px-1">A</kbd> absent, <kbd className="rounded border border-border px-1">N</kbd> not submitted.</span>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-bg-soft text-left text-xs uppercase tracking-wide text-muted"><tr><th className="w-14 p-3">Roll</th><th className="p-3">Name</th><th className="w-32 p-3">Marks / {max}</th><th className="hidden p-3 sm:table-cell">Status</th><th className="w-16 p-3 text-right">%</th></tr></thead>
          <tbody>
            {rows.map((s, i) => {
              const c = cells[s.id];
              const pct = c.status === "present" && c.text !== "" && !invalid(c) ? Math.round((Number(c.text) / max) * 100) : null;
              return (
                <tr key={s.id} className="border-t border-border focus-within:bg-primary-soft/40">
                  <td className="p-2 pl-3 tabular-nums text-muted">{s.roll_no}</td>
                  <td className="p-2 font-semibold">{s.name}</td>
                  <td className="p-2">
                    {c.status === "present" ? (
                      <input ref={(el) => { refs.current[s.id] = el; }} inputMode="decimal" value={c.text} onChange={(e) => set(s.id, { text: e.target.value.replace(/[^\d.]/g, "") })} onKeyDown={(e) => onKey(e, i, s.id)} onFocus={(e) => e.target.select()}
                        aria-label={`Marks for ${s.name}`} className={cn("h-10 w-24 rounded-xl border bg-card px-3 text-right text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary", invalid(c) ? "border-danger text-danger" : "border-border")} />
                    ) : (
                      <button ref={(el) => { refs.current[s.id] = el as unknown as HTMLInputElement; }} onKeyDown={(e) => onKey(e as unknown as React.KeyboardEvent<HTMLInputElement>, i, s.id)} onClick={() => set(s.id, { status: "present" })}
                        className="h-10 w-24 rounded-xl border border-dashed border-warning bg-warning/10 text-xs font-bold text-warning">{c.status === "absent" ? "Absent" : "Not submitted"}</button>
                    )}
                  </td>
                  <td className="hidden p-2 sm:table-cell">
                    <div className="flex gap-1">{(["present", "absent", "not_submitted"] as Status[]).map((v) => (
                      <button key={v} tabIndex={-1} onClick={() => set(s.id, { status: v, text: v === "present" ? c.text : "" })} className={cn("rounded-lg px-2 py-1 text-xs font-semibold", c.status === v ? "bg-fg text-bg" : "text-muted hover:bg-bg-soft")}>{v === "present" ? "Present" : v === "absent" ? "Absent" : "Not sub."}</button>
                    ))}</div>
                  </td>
                  <td className={cn("p-2 pr-3 text-right font-bold tabular-nums", pct != null && pct < threshold && "text-danger")}>{pct != null ? `${pct}%` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {edit && <TestDialog open onClose={() => setEdit(false)} test={test} chapters={chapters} />}
    </div>
  );
}
