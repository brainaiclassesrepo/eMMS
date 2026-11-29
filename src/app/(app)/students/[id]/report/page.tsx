import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loadStudent } from "../load";
import { ReportCard } from "./report-card";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await loadStudent(id);
  return (
    <div className="space-y-4">
      <Link href={`/students/${id}`} className="no-print inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />{d.student.name}</Link>
      <ReportCard
        student={{ name: d.student.name, roll_no: d.student.roll_no, section: d.section, parent_name: d.student.parent_name }}
        subjects={d.subjects.map((s) => ({ name: s.name, avg: s.avg, tests: s.tests.map((t) => ({ name: t.name, score: t.score, max: t.max, status: t.status, pct: t.pct })) }))}
        overall={d.overall} attendance={d.attendance.pct} attendanceDays={`${d.attendance.present} / ${d.attendance.total}`}
      />
    </div>
  );
}
