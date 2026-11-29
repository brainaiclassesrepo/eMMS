import { Settings } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requireContext();
  const supabase = await createClient();
  const isAdmin = ctx.profile.role === "admin";
  const [{ data: teachers }, { data: links }, invitesRes, { data: usage }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role, created_at").order("created_at"),
    supabase.from("teacher_sections").select("teacher_id, section_id"),
    isAdmin ? supabase.from("invites").select("*").is("accepted_at", null).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.rpc("ai_usage_this_month"),
  ]);
  return (
    <>
      <PageHeader title="Settings" subtitle="Teachers, sections, school details and AI usage" icon={<Settings className="h-6 w-6" />} />
      <SettingsClient
        isAdmin={isAdmin}
        teachers={(teachers ?? []).map((t) => ({ ...t, section_ids: (links ?? []).filter((l) => l.teacher_id === t.id).map((l) => l.section_id) }))}
        invites={invitesRes.data ?? []}
        aiUsed={(usage as number) ?? 0}
      />
    </>
  );
}
