"use client";
import { Key, BookMarked, Sigma, Lightbulb, AlertTriangle, CheckSquare, Star } from "lucide-react";
import { Figure } from "@/components/figures/figure";
import type { CheatSheet } from "@/lib/ai/schemas";
import { Editable, setIn } from "./editable";

type P = { content: CheatSheet; editing: boolean; onChange: (c: CheatSheet) => void };

function Box({ icon: Icon, title, tone, children }: { icon: typeof Key; title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid rounded-2xl border-2 p-3" style={{ borderColor: `color-mix(in oklab, ${tone} 35%, transparent)`, background: `color-mix(in oklab, ${tone} 6%, transparent)` }}>
      <h4 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide" style={{ color: tone }}><Icon className="h-4 w-4" />{title}</h4>
      {children}
    </section>
  );
}

export function CheatSheetView({ content, editing, onChange }: P) {
  const set = (path: (string | number)[], v: unknown) => onChange(setIn(content, path, v));
  return (
    <div className="space-y-6">
      {content.chapters.map((ch, ci) => (
        <div key={ci} className="space-y-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm text-primary-fg">{ch.chapter_number}</span>
            <Editable editing={editing} value={ch.chapter_title} onChange={(v) => set(["chapters", ci, "chapter_title"], v)} />
          </h3>
          <div className="columns-1 gap-3 space-y-3 md:columns-2 print:columns-2">
            {ch.key_words.length > 0 && (
              <Box icon={Key} title="Key words" tone="var(--maths)">
                <ul className="space-y-1 text-sm">{ch.key_words.map((k, i) => (
                  <li key={i}><b><Editable editing={editing} value={k.word} onChange={(v) => set(["chapters", ci, "key_words", i, "word"], v)} /></b>{!editing && " – "}<Editable editing={editing} value={k.meaning} onChange={(v) => set(["chapters", ci, "key_words", i, "meaning"], v)} /></li>
                ))}</ul>
              </Box>
            )}
            {ch.definitions.length > 0 && (
              <Box icon={BookMarked} title="Definitions" tone="var(--english)">
                <ul className="space-y-1.5 text-sm">{ch.definitions.map((d, i) => (
                  <li key={i}><b><Editable editing={editing} value={d.term} onChange={(v) => set(["chapters", ci, "definitions", i, "term"], v)} />:</b> <Editable editing={editing} value={d.definition} onChange={(v) => set(["chapters", ci, "definitions", i, "definition"], v)} /></li>
                ))}</ul>
              </Box>
            )}
            {ch.formulas.length > 0 && (
              <Box icon={Sigma} title="Formulas" tone="var(--science)">
                <ul className="space-y-2 text-sm">{ch.formulas.map((f, i) => (
                  <li key={i}>
                    <div className="font-semibold"><Editable editing={editing} value={f.name} onChange={(v) => set(["chapters", ci, "formulas", i, "name"], v)} /></div>
                    <div className="my-0.5 rounded-lg bg-card px-2 py-1 font-mono text-[15px] font-bold"><Editable editing={editing} value={f.formula} onChange={(v) => set(["chapters", ci, "formulas", i, "formula"], v)} /></div>
                    {f.example && <div className="text-xs text-muted">e.g. <Editable editing={editing} value={f.example} onChange={(v) => set(["chapters", ci, "formulas", i, "example"], v)} /></div>}
                  </li>
                ))}</ul>
              </Box>
            )}
            {ch.figure && <div className="break-inside-avoid rounded-2xl border border-border p-2"><Figure spec={ch.figure} /></div>}
            <Box icon={Star} title="Important points" tone="var(--hindi)">
              <ul className="list-disc space-y-1 pl-5 text-sm">{ch.important_points.map((p, i) => <li key={i}><Editable editing={editing} value={p} onChange={(v) => set(["chapters", ci, "important_points", i], v)} /></li>)}</ul>
            </Box>
            {ch.remember_tricks.length > 0 && (
              <Box icon={Lightbulb} title="Remember this!" tone="var(--sanskrit)">
                <ul className="space-y-1.5 text-sm">{ch.remember_tricks.map((p, i) => <li key={i} className="rounded-lg bg-card px-2 py-1 font-semibold">💡 <Editable editing={editing} value={p} onChange={(v) => set(["chapters", ci, "remember_tricks", i], v)} /></li>)}</ul>
              </Box>
            )}
            {ch.common_mistakes.length > 0 && (
              <Box icon={AlertTriangle} title="Common mistakes" tone="var(--danger)">
                <ul className="space-y-1 text-sm">{ch.common_mistakes.map((p, i) => <li key={i}>✗ <Editable editing={editing} value={p} onChange={(v) => set(["chapters", ci, "common_mistakes", i], v)} /></li>)}</ul>
              </Box>
            )}
          </div>
        </div>
      ))}
      <Box icon={CheckSquare} title="Quick self-check" tone="var(--accent)">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {content.self_check.map((q, i) => (
            <li key={i}><Editable editing={editing} value={q.question} onChange={(v) => set(["self_check", i, "question"], v)} />
              <span className="ml-1 text-xs text-muted">(Ans: <Editable editing={editing} value={q.answer} onChange={(v) => set(["self_check", i, "answer"], v)} />)</span></li>
          ))}
        </ol>
      </Box>
    </div>
  );
}
