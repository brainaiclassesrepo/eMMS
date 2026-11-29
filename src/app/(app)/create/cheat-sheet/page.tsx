import { NotebookPen } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getPickerChapters } from "@/lib/data/chapters";
import { CheatSheetForm } from "./form";

export const metadata = { title: "Cheat sheet" };

export default async function Page() {
  const chapters = await getPickerChapters();
  return (
    <>
      <PageHeader title="Cheat sheet" subtitle="One or two pages of revision per chapter" icon={<NotebookPen className="h-6 w-6" />} />
      <CheatSheetForm chapters={chapters} />
    </>
  );
}
