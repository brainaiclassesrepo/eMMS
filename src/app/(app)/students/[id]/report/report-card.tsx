"use client";
import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaperHeader } from "@/components/materials/paper-header";

type T = { name: string; score: number | null; max: number; status: string | null; pct: number | null };
const grade = (p: number | null) => (p == null ? "–" : p >= 91 ? "A1" : p >= 81 ? "A2" : p >= 71 ? "B1" : p >= 61 ? "B2" : p >= 51 ? "C1" : p >= 41 ? "C2" : p >= 33 ? "D" : "E");

export function ReportCard({ student, subjects, overall, attendance, attendanceDays }: {
  student: { name: string; roll_no: number; section: string; parent_name: string | null };
  subjects: { name: string; avg: number | null; tests: T[] }[]; overall: number | null; attendance: number | null; attendanceDays: string;
}) {
  const [remarks, setRemarks] = useState("");
  return (
    <>
      <div className="no-print flex justify-end"><Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print / PDF</Button></div>
      <div className="paper-light print-page mx-auto max-w-[210mm] rounded-2xl border border-border bg-white p-6 shadow-xl md:p-10 [color-scheme:light]">
        <PaperHeader title="Progress Report" blank={false} />
        <div className="mb-5 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div><b>Name:</b> {student.name}</div><div><b>Roll No.:</b> {student.roll_no}</div>
          <div><b>Class / Section:</b> {student.section}</div><div><b>Parent:</b> {student.parent_name ?? "—"}</div>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead><tr className="bg-bg-soft text-left"><th className="border border-border p-2">Subject</th><th className="border border-border p-2">Tests</th><th className="border border-border p-2 text-right">Average</th><th className="border border-border p-2 text-center">Grade</th></tr></thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.name} className="align-top">
                <td className="border border-border p-2 font-bold">{s.name}</td>
                <td className="border border-border p-2"><ul className="space-y-0.5">{s.tests.map((t, i) => (
                  <li key={i} className="flex justify-between gap-3"><span>{t.name}</span><span className="tabular-nums">{t.status === "absent" ? "Absent" : t.status === "not_submitted" ? "Not submitted" : t.score != null ? `${t.score}/${t.max}` : "–"}</span></li>
                ))}</ul></td>
                <td className="border border-border p-2 text-right font-bold tabular-nums">{s.avg != null ? `${Math.round(s.avg)}%` : "–"}</td>
                <td className="border border-border p-2 text-center font-extrabold">{grade(s.avg)}</td>
              </tr>
            ))}
            <tr className="bg-primary-soft/60 font-extrabold"><td className="border border-border p-2" colSpan={2}>Overall</td><td className="border border-border p-2 text-right">{overall != null ? `${Math.round(overall)}%` : "–"}</td><td className="border border-border p-2 text-center">{grade(overall)}</td></tr>
          </tbody>
        </table>
        <div className="mt-4 text-sm"><b>Attendance:</b> {attendance != null ? `${attendance}% (${attendanceDays} days)` : "—"}</div>
        <div className="mt-4 min-h-20 rounded-xl border border-border p-3 text-sm"><b>Teacher&apos;s remarks:</b>{" "}
          <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} placeholder="Type remarks for this report (not saved)…" className="no-print mt-1 block w-full resize-none rounded-lg border border-dashed border-border bg-transparent p-2" />
          <span className="hidden whitespace-pre-line print:inline">{remarks}</span></div>
        <div className="mt-14 grid grid-cols-3 gap-6 text-center text-sm"><div className="border-t border-fg/60 pt-1">Class Teacher</div><div className="border-t border-fg/60 pt-1">Coordinator</div><div className="border-t border-fg/60 pt-1">Parent</div></div>
        <p className="mt-6 text-center text-[11px] text-muted">Grades: A1 91–100 · A2 81–90 · B1 71–80 · B2 61–70 · C1 51–60 · C2 41–50 · D 33–40 · E below 33</p>
      </div>
    </>
  );
}
