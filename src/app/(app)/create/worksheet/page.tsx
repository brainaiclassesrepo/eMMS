import { ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getPickerChapters } from "@/lib/data/chapters";
import { WorksheetForm } from "./form";

export const metadata = { title: "Worksheet" };

export default async function Page({ searchParams }: { searchParams: Promise<{ remedial?: string }> }) {
  const chapters = await getPickerChapters();
  const sp = await searchParams;
  return (
    <>
      <PageHeader title={sp.remedial ? "Remedial worksheet" : "Worksheet"} subtitle="Pick chapters, choose question types, and get a two-level answer key" icon={<ClipboardList className="h-6 w-6" />} />
      <WorksheetForm chapters={chapters} />
    </>
  );
}
