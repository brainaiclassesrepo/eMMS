"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Download, History, Pencil, Printer, RefreshCw, Save, Share2, Trash2, X, Presentation, ClipboardCheck, CheckCircle2 } from "lucide-react";
import { toPng } from "html-to-image";
import { useApp } from "@/components/app-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { GenerateOverlay } from "@/components/create/generate-overlay";
import { useGenerate } from "@/components/create/use-generate";
import { subjectStyle } from "@/lib/subjects";
import { cn, formatDate } from "@/lib/utils";
import type { Material } from "@/lib/types";
import type { CheatSheet, Explainer } from "@/lib/ai/schemas";
import { saveMaterial, restoreVersion, duplicateMaterial, deleteMaterial } from "@/app/(app)/materials/actions";
import { PaperHeader } from "./paper-header";
import { CheatSheetView } from "./cheat-sheet-view";
import { QuestionPaper, type PaperContent, type PrintMode } from "./question-paper";
import { ExplainerView } from "./explainer-view";
import { ShareDialog } from "./share-dialog";
import { UseForMarksButton } from "./use-for-marks";

const TYPE_LABEL: Record<string, string> = { worksheet: "Worksheet", remedial: "Remedial worksheet", exam: "Exam paper", cheat_sheet: "Cheat sheet", explainer: "Visual explainer" };

export function MaterialView({ material, versions, chapters, author, linkedAssessment }: {
  material: Material; versions: { version: number; title: string; note: string | null; created_at: string }[];
  chapters: { id: string; number: number; title: string }[]; author: string | null; linkedAssessment: { id: string; name: string } | null;
}) {
  const { subjects } = useApp();
  const router = useRouter();
  const toast = useToast();
  const subject = subjects.find((s) => s.id === material.subject_id);
  const st = subjectStyle(subject?.color);
  const [title, setTitle] = useState(material.title);
  const [content, setContent] = useState(material.content);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [showVersions, setShowVersions] = useState(false);
  const [share, setShare] = useState(false);
  const [mode, setMode] = useState<PrintMode>("paper");
  const [setLabel, setSetLabel] = useState("A");
  const paperRef = useRef<HTMLDivElement>(null);
  const g = useGenerate();
  const isQuestions = ["worksheet", "remedial", "exam"].includes(material.type);
  const options = material.options as Record<string, unknown>;

  const selection = {
    subject_id: material.subject_id, chapter_ids: material.chapter_ids, topics: (options.topics as string[]) ?? [], weights: (options.weights as Record<string, number>) ?? {},
    section_ids: material.section_ids, language: material.language, difficulty: material.difficulty, title,
  };

  function update(c: unknown) {
    setContent(c as Record<string, unknown>);
    setDirty(true);
  }
  function save(note = "Edited") {
    start(async () => {
      const r = await saveMaterial(material.id, title, content, note);
      if (!r.ok) return toast(r.error, "error");
      setDirty(false);
      setEditing(false);
      toast(`Saved as version ${r.data?.version}`);
      router.refresh();
    });
  }
  function regenerate() {
    if (!confirm("Regenerate the whole thing? Your current version stays in the version history.")) return;
    const body: Record<string, unknown> = { type: material.type, selection, material_id: material.id };
    if (isQuestions && material.type !== "exam") { body.plan = options.plan; body.time_minutes = options.time_minutes; }
    if (material.type === "exam") body.blueprint = options.blueprint;
    g.run(body);
  }
  async function png() {
    if (!paperRef.current) return null;
    const el = paperRef.current;
    const dataUrl = await toPng(el, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true, width: el.offsetWidth, height: el.offsetHeight, style: { margin: "0", boxShadow: "none", borderRadius: "0" } });
    return dataUrl;
  }
  async function downloadPng() {
    const d = await png();
    if (!d) return;
    const a = document.createElement("a");
    a.href = d;
    a.download = `${title.replace(/[^\w\- ]+/g, "")}.png`;
    a.click();
  }

  const sets = material.type === "exam" ? Object.keys(((content as unknown as PaperContent).sets ?? {}) as object) : [];

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link href="/materials" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />My Materials</Link>
        <div className="flex-1" />
        <Badge className={cn(st.soft, st.text)}>{subject?.name ?? "—"}</Badge>
        <Badge>{TYPE_LABEL[material.type]}</Badge>
        <Badge>v{material.version}</Badge>
      </div>

      <div className="no-print">
        {editing ? <input value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} className="w-full rounded-xl border border-primary/40 bg-card px-3 py-2 text-2xl font-extrabold" aria-label="Title" />
          : <h1 className="text-2xl font-extrabold md:text-3xl">{title}</h1>}
        <p className="mt-1 text-sm text-muted">
          {chapters.map((c) => `Ch ${c.number} ${c.title}`).join(" · ")} {author && `· by ${author}`} · {formatDate(material.updated_at, { day: "numeric", month: "short", year: "numeric" })}
          {linkedAssessment && <> · <Link href={`/marks?test=${linkedAssessment.id}`} className="font-semibold text-primary">Marks: {linkedAssessment.name}</Link></>}
        </p>
      </div>

      <div className="no-print sticky top-16 z-10 -mx-1 flex flex-wrap gap-2 rounded-2xl bg-bg/90 p-1 backdrop-blur">
        {editing ? (
          <>
            <Button onClick={() => save()} loading={pending} disabled={!dirty}><Save className="h-4 w-4" />Save</Button>
            <Button variant="ghost" onClick={() => { setContent(material.content); setTitle(material.title); setEditing(false); setDirty(false); }}><X className="h-4 w-4" />Cancel</Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</Button>
        )}
        <Button variant="outline" onClick={regenerate}><RefreshCw className="h-4 w-4" />Regenerate</Button>
        {material.type === "explainer" && <Link href={`/materials/${material.id}/present`}><Button><Presentation className="h-4 w-4" />Present</Button></Link>}
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / PDF</Button>
        <Button variant="outline" onClick={downloadPng}><Download className="h-4 w-4" />PNG</Button>
        <Button variant="success" onClick={() => setShare(true)}><Share2 className="h-4 w-4" />WhatsApp</Button>
        {material.type === "exam" && !linkedAssessment && <UseForMarksButton material={material} content={content} />}
        <div className="flex-1" />
        <Button variant="ghost" size="icon" aria-label="Version history" onClick={() => setShowVersions(true)}><History className="h-5 w-5" /></Button>
        <Button variant="ghost" size="icon" aria-label="Duplicate" onClick={() => start(async () => { const r = await duplicateMaterial(material.id); if (r.ok && r.data) router.push(`/materials/${r.data.id}`); })}><Copy className="h-5 w-5" /></Button>
        <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => confirm("Delete this material?") && start(async () => { await deleteMaterial(material.id); router.push("/materials"); })}><Trash2 className="h-5 w-5 text-danger" /></Button>
      </div>

      {isQuestions && (
        <div className="no-print flex flex-wrap items-center gap-3">
          <Tabs value={mode} onChange={setMode} options={[{ value: "paper", label: "Question paper" }, { value: "key", label: "Answer key" }, { value: "student", label: "Answers + explanations" }]} />
          {sets.length > 1 && <Tabs value={setLabel} onChange={setSetLabel} options={sets.map((s) => ({ value: s, label: `Set ${s}` }))} />}
          <span className="flex items-center gap-1 text-xs text-muted"><ClipboardCheck className="h-4 w-4" />Print uses the view you pick here</span>
        </div>
      )}

      <div ref={paperRef} className="paper-light print-page mx-auto max-w-[210mm] rounded-2xl border border-border bg-white p-6 shadow-xl md:p-10 [color-scheme:light]">
        {material.type === "cheat_sheet" && (<><PaperHeader title={title} subject={subject?.name} /><CheatSheetView content={content as unknown as CheatSheet} editing={editing} onChange={update} /></>)}
        {isQuestions && <QuestionPaper material={material} title={title} subject={subject?.name} content={content as unknown as PaperContent} editing={editing} onChange={update} mode={mode} setLabel={setLabel} selection={selection} />}
        {material.type === "explainer" && <ExplainerView content={content as unknown as Explainer} editing={editing} onChange={update} title={title} />}
      </div>
      <p className="no-print text-center text-xs text-muted"><CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />Please review before sharing. Made only from the selected chapters.</p>

      <Dialog open={showVersions} onClose={() => setShowVersions(false)} title="Version history">
        <ul className="divide-y divide-border">
          {versions.map((v) => (
            <li key={v.version} className="flex items-center gap-3 py-2.5">
              <Badge tone={v.version === material.version ? "primary" : "neutral"}>v{v.version}</Badge>
              <div className="flex-1 text-sm"><div className="font-semibold">{v.note ?? "Saved"}</div><div className="text-xs text-muted">{formatDate(v.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div></div>
              {v.version !== material.version && <Button size="sm" variant="outline" onClick={() => start(async () => { const r = await restoreVersion(material.id, v.version); if (!r.ok) toast(r.error, "error"); else { setShowVersions(false); window.location.reload(); } })}>Restore</Button>}
            </li>
          ))}
        </ul>
      </Dialog>
      <ShareDialog open={share} onClose={() => setShare(false)} material={material} title={title} makePng={png} />
      <GenerateOverlay open={g.open} stages={g.stages} error={g.error} onClose={g.close} />
    </div>
  );
}
