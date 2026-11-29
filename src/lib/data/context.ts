import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CLASS_ID } from "@/lib/config";
import type { Profile, School, Section, Subject } from "@/lib/types";

export type AppContext = {
  profile: Profile;
  school: School;
  sections: Section[];
  subjects: Subject[];
  className: string;
};

/** Loads the signed-in teacher's context once per request. Redirects to /login if signed out. */
export const getAppContext = cache(async (): Promise<AppContext | { notInvited: true; email: string }> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) return { notInvited: true, email: user.email ?? "" };

  const [{ data: school }, { data: cls }, { data: sections }, { data: subjects }] = await Promise.all([
    supabase.from("schools").select("*").eq("id", profile.school_id).single(),
    supabase.from("classes").select("name").eq("id", CLASS_ID).maybeSingle(),
    supabase.from("sections").select("*").eq("class_id", CLASS_ID).order("name"),
    supabase.from("subjects").select("*").eq("class_id", CLASS_ID).order("sort_order"),
  ]);

  return {
    profile: profile as Profile,
    school: school as School,
    sections: (sections ?? []) as Section[],
    subjects: (subjects ?? []) as Subject[],
    className: cls?.name ?? "Class 6",
  };
});

export async function requireContext(): Promise<AppContext> {
  const ctx = await getAppContext();
  if ("notInvited" in ctx) redirect("/login?error=not_invited");
  return ctx;
}
