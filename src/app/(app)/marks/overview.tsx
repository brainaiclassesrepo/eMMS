"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, FileSpreadsheet, AlertTriangle, Trophy, Wand2, ChevronRight, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { useApp } from "@/components/app-context";
import { AvgBars } from "@/components/progress/charts";
import { cn, formatDate } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import type { Assessment, Student } from "@/lib/types";
import type { AMark, Analysis } from "@/lib/progress/analytics";
import type { PickerChapter } from "@/lib/data/chapters";
import { TestDialog } from "./test-dialog";

type Props = {
  subjectId: string; tests: Assessment[]; marks: AMark[]; students: Student[]; analysis: Analysis;
  chapterNames: { id: string; number: number; title: string; subject_id: string }[]; pickerChapters: PickerChapter[]; threshold: number;
};

export function MarksOverview({ subjectId, tests, marks, students, analysis: a, chapterNames, pickerChapters, threshold }: Props) {
  const { subjects, sections } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<"tests" | "analytics">("tests");
  const [create, setCreate] = useState(false);
  const subj = (id: string | null) => subjects.find((s) => s.id === id);
  const name = (id: string) => students.find((s) => s.id === id)?.name ?? "";
  const go = (sid: string) => router.push(sid ? `/marks?subject=${sid}` : "/marks");

  const chapterRows = a.chapters
    .map((c) => ({ ...c, ch: chapterNames.find((x) => x.id === c.chapter_id) }))
    .filter((c) => c.ch)
    .sort((x, y) => (x.avg ?? 0) - (y.avg ?? 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip selected={!subjectId} onClick={() => go("")}>All subjects</Chip>
        {subjects.map((s) => <Chip key={s.id} selected={subjectId === s.id} onClick={() => go(s.id)}>{s.name}</Chip>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={tab} onChange={setTab} options={[{ value: "tests", label: `Tests (${tests.length})` }, { value: "analytics", label: "Analytics" }]} />
        <div className="flex-1" />
        <a href={`/api/export/marks${subjectId ? `?subject=${subjectId}` : ""}`}><Button variant="outline"><FileSpreadsheet className="h-4 w-4" />Excel</Button></a>
        <Button onClick={() => setCreate(true)}><Plus className="h-4 w-4" />New test</Button>
      </div>

      {tab === "tests" && (tests.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-9 w-9" />} title="No tests yet" hint="Create a test to enter marks, or use 'Use for marks' on an exam paper." action={<Button onClick={() => setCreate(true)}><Plus className="h-4 w-4" />New test</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {tests.map((t) => {
            const s = subj(t.subject_id); const st = subjectStyle(s?.color);
            const pt = a.perTest.find((x) => x.id === t.id);
            const eligible = students.filter((x) => !t.section_ids.length || t.section_ids.includes(x.section_id)).length;
            const done = marks.filter((m) => m.assessment_id === t.id).length;
            return (
              <Link key={t.id} href={`/marks?test=${t.id}`} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-primary/50 hover:shadow-md">
                <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", st.soft, st.text)}><st.icon className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{t.name}</div>
                  <div className="text-xs text-muted">{formatDate(t.date, { day: "numeric", month: "short" })} · Max {t.max_marks} · {done}/{eligible} entered</div>
                </div>
                {pt?.avg != null && <div className={cn("text-right text-lg font-extrabold tabular-nums", pt.avg < threshold && "text-danger")}>{Math.round(pt.avg)}%<div className="text-[10px] font-semibold uppercase text-muted">avg</div></div>}
                {done < eligible && <Badge tone="warning">{done ? "Incomplete" : "Enter marks"}</Badge>}
                <ChevronRight className="h-4 w-4 text-muted group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      ))}

      {tab === "analytics" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[["Class average", a.classAvg], ...sections.map((s) => [`${s.name} average`, a.sectionAvg[s.id] ?? null])].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl border border-border bg-card p-4"><div className="text-xs font-bold uppercase tracking-wide text-muted">{l}</div><div className="mt-1 text-2xl font-extrabold tabular-nums">{v != null ? `${Math.round(v as number)}%` : "–"}</div></div>
            ))}
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4"><div className="text-xs font-bold uppercase tracking-wide text-danger">Need attention</div><div className="mt-1 text-2xl font-extrabold text-danger">{a.needsAttention.length}</div></div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle>Test averages</CardTitle></CardHeader><CardBody>
              {a.perTest.some((t) => t.avg != null) ? <AvgBars threshold={threshold} data={a.perTest.map((t) => ({ label: t.name.length > 12 ? t.name.slice(0, 11) + "…" : t.name, pct: t.avg }))} /> : <p className="text-sm text-muted">No marks yet.</p>}
            </CardBody></Card>
            <Card><CardHeader><CardTitle>Chapter-wise</CardTitle><span className="text-xs text-muted">weakest first</span></CardHeader><CardBody>
              {chapterRows.length ? <AvgBars horizontal threshold={threshold} data={chapterRows.map((c) => ({ label: `Ch ${c.ch!.number} ${c.ch!.title}`.slice(0, 24), pct: c.avg }))} />
                : <p className="text-sm text-muted">Link tests to chapters (when creating a test, or with "Use for marks" on an exam) to see chapter-wise results.</p>}
            </CardBody></Card>
          </div>
          {chapterRows.some((c) => c.weak_students.length) && (
            <Card><CardHeader><CardTitle>Smart follow-up</CardTitle></CardHeader><CardBody className="space-y-2">
              {chapterRows.filter((c) => c.weak_students.length).map((c) => (
                <div key={c.chapter_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">Ch {c.ch!.number} {c.ch!.title} <span className="font-normal text-muted">· avg {Math.round(c.avg ?? 0)}%</span></div>
                    <div className="truncate text-xs text-muted">{c.weak_students.length} below {threshold}%: {c.weak_students.map(name).join(", ")}</div>
                  </div>
                  <Link href={`/create/worksheet?remedial=1&subject=${c.ch!.subject_id}&chapters=${c.chapter_id}&students=${c.weak_students.join(",")}&difficulty=easy&title=${encodeURIComponent(`Practice: ${c.ch!.title}`)}`}>
                    <Button size="sm"><Wand2 className="h-4 w-4" />Remedial worksheet</Button>
                  </Link>
                </div>
              ))}
            </CardBody></Card>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-danger" />Needs attention (below {threshold}%)</CardTitle></CardHeader><CardBody>
              {a.needsAttention.length ? <ul className="divide-y divide-border">{a.needsAttention.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2"><Link href={`/students/${s.id}`} className="font-semibold hover:text-primary">{s.name}</Link><span className="font-bold text-danger tabular-nums">{Math.round(s.avg ?? 0)}%</span></li>
              ))}</ul> : <p className="text-sm text-muted">Nobody is below {threshold}%. 🎉</p>}
            </CardBody></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5 text-warning" />Top scorers</CardTitle></CardHeader><CardBody>
              <ul className="divide-y divide-border">{a.top.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 py-2"><span className="w-5 text-muted">{i + 1}.</span><Link href={`/students/${s.id}`} className="flex-1 font-semibold hover:text-primary">{s.name}</Link><span className="font-bold text-success tabular-nums">{Math.round(s.avg ?? 0)}%</span></li>
              ))}</ul>
            </CardBody></Card>
          </div>
        </div>
      )}
      {create && <TestDialog open onClose={() => setCreate(false)} chapters={pickerChapters} defaultSubject={subjectId || undefined} />}
    </div>
  );
}
