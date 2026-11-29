"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndProfile, requireAdmin, run } from "@/lib/actions/guard";
import { CLASS_ID, SCHOOL_ID } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/server";
import { generateText, meterAI, friendlyAiError } from "@/lib/ai/gemini";
import { TEMPLATES, TEMPLATE_INFO } from "@/lib/messages/templates";

const MsgSchema = z.object({
  template: z.enum(TEMPLATES),
  language: z.enum(["en", "hi", "both"]),
  title: z.string().max(120).optional().nullable(),
  body: z.string().trim().min(1, "Please write a message").max(4000),
  channel: z.enum(["share", "cloud_api"]),
  section_ids: z.array(z.string().uuid()).default([]),
  student_ids: z.array(z.string().uuid()).default([]),
  material_id: z.string().uuid().nullable().optional(),
  scheduled_at: z.string().datetime().nullable().optional(),
});
export type MsgInput = z.input<typeof MsgSchema>;

/** Logs a shared message, or stores it as scheduled. Returns the id (used by direct sending). */
export async function saveMessage(input: MsgInput) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const v = MsgSchema.parse(input);
    const status = v.scheduled_at && new Date(v.scheduled_at) > new Date() ? "scheduled" : v.channel === "share" ? "shared" : "draft";
    const { data, error } = await supabase.from("messages").insert({ ...v, class_id: CLASS_ID, status, sent_by: user.id }).select("id, status").single();
    if (error) throw new Error(error.message);
    revalidatePath("/messages");
    return { id: data.id as string, status: data.status as string };
  });
}

export async function markShared(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    await supabase.from("messages").update({ status: "shared", scheduled_at: null }).eq("id", id);
    revalidatePath("/messages");
  });
}

export async function deleteMessage(id: string) {
  return run(async () => {
    const { supabase } = await getUserAndProfile();
    await supabase.from("messages").delete().eq("id", id);
    revalidatePath("/messages");
  });
}

/** AI drafts a parent message from the teacher's notes. Only the teacher's notes are sent, never student records. */
export async function draftMessage(template: string, language: "en" | "hi" | "both", notes: string) {
  return run(async () => {
    await getUserAndProfile();
    const t = TEMPLATE_INFO[z.enum(TEMPLATES).parse(template)];
    const n = z.string().max(1500).parse(notes);
    const record = await meterAI("message");
    try {
      const lang = language === "en" ? "English" : language === "hi" ? "simple Hindi (Devanagari)" : "English first, then the same message in simple Hindi (Devanagari) after a blank line";
      const { text, usage } = await generateText(
        `Write a short WhatsApp message from the Class 6 teachers of Manav Mangal School to parents.\nType: ${t.label}.\nTeacher's notes: ${n || "(none — keep it general)"}\nLanguage: ${lang}.\nRules: warm and respectful, 40–90 words per language, plain text with a few line breaks, at most 2 emojis, no hashtags, no links, don't invent dates, names or facts that are not in the notes. If a child's or parent's name is needed, write {student} or {parent} exactly. Sign off as "Class 6 team".`,
        "You write clear, polite school messages for Indian parents.",
        { raw: true },
      );
      await record(usage);
      return { text: text.trim() };
    } catch (e) {
      throw friendlyAiError(e);
    }
  });
}

const SetupSchema = z.object({
  phone_number_id: z.string().trim().max(40),
  template: z.string().trim().max(100).regex(/^[a-z0-9_]*$/, "Template name: lowercase letters, numbers and _ only"),
  template_lang: z.string().trim().max(10),
  token: z.string().trim().max(1000).optional(),
  app_secret: z.string().trim().max(200).optional(),
  verify_token: z.string().trim().max(200).optional(),
  enabled: z.boolean(),
});

/** Admin only. Secrets go to a table nobody can read from the browser. Empty secret fields keep the saved value. */
export async function saveWhatsAppSetup(input: z.input<typeof SetupSchema>) {
  return run(async () => {
    const { supabase, user } = await requireAdmin();
    const v = SetupSchema.parse(input);
    const { data: school } = await supabase.from("schools").select("settings").eq("id", SCHOOL_ID).single();
    const { error } = await supabase.from("schools").update({ settings: { ...(school?.settings ?? {}), whatsapp_enabled: v.enabled, whatsapp_phone_number_id: v.phone_number_id || null, whatsapp_template: v.template || null, whatsapp_template_lang: v.template_lang || "en" } }).eq("id", SCHOOL_ID);
    if (error) throw new Error(error.message);
    const patch: Record<string, unknown> = { school_id: SCHOOL_ID, updated_by: user.id, updated_at: new Date().toISOString() };
    if (v.token) patch.whatsapp_token = v.token;
    if (v.app_secret) patch.whatsapp_app_secret = v.app_secret;
    if (v.verify_token) patch.whatsapp_verify_token = v.verify_token;
    const { error: e2 } = await createAdminClient().from("school_secrets").upsert(patch, { onConflict: "school_id" });
    if (e2) throw new Error(e2.message);
    revalidatePath("/messages");
  });
}
