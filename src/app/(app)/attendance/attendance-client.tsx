"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn, formatDate, todayISO } from "@/lib/utils";
import type { Student } from "@/lib/types";
import { saveAttendance } from "./actions";

type S = "present" | "absent" | "late";
const NEXT: Record<S, S> = { present: "absent", absent: "late", late: "present" };
const shift = (d: string, n: number) => new Date(new Date(d).getTime() + n * 864e5).toISOString().slice(0, 10);

export function AttendanceClient({ date, students, marked, history }: { date: string; students: Student[]; marked: Record<string, string>; history: { date: string; pct: number }[] }) {
  const { sections } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [sec, setSec] = useState(sections[0]?.id ?? "");
  const [st, setSt] = useState<Record<string, S>>(() => Object.fromEntries(students.map((s) => [s.id, (marked[s.id] as S) ?? "present"])));
  const [savedSecs, setSavedSecs] = useState<Set<string>>(() => new Set(sections.filter((x) => students.some((s) => s.section_id === x.id && marked[s.id])).map((x) => x.id)));
  const [pending, start] = useTransition();
  const rows = students.filter((s) => s.section_id === sec).sort((a, b) => a.roll_no - b.roll_no);
  const absent = rows.filter((s) => st[s.id] === "absent").length;
  const late = rows.filter((s) => st[s.id] === "late").length;
  const isToday = date === todayISO();

  function save() {
    start(async () => {
      const r = await saveAttendance(date, rows.map((s) => ({ student_id: s.id, status: st[s.id] })));
      if (!r.ok) return toast(r.error, "error");
      setSavedSecs((x) => new Set(x).add(sec));
      toast(`Saved: ${rows.length - absent} present, ${absent} absent`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => router.push(`/attendance?date=${shift(date, -1)}`)}><ChevronLeft className="h-5 w-5" /></Button>
        <Input type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && router.push(`/attendance?date=${e.target.value}`)} className="w-44" />
        <Button variant="outline" size="icon" aria-label="Next day" disabled={isToday} onClick={() => router.push(`/attendance?date=${shift(date, 1)}`)}><ChevronRight className="h-5 w-5" /></Button>
        <span className="font-bold">{isToday ? "Today" : formatDate(date, { weekday: "long", day: "numeric", month: "short" })}</span>
        <div className="flex-1" />
        <Tabs value={sec} onChange={setSec} options={sections.map((s) => ({ value: s.id, label: <span className="flex items-center gap-1">{s.name}{savedSecs.has(s.id) && <Check className="h-3.5 w-3.5 text-success" />}</span> }))} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 text-sm">
        <span className="font-bold text-success">{rows.length - absent - late} present</span>
        <span className="font-bold text-danger">{absent} absent</span>
        {late > 0 && <span className="font-bold text-warning">{late} late</span>}
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => setSt((x) => ({ ...x, ...Object.fromEntries(rows.map((s) => [s.id, "present"])) }))}><CheckCheck className="h-4 w-4" />All present</Button>
        <Button onClick={save} loading={pending}>{savedSecs.has(sec) ? "Update" : "Save"} attendance</Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((s) => {
          const v = st[s.id];
          return (
            <button key={s.id} onClick={() => setSt((x) => ({ ...x, [s.id]: NEXT[v] }))}
              className={cn("flex min-h-16 items-center gap-3 rounded-2xl border-2 p-3 text-left transition active:scale-[.98]",
                v === "present" ? "border-success/30 bg-success/5" : v === "absent" ? "border-danger bg-danger/10" : "border-warning bg-warning/10")}>
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold",
                v === "present" ? "bg-success/15 text-success" : v === "absent" ? "bg-danger text-white" : "bg-warning text-white")}>{s.roll_no}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name}</span>
                <span className={cn("text-xs font-bold uppercase", v === "present" ? "text-success" : v === "absent" ? "text-danger" : "text-warning")}>{v}</span></span>
            </button>
          );
        })}
      </div>
      {rows.length === 0 && <p className="text-sm text-muted">No students in this section yet. Add them under Students.</p>}

      {history.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Last two weeks (whole class)</div>
          <div className="flex flex-wrap gap-1.5">{history.map((h) => (
            <button key={h.date} onClick={() => router.push(`/attendance?date=${h.date}`)} title={`${h.pct}% present`}
              className={cn("flex h-12 w-12 flex-col items-center justify-center rounded-xl text-xs font-bold", h.date === date && "ring-2 ring-primary", h.pct >= 90 ? "bg-success/15 text-success" : h.pct >= 75 ? "bg-warning/15 text-warning" : "bg-danger/15 text-danger")}>
              <span>{new Date(h.date).getDate()}</span><span className="text-[10px]">{h.pct}%</span>
            </button>
          ))}</div>
        </div>
      )}
    </div>
  );
}
