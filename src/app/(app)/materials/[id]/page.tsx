import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/lib/data/context";
import { MaterialView } from "@/components/materials/material-view";
import type { Material } from "@/lib/types";

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  await requireContext();
  const { id } = await params;
  const supabase = await createClient();
  const { data: m } = await supabase.from("materials").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  const [{ data: versions }, { data: chapters }, { data: author }, { data: linked }] = await Promise.all([
    supabase.from("material_versions").select("version, title, note, created_at").eq("material_id", id).order("version", { ascending: false }),
    supabase.from("chapters").select("id, number, title").in("id", m.chapter_ids.length ? m.chapter_ids : ["00000000-0000-0000-0000-000000000000"]),
    m.created_by ? supabase.from("profiles").select("full_name, email").eq("id", m.created_by).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("assessments").select("id, name").eq("material_id", id).maybeSingle(),
  ]);
  return (
    <MaterialView
      key={m.version}
      material={m as Material}
      versions={versions ?? []}
      chapters={(chapters ?? []).sort((a, b) => a.number - b.number)}
      author={author?.full_name ?? author?.email ?? null}
      linkedAssessment={linked ?? null}
    />
  );
}
