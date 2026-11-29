import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getUserAndProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) throw new Error("You are not a member of this school.");
  return { supabase, user, profile };
}

export async function requireAdmin() {
  const ctx = await getUserAndProfile();
  if (ctx.profile.role !== "admin") throw new Error("Only the class coordinator can do this.");
  return ctx;
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
