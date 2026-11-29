"use client";
import type { Explainer } from "@/lib/ai/schemas";

export function ExplainerView({ content, title }: { content: Explainer; editing: boolean; onChange: (c: Explainer) => void; title: string }) {
  return <div><h2 className="text-xl font-bold">{title}</h2><p>{content.hook}</p></div>;
}
