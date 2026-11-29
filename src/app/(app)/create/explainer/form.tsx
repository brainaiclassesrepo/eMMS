"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, Network, Image as ImageIcon, Calculator, Music, PencilLine, Presentation } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SelectionPanel, initialSel, type Sel } from "@/components/create/selection-panel";
import { GenerateOverlay } from "@/components/create/generate-overlay";
import { useGenerate } from "@/components/create/use-generate";
import type { PickerChapter } from "@/lib/data/chapters";

const PARTS: [typeof Network, string][] = [
  [Network, "Concept map of the chapter"],
  [ImageIcon, "Step-by-step explanations with labelled figures"],
  [Calculator, "Worked examples, answers checked"],
  [Music, "A rhyme or trick to remember"],
  [PencilLine, "Practice questions with answers"],
  [Presentation, "Present mode for the classroom screen"],
];

export function ExplainerForm({ chapters }: { chapters: PickerChapter[] }) {
  const params = useSearchParams();
  const [sel, setSel] = useState<Sel>(() => {
    const s = initialSel(new URLSearchParams(params.toString()), chapters);
    return { ...s, chapter_ids: s.chapter_ids.slice(0, 1) };
  });
  const g = useGenerate();
  const ch = chapters.find((c) => c.id === sel.chapter_ids[0]);
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3"><CardBody className="pt-5"><SelectionPanel sel={sel} setSel={setSel} chapters={chapters} single showSections={false} /></CardBody></Card>
      <div className="space-y-4 lg:col-span-2">
        <Card className="lg:sticky lg:top-20">
          <CardBody className="space-y-3 pt-5">
            <div className="text-xs font-bold uppercase tracking-wide text-muted">Preview</div>
            <div className="rounded-2xl border border-dashed border-border p-4">
              <div className="font-extrabold">{sel.title || (ch ? `Let's learn: ${ch.title}` : "Pick a chapter")}</div>
              {sel.topics.length > 0 && <p className="mt-1 text-xs text-muted">Focus: {sel.topics.join(", ")}</p>}
              <ul className="mt-3 space-y-1.5 text-sm">
                {PARTS.map(([Icon, t]) => <li key={t} className="flex items-center gap-2"><Icon className="h-4 w-4 text-primary" />{t}</li>)}
              </ul>
            </div>
            <Button size="lg" className="w-full" disabled={!ch} onClick={() => g.run({ type: "explainer", selection: sel })}><Sparkles className="h-5 w-5" />Make explainer</Button>
          </CardBody>
        </Card>
      </div>
      <GenerateOverlay open={g.open} stages={g.stages} error={g.error} onClose={g.close} />
    </div>
  );
}
