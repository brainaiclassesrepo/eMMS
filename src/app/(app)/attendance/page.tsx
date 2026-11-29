import { CalendarCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/utils";
import { AttendanceClient } from "./attendance-client";
import type { Student } from "@/lib/types";

export const metadata = { title: "Attendance" };

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireContext();
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayISO();
  const supabase = await createClient();
  const from = new Date(new Date(date).getTime() - 13 * 864e5).toISOString().slice(0, 10);
  const [{ data: students }, { data: today }, { data: recent }] = await Promise.all([
    supabase.from("students").select("*").order("roll_no"),
    supabase.from("attendance").select("student_id, status").eq("date", date),
    supabase.from("attendance").select("date, status").gte("date", from).lte("date", date),
  ]);
  const days = new Map<string, { p: number; n: number }>();
  for (const r of recent ?? []) { const d = days.get(r.date) ?? { p: 0, n: 0 }; d.n++; if (r.status !== "absent") d.p++; days.set(r.date, d); }
  return (
    <>
      <PageHeader title="Attendance" subtitle="Tap a student to mark absent" icon={<CalendarCheck className="h-6 w-6" />} />
      <AttendanceClient key={date} date={date} students={(students ?? []) as Student[]} marked={Object.fromEntries((today ?? []).map((r) => [r.student_id, r.status]))}
        history={[...days.entries()].sort().map(([d, v]) => ({ date: d, pct: Math.round((v.p / v.n) * 100) }))} />
    </>
  );
}
