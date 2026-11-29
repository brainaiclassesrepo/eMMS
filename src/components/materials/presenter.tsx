"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from "lucide-react";
import { Figure } from "@/components/figures/figure";
import type { Explainer } from "@/lib/ai/schemas";
import { ConceptMap } from "./concept-map";
import { stripStepNumber } from "@/lib/text";

type Slide = { steps: number; render: (step: number) => React.ReactNode };

const Big = ({ children }: { children: React.ReactNode }) => <h2 className="mb-6 text-4xl font-extrabold text-primary md:text-5xl">{children}</h2>;
const fade = (show: boolean) => (show ? "opacity-100 translate-y-0" : "pointer-events-none opacity-0 translate-y-2") + " transition-all duration-300";

function buildSlides(title: string, c: Explainer): Slide[] {
  const s: Slide[] = [];
  s.push({ steps: 1, render: (st) => (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="text-6xl">📐</div>
      <h1 className="mt-4 text-5xl font-extrabold md:text-6xl">{title}</h1>
      <p className={"mt-8 max-w-3xl rounded-3xl bg-primary-soft px-8 py-5 text-3xl font-bold " + fade(st >= 1)}>🤔 {c.hook}</p>
    </div>
  ) });
  s.push({ steps: 0, render: () => (<><Big>The big picture</Big><ConceptMap center={c.concept_map.center} branches={c.concept_map.branches} big /></>) });
  c.sections.forEach((sec, i) => {
    const extra = sec.everyday_example ? 1 : 0;
    s.push({ steps: Math.max(0, sec.points.length - 1) + extra, render: (st) => (
      <>
        <Big><span className="mr-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary align-middle text-2xl text-primary-fg">{i + 1}</span>{sec.heading}</Big>
        <div className={sec.figure ? "grid items-center gap-8 md:grid-cols-2" : ""}>
          <ul className="space-y-4 text-3xl leading-snug">
            {sec.points.map((p, j) => <li key={j} className={"flex gap-3 " + fade(j <= st)}><span className="text-primary">●</span><span>{p}</span></li>)}
          </ul>
          {sec.figure && <div className="rounded-3xl border border-border p-4"><Figure spec={sec.figure} big /></div>}
        </div>
        {sec.everyday_example && <p className={"mt-8 rounded-2xl border-2 border-border px-5 py-3 text-2xl " + fade(st >= sec.points.length)}>🏏 <b>In real life:</b> {sec.everyday_example}</p>}
      </>
    ) });
  });
  c.worked_examples.forEach((w, i) => {
    s.push({ steps: w.steps.length + 1, render: (st) => {
      const fig = [...w.steps.slice(0, st)].reverse().find((x) => x.figure)?.figure;
      return (
        <>
          <Big>Example {i + 1}</Big>
          <p className="mb-6 text-3xl font-bold">{w.problem}</p>
          <div className={fig ? "grid items-start gap-8 md:grid-cols-2" : ""}>
            <ol className="space-y-3 text-2xl md:text-3xl">
              {w.steps.map((x, j) => (
                <li key={j} className={"flex gap-3 " + fade(j < st)}>
                  <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary">{j + 1}</span><span>{stripStepNumber(x.text)}</span>
                </li>
              ))}
            </ol>
            {fig && <div className="rounded-3xl border border-border p-4"><Figure spec={fig} big /></div>}
          </div>
          <div className={"mt-6 inline-block rounded-2xl bg-success/15 px-6 py-3 text-3xl font-extrabold text-success " + fade(st > w.steps.length)}>✓ {w.answer}</div>
        </>
      );
    } });
  });
  s.push({ steps: 0, render: () => (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <Big>Remember this {c.remember.kind}!</Big>
      <p className="max-w-4xl whitespace-pre-line rounded-3xl border-4 border-dashed px-10 py-8 text-4xl font-bold leading-relaxed" style={{ borderColor: "var(--sanskrit)", background: "color-mix(in oklab, var(--sanskrit) 10%, transparent)" }}>🎵 {c.remember.text}</p>
    </div>
  ) });
  c.practice.forEach((p, i) => {
    s.push({ steps: 1, render: (st) => (
      <>
        <Big>Your turn! ({i + 1}/{c.practice.length})</Big>
        <p className="text-4xl font-bold leading-snug">{p.question}</p>
        {p.figure && <div className="mt-6 max-w-xl rounded-3xl border border-border p-4"><Figure spec={p.figure} big /></div>}
        <div className={"mt-8 inline-block rounded-2xl bg-success/15 px-6 py-3 text-3xl font-extrabold text-success " + fade(st >= 1)}>Answer: {p.answer}</div>
      </>
    ) });
  });
  s.push({ steps: 0, render: () => <div className="flex h-full flex-col items-center justify-center text-center"><div className="text-7xl">🌟</div><h2 className="mt-4 text-5xl font-extrabold">Great work, Class 6!</h2></div> });
  return s;
}

export function Presenter({ id, title, content }: { id: string; title: string; content: Explainer }) {
  const slides = useMemo(() => buildSlides(title, content), [title, content]);
  const [i, setI] = useState(0);
  const [step, setStep] = useState(0);
  const [full, setFull] = useState(false);
  const cur = slides[i];

  const next = useCallback(() => {
    if (step < cur.steps) setStep(step + 1);
    else if (i < slides.length - 1) { setI(i + 1); setStep(0); }
  }, [step, cur, i, slides.length]);
  const prev = useCallback(() => {
    if (step > 0) setStep(step - 1);
    else if (i > 0) { setI(i - 1); setStep(slides[i - 1].steps); }
  }, [step, i, slides]);
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === "Home") { setI(0); setStep(0); }
      else if (e.key === "f") toggleFull();
    };
    const onFs = () => setFull(!!document.fullscreenElement);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs); };
  }, [next, prev]);

  return (
    <div className="paper-light fixed inset-0 flex select-none flex-col bg-white [color-scheme:light]">
      <div className="flex items-center gap-3 px-4 py-2 text-sm text-muted">
        <Link href={`/materials/${id}`} className="flex items-center gap-1 rounded-lg px-2 py-1 font-semibold hover:bg-bg-soft"><X className="h-4 w-4" />Exit</Link>
        <span className="truncate font-semibold">{title}</span>
        <span className="ml-auto tabular-nums">{i + 1} / {slides.length}</span>
        <button onClick={toggleFull} className="rounded-lg p-1.5 hover:bg-bg-soft" aria-label="Full screen">{full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</button>
      </div>
      <div className="relative flex-1 overflow-auto" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) prev(); else next(); }}>
        <div key={i} className="mx-auto h-full max-w-6xl animate-[fadein_.25s_ease] px-8 py-6 md:px-14">{cur.render(step)}</div>
      </div>
      <div className="flex items-center gap-3 px-4 pb-3">
        <button onClick={prev} className="rounded-full border border-border p-2 hover:bg-bg-soft" aria-label="Back"><ChevronLeft className="h-6 w-6" /></button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-soft"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((i + 1) / slides.length) * 100}%` }} /></div>
        <button onClick={next} className="rounded-full bg-primary p-2 text-primary-fg" aria-label="Next"><ChevronRight className="h-6 w-6" /></button>
      </div>
    </div>
  );
}
