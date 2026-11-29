"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, BookMarked, Key, Sigma, Lightbulb, AlertTriangle, CheckSquare } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SelectionPanel, initialSel, type Sel } from "@/components/create/selection-panel";
import { GenerateOverlay } from "@/components/create/generate-overlay";
import { useGenerate } from "@/components/create/use-generate";
import type { PickerChapter } from "@/lib/data/chapters";

export function CheatSheetForm({ chapters }: { chapters: PickerChapter[] }) {
  const params = useSearchParams();
  const [sel, setSel] = useState<Sel>(() => initialSel(new URLSearchParams(params.toString()), chapters));
  const g = useGenerate();
  const picked = chapters.filter((c) => sel.chapter_ids.includes(c.id));
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3"><CardBody className="pt-5"><SelectionPanel sel={sel} setSel={setSel} chapters={chapters} showWeights={false} /></CardBody></Card>
      <div className="space-y-4 lg:col-span-2">
        <Card className="lg:sticky lg:top-20">
          <CardBody className="space-y-3 pt-5">
            <div className="text-xs font-bold uppercase tracking-wide text-muted">Preview</div>
            <div className="rounded-2xl border border-dashed border-border p-4">
              <div className="font-extrabold">{sel.title || (picked.length ? `Revision: ${picked.map((c) => c.title).join(", ")}` : "Pick chapters")}</div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {[[Key, "Key words & meanings"], [BookMarked, "Definitions"], [Sigma, "Formulas with examples"], [Lightbulb, "Remember-this tricks & mnemonics"], [AlertTriangle, "Common mistakes"], [CheckSquare, "5 quick self-check questions"]].map(([I, t]) => {
                  const Icon = I as typeof Key;
                  return <li key={t as string} className="flex items-center gap-2"><Icon className="h-4 w-4 text-primary" />{t as string}</li>;
                })}
              </ul>
              <p className="mt-3 text-xs text-muted">{picked.length} chapter(s) · {sel.language === "en" ? "English" : sel.language === "hi" ? "Hindi" : "English + Hindi"}</p>
            </div>
            <Button size="lg" className="w-full" disabled={!sel.chapter_ids.length} onClick={() => g.run({ type: "cheat_sheet", selection: sel })}><Sparkles className="h-5 w-5" />Make cheat sheet</Button>
          </CardBody>
        </Card>
      </div>
      <GenerateOverlay open={g.open} stages={g.stages} error={g.error} onClose={g.close} />
    </div>
  );
}
