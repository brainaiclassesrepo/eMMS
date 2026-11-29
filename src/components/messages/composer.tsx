"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Share2, Send, Clock, FileText, Image as ImageIcon, Check, MessageCircle, Users, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Tabs } from "@/components/ui/tabs";
import { Field, Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn } from "@/lib/utils";
import { TEMPLATES, TEMPLATE_INFO, defaultBody, fillFor, waNumber, type MsgLang, type TemplateKey } from "@/lib/messages/templates";
import { shareToWhatsApp, waLink } from "@/lib/messages/share";
import { saveMessage, draftMessage } from "@/app/(app)/messages/actions";
import type { Student } from "@/lib/types";

type Mode = "group" | "each" | "api";
export type ComposerProps = {
  initialTemplate?: TemplateKey; initialBody?: string; material?: { id: string; title: string } | null;
  makeFiles?: (kind: "pdf" | "png") => Promise<File[]>;
  students?: Student[]; initialStudentIds?: string[]; cloudEnabled?: boolean; onDone?: () => void;
};

export function Composer({ initialTemplate = "free_text", initialBody, material, makeFiles, students = [], initialStudentIds = [], cloudEnabled, onDone }: ComposerProps) {
  const { sections } = useApp();
  const toast = useToast();
  const router = useRouter();
  const [tpl, setTpl] = useState<TemplateKey>(initialTemplate);
  const [lang, setLang] = useState<MsgLang>("en");
  const [body, setBody] = useState(initialBody ?? defaultBody(initialTemplate, "en"));
  const [touched, setTouched] = useState(!!initialBody);
  const [notes, setNotes] = useState("");
  const [attach, setAttach] = useState<"pdf" | "png" | "none">(material && makeFiles ? "pdf" : "none");
  const [mode, setMode] = useState<Mode>(initialStudentIds.length ? "each" : "group");
  const [secIds, setSecIds] = useState<string[]>(sections.map((s) => s.id));
  const [picked, setPicked] = useState<string[]>(initialStudentIds);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [schedule, setSchedule] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafting, startDraft] = useTransition();

  const audience = useMemo(() => (picked.length ? students.filter((s) => picked.includes(s.id)) : students.filter((s) => secIds.includes(s.section_id)))
    .sort((a, b) => a.section_id.localeCompare(b.section_id) || a.roll_no - b.roll_no), [students, picked, secIds]);

  const pickTemplate = (t: TemplateKey) => { setTpl(t); if (!touched || !body.trim()) { setBody(defaultBody(t, lang)); setTouched(false); } };
  const pickLang = (l: MsgLang) => { setLang(l); if (!touched) setBody(defaultBody(tpl, l)); };
  const record = (channel: "share" | "cloud_api", extra: { scheduled_at?: string | null } = {}) => saveMessage({
    template: tpl, language: lang, body, channel, material_id: material?.id ?? null, title: material?.title ?? TEMPLATE_INFO[tpl].label,
    section_ids: mode === "group" ? [] : picked.length ? [] : secIds, student_ids: mode === "group" ? [] : picked, ...extra,
  });

  function draft() {
    startDraft(async () => {
      const r = await draftMessage(tpl, lang, notes);
      if (!r.ok) return toast(r.error, "error");
      setBody(r.data!.text); setTouched(true);
    });
  }

  async function shareGroup() {
    setBusy(true);
    try {
      const files = attach !== "none" && makeFiles ? await makeFiles(attach) : [];
      const how = await shareToWhatsApp(fillFor(body), files);
      if (how === "cancelled") return;
      await record("share");
      toast(how === "opened" ? (files.length ? "File downloaded. Attach it in the WhatsApp chat that opened." : "WhatsApp opened. Pick the class group and send.") : "Shared");
      router.refresh(); onDone?.();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  async function sendApi() {
    if (!audience.length) return toast("Pick at least one student", "error");
    setBusy(true);
    try {
      const r = await record("cloud_api", { scheduled_at: schedule ? new Date(schedule).toISOString() : null });
      if (!r.ok) throw new Error(r.error);
      if (r.data!.status === "scheduled") { toast("Scheduled"); router.refresh(); onDone?.(); return; }
      const res = await fetch("/api/messages/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.data!.id }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      toast(`Sent to ${j.sent} parent(s)${j.failed ? `, ${j.failed} failed` : ""}`);
      router.refresh(); onDone?.();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  async function remindLater() {
    if (!schedule) return toast("Pick a date and time", "error");
    const r = await record("share", { scheduled_at: new Date(schedule).toISOString() });
    if (!r.ok) return toast(r.error, "error");
    toast("Saved. It will show under 'Due to share' at that time."); router.refresh(); onDone?.();
  }

  async function openOne(s: Student) {
    const num = waNumber(s.parent_whatsapp);
    if (!num) return;
    window.open(waLink(fillFor(body, s), num), "_blank", "noopener");
    const first = opened.size === 0;
    setOpened((x) => new Set(x).add(s.id));
    if (first) await record("share");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => <Chip key={t} selected={tpl === t} onClick={() => pickTemplate(t)}>{TEMPLATE_INFO[t].emoji} {TEMPLATE_INFO[t].label}</Chip>)}
      </div>
      <Tabs value={lang} onChange={pickLang} options={[{ value: "en", label: "English" }, { value: "hi", label: "हिंदी" }, { value: "both", label: "Both" }]} />
      <div className="flex gap-2">
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={`Notes for AI: ${TEMPLATE_INFO[tpl].hint}`} className="flex-1" />
        <Button variant="outline" onClick={draft} loading={drafting}><Sparkles className="h-4 w-4" />Draft</Button>
      </div>
      <Field label="Message" hint="Use {student} and {parent} to fill names for each parent. Names are never sent to the AI.">
        <Textarea rows={8} value={body} onChange={(e) => { setBody(e.target.value); setTouched(true); }} />
      </Field>

      {material && makeFiles && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Attach “{material.title}”:</span>
          <Chip selected={attach === "pdf"} onClick={() => setAttach("pdf")}><FileText className="h-4 w-4" />PDF</Chip>
          <Chip selected={attach === "png"} onClick={() => setAttach("png")}><ImageIcon className="h-4 w-4" />Image</Chip>
          <Chip selected={attach === "none"} onClick={() => setAttach("none")}>No file</Chip>
        </div>
      )}

      {students.length > 0 && (
        <Tabs value={mode} onChange={setMode} options={[
          { value: "group", label: <span className="flex items-center gap-1"><Users className="h-4 w-4" />Class group</span> },
          { value: "each", label: <span className="flex items-center gap-1"><User className="h-4 w-4" />Each parent</span> },
          ...(cloudEnabled ? [{ value: "api" as Mode, label: <span className="flex items-center gap-1"><Send className="h-4 w-4" />Send directly</span> }] : []),
        ]} />
      )}

      {mode !== "group" && (
        <div className="space-y-2 rounded-2xl border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            {sections.map((s) => <Chip key={s.id} selected={!picked.length && secIds.includes(s.id)} onClick={() => { setPicked([]); setSecIds((x) => (x.includes(s.id) ? x.filter((i) => i !== s.id) : [...x, s.id])); }}>{s.name}</Chip>)}
            {picked.length > 0 && <span className="text-sm text-muted">{picked.length} selected · <button className="font-semibold text-primary" onClick={() => setPicked([])}>clear</button></span>}
          </div>
          <div className="max-h-64 divide-y divide-border overflow-auto">
            {audience.map((s) => {
              const num = waNumber(s.parent_whatsapp);
              return (
                <div key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="w-6 text-muted">{s.roll_no}</span>
                  <span className="flex-1 truncate"><b>{s.name}</b> <span className="text-muted">{s.parent_name}</span></span>
                  {!num ? <span className="text-xs text-danger">no number</span>
                    : mode === "each" ? <Button size="sm" variant={opened.has(s.id) ? "ghost" : "success"} onClick={() => openOne(s)}>{opened.has(s.id) ? <><Check className="h-4 w-4" />Opened</> : <><MessageCircle className="h-4 w-4" />Open chat</>}</Button>
                    : <span className="text-xs text-muted">+{num}</span>}
                </div>
              );
            })}
          </div>
          {mode === "each" && <p className="text-xs text-muted">Each button opens that parent&apos;s chat with the message filled in. Tap send in WhatsApp. Free, no setup.</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {mode === "group" && <Button variant="success" size="lg" onClick={shareGroup} loading={busy} disabled={!body.trim()}><Share2 className="h-5 w-5" />Share on WhatsApp</Button>}
        {mode === "api" && <Button size="lg" onClick={sendApi} loading={busy} disabled={!body.trim()}><Send className="h-5 w-5" />{schedule ? "Schedule" : `Send to ${audience.length} parent(s)`}</Button>}
        {mode !== "each" && (
          <div className={cn("flex items-center gap-2", mode === "group" && "ml-auto")}>
            <Clock className="h-4 w-4 text-muted" />
            <Input type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} className="w-52" aria-label="Schedule for later" />
            {mode === "group" && schedule && <Button variant="outline" onClick={remindLater}>Remind me then</Button>}
          </div>
        )}
      </div>
    </div>
  );
}
