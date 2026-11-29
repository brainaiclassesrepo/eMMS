import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireContext } from "@/lib/data/context";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { CLASS_ID, SCHOOL_ID } from "@/lib/config";
import { TEMPLATES, type TemplateKey } from "@/lib/messages/templates";
import type { Student } from "@/lib/types";
import { MessagesClient, type MsgRow } from "./messages-client";

export const metadata = { title: "Messages" };

export default async function Page({ searchParams }: { searchParams: Promise<{ student?: string; template?: string; setup?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: students }, { data: msgs }] = await Promise.all([
    supabase.from("students").select("*").order("roll_no"),
    supabase.from("messages").select("id, template, title, body, channel, status, delivery, scheduled_at, created_at, student_ids, section_ids, sent_by").eq("class_id", CLASS_ID).order("created_at", { ascending: false }).limit(60),
  ]);
  const s = ctx.school.settings;
  const isAdmin = ctx.profile.role === "admin";
  // Only whether secrets exist is shown, never the values.
  const { data: sec } = isAdmin ? await createAdminClient().from("school_secrets").select("whatsapp_token, whatsapp_app_secret, whatsapp_verify_token").eq("school_id", SCHOOL_ID).maybeSingle() : { data: null };
  const cloudEnabled = !!s.whatsapp_enabled && !!s.whatsapp_phone_number_id && !!s.whatsapp_template;
  const tpl = TEMPLATES.includes(sp.template as TemplateKey) ? (sp.template as TemplateKey) : sp.student ? "free_text" : "homework";
  return (
    <>
      <PageHeader title="Messages" subtitle="WhatsApp notes to parents and the class group" icon={<MessageCircle className="h-6 w-6" />} />
      <MessagesClient
        students={(students ?? []) as Student[]} messages={(msgs ?? []) as MsgRow[]} cloudEnabled={cloudEnabled} isAdmin={isAdmin}
        initialTemplate={tpl} initialStudentIds={sp.student ? [sp.student] : []} showSetup={sp.setup === "1"}
        setup={{ enabled: !!s.whatsapp_enabled, phone_number_id: s.whatsapp_phone_number_id ?? "", template: s.whatsapp_template ?? "", template_lang: s.whatsapp_template_lang ?? "en", hasToken: !!sec?.whatsapp_token, hasAppSecret: !!sec?.whatsapp_app_secret, hasVerify: !!sec?.whatsapp_verify_token }}
        siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""}
      />
    </>
  );
}
