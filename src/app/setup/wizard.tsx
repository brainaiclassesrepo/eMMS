"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, Check, Globe, Loader2, School, Search, Sparkles, Upload, AlertCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { useApp } from "@/components/app-context";
import { Logo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { BuildProgress } from "@/components/library/build-progress";
import { subjectStyle } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { saveBasics, completeSetup } from "./actions";

type NcertBook = { ncertSubject: string; subjectCode: string | null; title: string; code: string; chapters: number; medium: string; coverUrl: string; pageUrl: string; recommended: boolean; alreadyAdded: boolean };
type SchoolList = { found: false; reason: string; searched?: string } | { found: true; url: string; books: { subject: string; title: string; publisher: string; isNcert: boolean }[] };

export function SetupWizard() {
  const { school, className, subjects } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [basics, setBasics] = useState({ name: school.name, className, board: school.board, academic_year: school.academic_year, website: school.website ?? "" });
  const [busy, setBusy] = useState(false);
  const [ncert, setNcert] = useState<NcertBook[]>([]);
  const [schoolList, setSchoolList] = useState<SchoolList | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [bookIds, setBookIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setError(null);
    const r = await saveBasics(basics);
    if (!r.ok) { setBusy(false); return toast(r.error, "error"); }
    setStep(1);
    try {
      const res = await fetch("/api/kb/discover", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ schoolUrl: basics.website }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setNcert(j.ncert);
      setSchoolList(j.school);
      setPicked(new Set((j.ncert as NcertBook[]).filter((b) => b.recommended && !b.alreadyAdded).map((b) => b.code)));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function build() {
    setBusy(true);
    const res = await fetch("/api/kb/books", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codes: [...picked] }) });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) return toast(j.error, "error");
    setBookIds(j.bookIds);
    setStep(2);
  }

  async function finish() {
    await completeSetup();
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
    setTimeout(() => router.push("/library"), 900);
  }

  const subjectFor = (code: string | null) => subjects.find((s) => s.code === code);
  const visible = ncert.filter((b) => showAll ? ["English", "Hindi"].includes(b.medium) : b.recommended || b.alreadyAdded);
  const missing = schoolList?.found ? schoolList.books.filter((b) => !b.isNcert) : [];

  return (
    <main className="bg-warm-gradient min-h-dvh px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center gap-3">
          <Logo size={44} />
          <div><div className="text-xl font-extrabold">Welcome to EMMS</div><div className="text-sm text-muted">Let's set up {basics.name} · {basics.className}</div></div>
          <div className="flex-1" />
          <div className="hidden gap-2 sm:flex">{["School", "Books", "Build"].map((s, i) => (
            <span key={s} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", i === step ? "bg-primary text-primary-fg" : i < step ? "bg-success/15 text-success" : "bg-bg-soft text-muted")}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1} {s}</span>
          ))}</div>
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.section key="s0" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5">
              <h2 className="mb-1 flex items-center gap-2 text-xl font-extrabold"><School className="h-6 w-6 text-primary" />Confirm your school</h2>
              <p className="mb-5 text-sm text-muted">We'll use this on every worksheet and exam header.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="School name"><Input value={basics.name} onChange={(e) => setBasics({ ...basics, name: e.target.value })} /></Field>
                <Field label="Class"><Input value={basics.className} onChange={(e) => setBasics({ ...basics, className: e.target.value })} /></Field>
                <Field label="Board"><Input value={basics.board} onChange={(e) => setBasics({ ...basics, board: e.target.value })} /></Field>
                <Field label="Academic year"><Input value={basics.academic_year} onChange={(e) => setBasics({ ...basics, academic_year: e.target.value })} /></Field>
                <Field label="School website (optional)" hint="If your school publishes its Class 6 book list online, we'll read it." className="sm:col-span-2">
                  <Input value={basics.website} onChange={(e) => setBasics({ ...basics, website: e.target.value })} placeholder="https://www.manavmangalschool.com/booklist" />
                </Field>
              </div>
              <div className="mt-6 flex flex-wrap justify-between gap-2">
                <Button variant="ghost" onClick={finish}>Skip for now</Button>
                <Button size="lg" onClick={search} loading={busy}><Search className="h-5 w-5" />Find our Class 6 books</Button>
              </div>
            </motion.section>
          )}

          {step === 1 && (
            <motion.section key="s1" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-5">
              {busy && !ncert.length ? (
                <div className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-card p-10 text-center">
                  <div className="relative"><Globe className="h-16 w-16 text-primary" /><Loader2 className="absolute -right-2 -top-2 h-7 w-7 animate-spin text-accent" /></div>
                  <div className="text-lg font-extrabold">Searching for Class 6 books…</div>
                  <ul className="space-y-1 text-sm text-muted">
                    <li>• Checking {basics.website ? "your school website" : "for a school book list"}</li>
                    <li>• Reading the live NCERT textbook catalogue (ncert.nic.in)</li>
                  </ul>
                </div>
              ) : error ? (
                <div className="rounded-3xl border border-danger/30 bg-card p-6">
                  <div className="flex items-center gap-2 font-bold text-danger"><AlertCircle className="h-5 w-5" />Couldn't reach NCERT</div>
                  <p className="mt-1 text-sm text-muted">{error}</p>
                  <div className="mt-4 flex gap-2"><Button onClick={search}>Try again</Button><Button variant="ghost" onClick={finish}>Skip – I'll upload books myself</Button></div>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-border bg-card p-4 text-sm">
                    <div className="flex items-start gap-2">
                      <School className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      {schoolList?.found ? (
                        <div><b>Found your school's Class 6 book list</b> on {new URL(schoolList.url).hostname}. NCERT books are matched below.</div>
                      ) : (
                        <div><b>School book list:</b> {schoolList?.reason ?? "Not found."}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-xl font-extrabold"><BookOpen className="h-6 w-6 text-primary" />Official NCERT Class 6 books</h2>
                    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />Show all Class 6 books</label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {visible.map((b, i) => {
                      const s = subjectFor(b.subjectCode);
                      const st = subjectStyle(s?.color);
                      const on = picked.has(b.code);
                      return (
                        <motion.button key={b.code} type="button" disabled={b.alreadyAdded} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ y: -3 }}
                          onClick={() => setPicked((p) => { const n = new Set(p); if (n.has(b.code)) n.delete(b.code); else n.add(b.code); return n; })}
                          className={cn("relative flex gap-3 rounded-2xl border-2 bg-card p-3 text-left transition-colors", on ? "border-primary shadow-lg shadow-primary/10" : "border-border", b.alreadyAdded && "opacity-60")}>
                          <img src={b.coverUrl} alt="" className="h-28 w-20 shrink-0 rounded-lg border border-border bg-bg-soft object-cover" loading="lazy" />
                          <div className="min-w-0 flex-1">
                            <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-bold", st.soft, st.text)}>{s?.name ?? b.ncertSubject}</span>
                            <div className="mt-1 font-extrabold leading-tight">{b.title}</div>
                            <div className="mt-1 text-xs text-muted">{b.chapters} chapters · {b.medium}</div>
                            <a href={b.pageUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-1 inline-block text-xs font-semibold text-primary underline">ncert.nic.in</a>
                          </div>
                          <span className={cn("absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-md border-2", on ? "border-primary bg-primary text-white" : "border-border")}>{on && <Check className="h-4 w-4" />}</span>
                          {b.alreadyAdded && <Badge tone="success" className="absolute bottom-3 right-3">Added</Badge>}
                        </motion.button>
                      );
                    })}
                  </div>
                  {missing.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-bold">Other books on your school list</h3>
                      {missing.map((m) => (
                        <div key={m.title} className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-3">
                          <BookOpen className="h-5 w-5 text-muted" />
                          <div className="flex-1"><div className="font-semibold">{m.title}</div><div className="text-xs text-muted">{m.subject} · {m.publisher} · Not freely available – please upload your copy</div></div>
                          <Button variant="outline" size="sm" onClick={() => router.push("/library?upload=1")}><Upload className="h-4 w-4" />Upload</Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="sticky bottom-4 flex items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur">
                    <span className="text-sm font-semibold">{picked.size} book{picked.size === 1 ? "" : "s"} selected</span>
                    <Button size="lg" disabled={!picked.size} loading={busy} onClick={build}><Sparkles className="h-5 w-5" />Build knowledge base<ArrowRight className="h-4 w-4" /></Button>
                  </div>
                </>
              )}
            </motion.section>
          )}

          {step === 2 && (
            <motion.section key="s2" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <BuildProgress bookIds={bookIds} onDone={() => toast("All chapters processed")} />
              <div className="flex justify-end gap-2">
                <Button size="lg" onClick={finish}>Go to the Library<ArrowRight className="h-4 w-4" /></Button>
              </div>
              <p className="text-center text-xs text-muted">You can leave this page; unfinished chapters continue from the Library.</p>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
