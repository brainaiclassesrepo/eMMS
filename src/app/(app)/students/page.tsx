import { Users } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { getProgress, getAttendanceSummary } from "@/lib/data/progress";
import { StudentsClient } from "./students-client";

export const metadata = { title: "Students" };

export default async function Page() {
  const ctx = await requireContext();
  const threshold = ctx.school.settings.attention_threshold ?? 40;
  const [{ students, analysis }, att] = await Promise.all([getProgress({ threshold }), getAttendanceSummary()]);
  const avg = new Map(analysis.perStudent.map((s) => [s.id, s.avg]));
  const rows = students.map((s) => ({ ...s, avg: avg.get(s.id) ?? null, attendance: att(s.id) }));
  return (
    <>
      <PageHeader title="Students" subtitle={`${students.length} students in Class 6`} icon={<Users className="h-6 w-6" />} />
      <StudentsClient rows={rows} threshold={threshold} />
    </>
  );
}
