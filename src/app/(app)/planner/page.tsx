import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Planner" };

export default function Page() {
  return (
    <>
      <PageHeader title="Planner" subtitle="Chapters and topics by day" icon={<CalendarDays className="h-6 w-6" />} />
      <EmptyState icon={<CalendarDays className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
