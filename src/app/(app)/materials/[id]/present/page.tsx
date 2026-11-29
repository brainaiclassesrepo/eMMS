import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/lib/data/context";
import { Presenter } from "@/components/materials/presenter";
import type { Explainer } from "@/lib/ai/schemas";

export const metadata = { title: "Present" };

export default async function PresentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireContext();
  const { id } = await params;
  const supabase = await createClient();
  const { data: m } = await supabase.from("materials").select("id, title, type, content").eq("id", id).maybeSingle();
  if (!m || m.type !== "explainer") notFound();
  return <Presenter id={m.id} title={m.title} content={m.content as Explainer} />;
}
