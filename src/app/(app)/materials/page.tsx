import { FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient } from "@/lib/supabase/server";
import { CLASS_ID } from "@/lib/config";
import { MaterialsList } from "./list";

export const metadata = { title: "My Materials" };

export default async function MaterialsPage() {
  await requireContext();
  const supabase = await createClient();
  const [{ data: materials }, { data: teachers }, { data: chapters }] = await Promise.all([
    supabase.from("materials").select("id, type, title, subject_id, chapter_ids, created_by, created_at, updated_at, version, language").eq("class_id", CLASS_ID).order("updated_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name, email"),
    supabase.from("chapters").select("id, number, title, subject_id"),
  ]);
  return (
    <>
      <PageHeader title="My Materials" subtitle="Everything the Class 6 team has created" icon={<FolderOpen className="h-6 w-6" />} />
      <MaterialsList materials={materials ?? []} teachers={teachers ?? []} chapters={chapters ?? []} />
    </>
  );
}
