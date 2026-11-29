"use client";
import { useMemo } from "react";
import Link from "next/link";
import { BookOpen, Scale } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Chip } from "@/components/ui/chip";
import { Label, Input, Field } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { subjectStyle } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import type { PickerChapter } from "@/lib/data/chapters";

export type Sel = {
  subject_id: string;
  chapter_ids: string[];
  topics: string[];
  weights: Record<string, number>;
  section_ids: string[];
  language: "en" | "hi" | "bilingual";
  difficulty: "easy" | "medium" | "hard" | "mixed";
  title?: string;
};

export function initialSel(params: URLSearchParams, chapters: PickerChapter[], fallbackSubject?: string): Sel {
  const chapterIds = (params.get("chapters") ?? "").split(",").filter((id) => chapters.some((c) => c.id === id));
  const subject = params.get("subject") || chapters.find((c) => c.id === chapterIds[0])?.subject_id || fallbackSubject || chapters[0]?.subject_id || "";
  const weights: Record<string, number> = {};
  for (const w of (params.get("weights") ?? "").split(",").filter(Boolean)) {
    const [id, v] = w.split(":");
    if (id && v) weights[id] = Number(v);
  }
  return {
    subject_id: subject,
    chapter_ids: chapterIds,
    topics: (params.get("topics") ?? "").split("|").filter(Boolean),
    weights,
    section_ids: (params.get("sections") ?? "").split(",").filter(Boolean),
    language: (["en", "hi", "bilingual"].includes(params.get("lang") ?? "") ? params.get("lang") : "en") as Sel["language"],
    difficulty: (["easy", "medium", "hard", "mixed"].includes(params.get("difficulty") ?? "") ? params.get("difficulty") : "mixed") as Sel["difficulty"],
    title: params.get("title") ?? undefined,
  };
}

export function SelectionPanel({ sel, setSel, chapters, single, showWeights = true, showSections = true }: {
  sel: Sel; setSel: (s: Sel) => void; chapters: PickerChapter[]; single?: boolean; showWeights?: boolean; showSections?: boolean;
}) {
  const { subjects, sections } = useApp();
  const available = subjects.filter((s) => chapters.some((c) => c.subject_id === s.id));
  const subjectChapters = useMemo(() => chapters.filter((c) => c.subject_id === sel.subject_id), [chapters, sel.subject_id]);
  const picked = subjectChapters.filter((c) => sel.chapter_ids.includes(c.id));
  const weightTotal = picked.reduce((s, c) => s + (sel.weights[c.id] ?? 0), 0);
  const customWeights = weightTotal > 0;

  if (!chapters.length) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-border p-6 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-primary" />
        <p className="mt-2 font-bold">No chapters in the library yet</p>
        <p className="text-sm text-muted">Do this first: add the NCERT books in the Library.</p>
        <Link href="/library" className="mt-3 inline-block font-bold text-primary">Open Library →</Link>
      </div>
    );
  }

  const toggleChapter = (id: string) => {
    const on = sel.chapter_ids.includes(id);
    const next = single ? (on ? [] : [id]) : on ? sel.chapter_ids.filter((x) => x !== id) : [...sel.chapter_ids, id];
    const w = { ...sel.weights };
    if (on) delete w[id];
    setSel({ ...sel, chapter_ids: next, weights: w, topics: sel.topics.filter((t) => chapters.some((c) => next.includes(c.id) && c.topics.includes(t))) });
  };

  return (
    <div className="space-y-5">
      <div>
        <Label>Subject</Label>
        <div className="flex flex-wrap gap-2">
          {available.map((s) => {
            const st = subjectStyle(s.color);
            return (
              <button key={s.id} type="button" onClick={() => setSel({ ...sel, subject_id: s.id, chapter_ids: [], topics: [], weights: {} })}
                className={cn("flex min-h-11 items-center gap-2 rounded-2xl border-2 px-3.5 text-sm font-bold transition-all", sel.subject_id === s.id ? cn(st.border, st.soft, st.text) : "border-border bg-card text-fg/80 hover:bg-bg-soft")}>
                <st.icon className="h-4 w-4" />{s.name}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <Label>{single ? "Chapter" : "Chapters (pick one or more)"}</Label>
        <div className="grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {subjectChapters.map((c) => {
            const on = sel.chapter_ids.includes(c.id);
            return (
              <button key={c.id} type="button" onClick={() => toggleChapter(c.id)} aria-pressed={on}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-2.5 text-left text-sm transition-all", on ? "border-primary bg-primary-soft" : "border-border bg-card hover:bg-bg-soft")}>
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-extrabold", on ? "bg-primary text-primary-fg" : "bg-bg-soft")}>{c.number}</span>
                <span className="min-w-0"><span className="block truncate font-bold">{c.title}</span><span className="block truncate text-xs text-muted">{c.book}</span></span>
              </button>
            );
          })}
        </div>
      </div>

      {picked.some((c) => c.topics.length) && (
        <div>
          <Label>Specific topics (optional)</Label>
          <div className="flex flex-wrap gap-2">
            {picked.flatMap((c) => c.topics.map((t) => (
              <Chip key={c.id + t} selected={sel.topics.includes(t)} onClick={() => setSel({ ...sel, topics: sel.topics.includes(t) ? sel.topics.filter((x) => x !== t) : [...sel.topics, t] })}>{t}</Chip>
            )))}
          </div>
        </div>
      )}

      {showWeights && !single && picked.length > 1 && (
        <div className="rounded-2xl bg-bg-soft p-3">
          <div className="mb-2 flex items-center justify-between">
            <Label className="mb-0 flex items-center gap-1.5"><Scale className="h-4 w-4" />Chapter weightage</Label>
            <button type="button" className="text-xs font-bold text-primary" onClick={() => setSel({ ...sel, weights: customWeights ? {} : Object.fromEntries(picked.map((c) => [c.id, Math.round(100 / picked.length)])) })}>
              {customWeights ? "Split evenly" : "Set weights"}
            </button>
          </div>
          {customWeights ? (
            <div className="space-y-2">
              {picked.map((c) => (
                <div key={c.id} className="flex items-center gap-3 text-sm">
                  <span className="w-24 truncate font-semibold">Ch {c.number}</span>
                  <input type="range" min={0} max={100} step={5} value={sel.weights[c.id] ?? 0} onChange={(e) => setSel({ ...sel, weights: { ...sel.weights, [c.id]: +e.target.value } })} className="flex-1 accent-[var(--primary)]" aria-label={`Weight for chapter ${c.number}`} />
                  <span className="w-12 text-right font-bold">{sel.weights[c.id] ?? 0}%</span>
                </div>
              ))}
              <div className={cn("text-right text-xs font-bold", weightTotal === 100 ? "text-success" : "text-warning")}>Total {weightTotal}%{weightTotal !== 100 && " (will be scaled to 100%)"}</div>
            </div>
          ) : <p className="text-sm text-muted">Split evenly across {picked.length} chapters.</p>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Language</Label>
          <Tabs value={sel.language} onChange={(v) => setSel({ ...sel, language: v })} options={[{ value: "en", label: "English" }, { value: "hi", label: "हिंदी" }, { value: "bilingual", label: "Both" }]} />
        </div>
        <div>
          <Label>Difficulty</Label>
          <Tabs value={sel.difficulty} onChange={(v) => setSel({ ...sel, difficulty: v })} options={[{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }, { value: "mixed", label: "Mixed" }]} />
        </div>
      </div>

      {showSections && (
        <div>
          <Label>For section(s)</Label>
          <div className="flex flex-wrap gap-2">
            {sections.map((s) => <Chip key={s.id} selected={sel.section_ids.includes(s.id)} onClick={() => setSel({ ...sel, section_ids: sel.section_ids.includes(s.id) ? sel.section_ids.filter((x) => x !== s.id) : [...sel.section_ids, s.id] })}>{s.name}</Chip>)}
          </div>
        </div>
      )}
      <Field label="Title (optional)"><Input value={sel.title ?? ""} onChange={(e) => setSel({ ...sel, title: e.target.value })} placeholder="We'll suggest one" /></Field>
    </div>
  );
}
