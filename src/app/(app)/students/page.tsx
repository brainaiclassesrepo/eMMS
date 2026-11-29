import { Users } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Students" };

export default function Page() {
  return (
    <>
      <PageHeader title="Students" subtitle="Class 6 students by section" icon={<Users className="h-6 w-6" />} />
      <EmptyState icon={<Users className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
