import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { getProgress } from "@/lib/data/progress";
import { getPickerChapters } from "@/lib/data/chapters";
import { MarksOverview } from "./overview";
import { MarksGrid } from "./grid";

export const metadata = { title: "Marks & Progress" };

export default async function Page({ searchParams }: { searchParams: Promise<{ test?: string; subject?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const threshold = ctx.school.settings.attention_threshold ?? 40;
  const [data, chapters] = await Promise.all([getProgress({ subjectId: sp.subject || null, threshold }), getPickerChapters()]);
  const test = sp.test ? data.tests.find((t) => t.id === sp.test) : null;
  if (test) {
    return <MarksGrid key={test.id} test={test} students={data.students} marks={data.marks.filter((m) => m.assessment_id === test.id)} chapters={chapters} threshold={threshold} />;
  }
  return (
    <>
      <PageHeader title="Marks & Progress" subtitle="Tests, marks and how the class is doing" icon={<BarChart3 className="h-6 w-6" />} />
      <MarksOverview subjectId={sp.subject ?? ""} tests={data.tests} marks={data.marks} students={data.students} analysis={data.analysis} chapterNames={data.chapters} pickerChapters={chapters} threshold={threshold} />
    </>
  );
}
