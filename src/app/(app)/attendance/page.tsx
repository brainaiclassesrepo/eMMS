import { CalendarCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Attendance" };

export default function Page() {
  return (
    <>
      <PageHeader title="Attendance" subtitle="Daily present / absent" icon={<CalendarCheck className="h-6 w-6" />} />
      <EmptyState icon={<CalendarCheck className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
