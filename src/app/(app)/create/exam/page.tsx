import { GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getPickerChapters } from "@/lib/data/chapters";
import { ExamForm } from "./form";

export const metadata = { title: "Exam paper" };

export default async function Page() {
  const chapters = await getPickerChapters();
  return (
    <>
      <PageHeader title="Exam paper" subtitle="Build the blueprint first, then generate a CBSE-pattern paper" icon={<GraduationCap className="h-6 w-6" />} />
      <ExamForm chapters={chapters} />
    </>
  );
}
