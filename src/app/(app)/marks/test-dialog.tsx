"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { todayISO } from "@/lib/utils";
import type { Assessment } from "@/lib/types";
import type { PickerChapter } from "@/lib/data/chapters";
import { saveTest } from "./actions";

const TYPES = [["class_test", "Class test"], ["unit_test", "Unit test"], ["periodic_test", "Periodic test"], ["half_yearly", "Half-yearly"], ["annual", "Annual"], ["worksheet", "Worksheet"], ["other", "Other"]];

export function TestDialog({ open, onClose, test, chapters, defaultSubject }: { open: boolean; onClose: () => void; test?: Assessment | null; chapters: PickerChapter[]; defaultSubject?: string }) {
  const { subjects, sections } = useApp();
  const [f, setF] = useState(() => ({
    name: test?.name ?? "", type: test?.type ?? "class_test", date: test?.date ?? todayISO(), max_marks: String(test?.max_marks ?? 20),
    subject_id: test?.subject_id ?? defaultSubject ?? subjects[0]?.id ?? "", section_ids: test?.section_ids ?? sections.map((s) => s.id),
    weights: Object.fromEntries((test?.chapter_weights ?? []).map((c) => [c.chapter_id, c.weight])) as Record<string, number>,
  }));
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const subjChapters = chapters.filter((c) => c.subject_id === f.subject_id);
  const picked = Object.keys(f.weights).filter((id) => subjChapters.some((c) => c.id === id));
  const toggleCh = (id: string) => setF((x) => {
    const w = { ...x.weights };
    if (id in w) delete w[id]; else w[id] = 0;
    const ids = Object.keys(w); for (const k of ids) w[k] = Math.round(100 / ids.length);
    return { ...x, weights: w };
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveTest({
        id: test?.id, name: f.name, type: f.type as "class_test", date: f.date, max_marks: Number(f.max_marks), subject_id: f.subject_id || null,
        section_ids: f.section_ids, chapter_weights: picked.map((id) => ({ chapter_id: id, weight: f.weights[id] })),
      });
      if (!r.ok || !r.data) return toast(r.ok ? "Could not save" : r.error, "error");
      onClose();
      if (!test) router.push(`/marks?test=${r.data.id}`); else router.refresh();
    });
  }
  return (
    <Dialog open={open} onClose={onClose} title={test ? "Edit test" : "New test"}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Test name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Maths Class Test 3" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Subject"><Select value={f.subject_id} onChange={(e) => setF({ ...f, subject_id: e.target.value, weights: {} })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Max marks"><Input type="number" min={1} required value={f.max_marks} onChange={(e) => setF({ ...f, max_marks: e.target.value })} /></Field>
        </div>
        <Field label="Sections"><div className="flex gap-2">{sections.map((s) => <Chip key={s.id} selected={f.section_ids.includes(s.id)} onClick={() => setF({ ...f, section_ids: f.section_ids.includes(s.id) ? f.section_ids.filter((x) => x !== s.id) : [...f.section_ids, s.id] })}>{s.name}</Chip>)}</div></Field>
        <Field label="Chapters covered" hint="Lets the app show chapter-wise strengths and weak areas">
          {subjChapters.length ? (
            <div className="max-h-44 space-y-1 overflow-auto">{subjChapters.map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <Chip selected={c.id in f.weights} onClick={() => toggleCh(c.id)} className="flex-1 justify-start text-left">Ch {c.number} {c.title}</Chip>
                {c.id in f.weights && picked.length > 1 && <Input type="number" min={0} max={100} value={f.weights[c.id]} onChange={(e) => setF({ ...f, weights: { ...f.weights, [c.id]: Number(e.target.value) } })} className="w-20" aria-label="Weight %" />}
              </div>
            ))}</div>
          ) : <p className="text-sm text-muted">No textbook chapters for this subject in the Library yet.</p>}
        </Field>
        <Button type="submit" loading={pending} className="w-full">{test ? "Save" : "Create and enter marks"}</Button>
      </form>
    </Dialog>
  );
}
