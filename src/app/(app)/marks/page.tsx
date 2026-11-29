import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Marks & Progress" };

export default function Page() {
  return (
    <>
      <PageHeader title="Marks & Progress" subtitle="Tests, marks and analytics" icon={<BarChart3 className="h-6 w-6" />} />
      <EmptyState icon={<BarChart3 className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
