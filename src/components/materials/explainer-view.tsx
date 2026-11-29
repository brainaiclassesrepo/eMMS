"use client";
import { Sparkles, Lightbulb, Calculator, PencilLine, Network, CheckCircle2 } from "lucide-react";
import { Figure } from "@/components/figures/figure";
import type { Explainer } from "@/lib/ai/schemas";
import { Editable, setIn } from "./editable";
import { PaperHeader } from "./paper-header";
import { ConceptMap } from "./concept-map";
import { stripStepNumber } from "@/lib/text";

type Verified = { verified?: "ok" | "fixed" | "check" };

function H({ icon: Icon, children }: { icon: typeof Sparkles; children: React.ReactNode }) {
  return <h3 className="mb-3 mt-8 flex items-center gap-2 border-b-2 border-primary/30 pb-1 text-lg font-extrabold text-primary"><Icon className="h-5 w-5" />{children}</h3>;
}

export function ExplainerView({ content, editing, onChange, title }: { content: Explainer; editing: boolean; onChange: (c: Explainer) => void; title: string }) {
  const set = (path: (string | number)[], v: unknown) => onChange(setIn(content, path, v));
  return (
    <div>
      <PaperHeader title={title} blank={false} />
      <div className="mb-6 rounded-2xl bg-primary-soft px-4 py-3 text-lg font-bold">
        🤔 <Editable editing={editing} value={content.hook} onChange={(v) => set(["hook"], v)} />
      </div>

      <H icon={Network}>Big picture</H>
      <ConceptMap center={content.concept_map.center} branches={content.concept_map.branches} />

      {content.sections.map((s, i) => (
        <section key={i} className="break-inside-avoid">
          <H icon={Sparkles}><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-sm text-primary-fg">{i + 1}</span><Editable editing={editing} value={s.heading} onChange={(v) => set(["sections", i, "heading"], v)} /></H>
          <div className={s.figure ? "grid items-start gap-4 md:grid-cols-2 print:grid-cols-2" : ""}>
            <div>
              <ul className="list-disc space-y-1.5 pl-5">{s.points.map((p, j) => <li key={j}><Editable editing={editing} value={p} onChange={(v) => set(["sections", i, "points", j], v)} /></li>)}</ul>
              {s.everyday_example && <p className="mt-3 rounded-xl border border-border bg-card-2 px-3 py-2 text-sm">🏏 <b>In real life:</b> <Editable editing={editing} value={s.everyday_example} onChange={(v) => set(["sections", i, "everyday_example"], v)} /></p>}
            </div>
            {s.figure && <div className="rounded-2xl border border-border p-2"><Figure spec={s.figure} /></div>}
          </div>
        </section>
      ))}

      {content.worked_examples.length > 0 && <H icon={Calculator}>Worked examples</H>}
      <div className="space-y-4">
        {content.worked_examples.map((w, i) => (
          <div key={i} className="break-inside-avoid rounded-2xl border border-border p-4">
            <div className="font-bold">Example {i + 1}. <Editable editing={editing} value={w.problem} onChange={(v) => set(["worked_examples", i, "problem"], v)} /></div>
            <ol className="mt-2 space-y-2">
              {w.steps.map((st, j) => (
                <li key={j} className="flex gap-2">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{j + 1}</span>
                  <div className="flex-1"><Editable editing={editing} value={stripStepNumber(st.text)} onChange={(v) => set(["worked_examples", i, "steps", j, "text"], v)} />{st.figure && <div className="mt-2 max-w-sm"><Figure spec={st.figure} /></div>}</div>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 font-bold">
              Answer: <Editable editing={editing} value={w.answer} onChange={(v) => set(["worked_examples", i, "answer"], v)} />
              {(w as Verified).verified === "ok" && <span className="no-print ml-auto flex items-center gap-1 text-xs font-semibold text-success"><CheckCircle2 className="h-3.5 w-3.5" />checked</span>}
              {(w as Verified).verified === "check" && <span className="no-print ml-auto text-xs font-semibold text-warning">please check</span>}
            </div>
          </div>
        ))}
      </div>

      <H icon={Lightbulb}>Remember this {content.remember.kind}</H>
      <div className="break-inside-avoid rounded-2xl border-2 border-dashed px-5 py-4 text-center text-lg font-bold" style={{ borderColor: "var(--sanskrit)", background: "color-mix(in oklab, var(--sanskrit) 10%, transparent)" }}>
        🎵 <Editable editing={editing} value={content.remember.text} onChange={(v) => set(["remember", "text"], v)} />
      </div>

      <H icon={PencilLine}>Try it yourself</H>
      <ol className="list-decimal space-y-3 pl-5">
        {content.practice.map((p, i) => (
          <li key={i} className="break-inside-avoid">
            <Editable editing={editing} value={p.question} onChange={(v) => set(["practice", i, "question"], v)} />
            {p.figure && <div className="mt-2 max-w-sm"><Figure spec={p.figure} /></div>}
          </li>
        ))}
      </ol>
      <div className="mt-4 break-inside-avoid border-t border-dashed border-border pt-3 text-sm text-muted">
        <b>Answers:</b> {content.practice.map((p, i) => <span key={i} className="mr-3">{i + 1}. <Editable editing={editing} value={p.answer} onChange={(v) => set(["practice", i, "answer"], v)} /></span>)}
      </div>
    </div>
  );
}
