import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Create" };

export default function Page() {
  return (
    <>
      <PageHeader title="Create" subtitle="Worksheets, exams, cheat sheets and visual explainers" icon={<Sparkles className="h-6 w-6" />} />
      <EmptyState icon={<Sparkles className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
