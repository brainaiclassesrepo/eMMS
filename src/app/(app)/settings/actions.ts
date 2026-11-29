"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin, getUserAndProfile, run } from "@/lib/actions/guard";
import { CLASS_ID } from "@/lib/config";

const inviteSchema = z.object({
  email: z.string().email(),
  full_name: z.string().max(80).optional(),
  role: z.enum(["admin", "teacher"]),
  section_ids: z.array(z.string().uuid()),
});

export async function inviteTeacher(input: z.infer<typeof inviteSchema>) {
  return run(async () => {
    const { supabase, profile } = await requireAdmin();
    const v = inviteSchema.parse(input);
    const email = v.email.trim().toLowerCase();
    const { error } = await supabase.from("invites").upsert(
      { school_id: profile.school_id, email, full_name: v.full_name || null, role: v.role, section_ids: v.section_ids, invited_by: profile.id },
      { onConflict: "school_id,email" }
    );
    if (error) throw new Error(error.message);
    // Send a friendly invite email. If the user already exists this fails harmlessly; they can just sign in.
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const admin = createAdminClient();
    const { error: mailErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/auth/callback`, data: { full_name: v.full_name } });
    revalidatePath("/settings");
    return { emailed: !mailErr };
  });
}

export async function revokeInvite(id: string) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("invites").delete().eq("id", id).is("accepted_at", null);
    if (error) throw new Error(error.message);
    revalidatePath("/settings");
  });
}

export async function updateTeacher(id: string, patch: { role?: "admin" | "teacher"; section_ids?: string[] }) {
  return run(async () => {
    const { supabase, profile } = await requireAdmin();
    if (patch.role) {
      if (id === profile.id && patch.role !== "admin") throw new Error("You can't remove your own admin role.");
      const { error } = await supabase.from("profiles").update({ role: patch.role }).eq("id", id);
      if (error) throw new Error(error.message);
    }
    if (patch.section_ids) {
      await supabase.from("teacher_sections").delete().eq("teacher_id", id);
      if (patch.section_ids.length)
        await supabase.from("teacher_sections").insert(patch.section_ids.map((s) => ({ teacher_id: id, section_id: s })));
    }
    revalidatePath("/settings");
  });
}

export async function removeTeacher(id: string) {
  return run(async () => {
    const { profile } = await requireAdmin();
    if (id === profile.id) throw new Error("You can't remove yourself.");
    const admin = createAdminClient();
    const { data: target } = await admin.from("profiles").select("school_id, email").eq("id", id).single();
    if (!target || target.school_id !== profile.school_id) throw new Error("Teacher not found.");
    await admin.from("invites").delete().eq("school_id", profile.school_id).eq("email", target.email);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error(error.message);
    revalidatePath("/settings");
  });
}

export async function addSection(name: string) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const clean = name.trim().toUpperCase();
    if (!/^6[A-Z]$/.test(clean)) throw new Error("Use a name like 6C.");
    const { error } = await supabase.from("sections").insert({ class_id: CLASS_ID, name: clean });
    if (error) throw new Error(error.code === "23505" ? "That section already exists." : error.message);
    revalidatePath("/", "layout");
  });
}

export async function deleteSection(id: string) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const { count } = await supabase.from("students").select("id", { count: "exact", head: true }).eq("section_id", id);
    if (count) throw new Error("Move or delete the students in this section first.");
    const { error } = await supabase.from("sections").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
  });
}

const schoolSchema = z.object({
  name: z.string().min(2).max(120),
  board: z.string().max(60),
  academic_year: z.string().max(20),
  website: z.string().max(200).optional().nullable(),
  logo_url: z.string().max(500).optional().nullable(),
  ai_monthly_limit: z.number().int().min(0).max(100000),
  attention_threshold: z.number().min(0).max(100),
  whatsapp_enabled: z.boolean(),
  whatsapp_phone_number_id: z.string().max(40).optional().nullable(),
});

export async function updateSchool(input: z.infer<typeof schoolSchema>) {
  return run(async () => {
    const { supabase, profile } = await requireAdmin();
    const v = schoolSchema.parse(input);
    const { data: cur } = await supabase.from("schools").select("settings").eq("id", profile.school_id).single();
    const { error } = await supabase
      .from("schools")
      .update({
        name: v.name, board: v.board, academic_year: v.academic_year, website: v.website || null, logo_url: v.logo_url || null,
        settings: { ...(cur?.settings ?? {}), ai_monthly_limit: v.ai_monthly_limit, attention_threshold: v.attention_threshold,
          whatsapp_enabled: v.whatsapp_enabled, whatsapp_phone_number_id: v.whatsapp_phone_number_id || null },
      })
      .eq("id", profile.school_id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
  });
}

export async function updateMyProfile(input: { full_name: string; language: "en" | "hi" }) {
  return run(async () => {
    const { supabase, user } = await getUserAndProfile();
    const { error } = await supabase.from("profiles").update({ full_name: input.full_name.slice(0, 80), language: input.language }).eq("id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
  });
}
