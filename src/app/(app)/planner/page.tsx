import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient } from "@/lib/supabase/server";
import { getPickerChapters } from "@/lib/data/chapters";
import { CLASS_ID } from "@/lib/config";
import { todayISO } from "@/lib/utils";
import { PlannerClient, type Plan } from "./planner-client";

export const metadata = { title: "Planner" };

/** Monday of the school week for d (Mon–Sat) (dates as YYYY-MM-DD, UTC-safe). */
function monday(d: string) {
  const t = new Date(d + "T00:00:00Z");
  if (t.getUTCDay() === 0) return new Date(t.getTime() + 864e5).toISOString().slice(0, 10); // Sunday: show the coming week
  const day = (t.getUTCDay() + 6) % 7;
  return new Date(t.getTime() - day * 864e5).toISOString().slice(0, 10);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requireContext();
  const sp = await searchParams;
  const start = monday(/^\d{4}-\d{2}-\d{2}$/.test(sp.week ?? "") ? sp.week! : todayISO());
  const end = new Date(new Date(start + "T00:00:00Z").getTime() + 6 * 864e5).toISOString().slice(0, 10);
  const supabase = await createClient();
  const [{ data: plans }, { data: tests }, { data: materials }, chapters] = await Promise.all([
    supabase.from("lesson_plans").select("*").eq("class_id", CLASS_ID).gte("date", start).lte("date", end).order("created_at"),
    supabase.from("assessments").select("id, name, date, subject_id").eq("class_id", CLASS_ID).gte("date", start).lte("date", end),
    supabase.from("materials").select("id, title, type, chapter_ids, subject_id").eq("class_id", CLASS_ID).order("updated_at", { ascending: false }).limit(200),
    getPickerChapters(),
  ]);
  return (
    <>
      <PageHeader title="Planner" subtitle="What to teach each day, with materials ready" icon={<CalendarDays className="h-6 w-6" />} />
      <PlannerClient key={start} weekStart={start} plans={(plans ?? []) as Plan[]} tests={tests ?? []} materials={materials ?? []} chapters={chapters} />
    </>
  );
}
