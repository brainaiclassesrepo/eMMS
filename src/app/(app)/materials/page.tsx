import { FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "My Materials" };

export default function Page() {
  return (
    <>
      <PageHeader title="My Materials" subtitle="Everything you and your colleagues have made" icon={<FolderOpen className="h-6 w-6" />} />
      <EmptyState icon={<FolderOpen className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
