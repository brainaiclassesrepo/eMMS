import { Presentation } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getPickerChapters } from "@/lib/data/chapters";
import { ExplainerForm } from "./form";

export const metadata = { title: "Visual explainer" };

export default async function Page() {
  const chapters = await getPickerChapters();
  return (
    <>
      <PageHeader title="Visual explainer" subtitle="A picture-rich lesson you can present in class" icon={<Presentation className="h-6 w-6" />} />
      <ExplainerForm chapters={chapters} />
    </>
  );
}
