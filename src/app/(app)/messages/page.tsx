import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Messages" };

export default function Page() {
  return (
    <>
      <PageHeader title="Messages" subtitle="WhatsApp messages to the class group and parents" icon={<MessageCircle className="h-6 w-6" />} />
      <EmptyState icon={<MessageCircle className="h-9 w-9" />} title="Coming up next" hint="This section is being built." />
    </>
  );
}
