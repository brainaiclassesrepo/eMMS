"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Settings2, Clock, Trash2, Share2, CheckCheck, Check, X, Send } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Composer } from "@/components/messages/composer";
import { TEMPLATE_INFO, fillFor, type TemplateKey } from "@/lib/messages/templates";
import { shareToWhatsApp } from "@/lib/messages/share";
import { formatDate } from "@/lib/utils";
import type { Student } from "@/lib/types";
import { deleteMessage, markShared, saveWhatsAppSetup } from "./actions";

export type MsgRow = { id: string; template: string; title: string | null; body: string; channel: string; status: string; delivery: { status: string }[]; scheduled_at: string | null; created_at: string; student_ids: string[]; section_ids: string[] };
type Setup = { enabled: boolean; phone_number_id: string; template: string; template_lang: string; hasToken: boolean; hasAppSecret: boolean; hasVerify: boolean };

const STATUS_TONE: Record<string, "neutral" | "primary" | "success" | "warning" | "danger"> = { shared: "success", sent: "primary", delivered: "success", read: "success", scheduled: "warning", failed: "danger", draft: "neutral" };

export function MessagesClient({ students, messages, cloudEnabled, isAdmin, initialTemplate, initialStudentIds, showSetup, setup, siteUrl }: {
  students: Student[]; messages: MsgRow[]; cloudEnabled: boolean; isAdmin: boolean; initialTemplate: TemplateKey; initialStudentIds: string[]; showSetup: boolean; setup: Setup; siteUrl: string;
}) {
  const [setupOpen, setSetupOpen] = useState(showSetup);
  const [, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const [now] = useState(() => Date.now());
  const due = messages.filter((m) => m.status === "scheduled" && m.channel === "share" && m.scheduled_at && new Date(m.scheduled_at).getTime() <= now);
  const upcoming = messages.filter((m) => m.status === "scheduled" && m.scheduled_at && new Date(m.scheduled_at).getTime() > now);
  const history = messages.filter((m) => m.status !== "scheduled");

  async function shareDue(m: MsgRow) {
    const how = await shareToWhatsApp(fillFor(m.body));
    if (how !== "cancelled") start(async () => { await markShared(m.id); router.refresh(); });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <Card><CardBody className="pt-5"><Composer students={students} initialTemplate={initialTemplate} initialStudentIds={initialStudentIds} cloudEnabled={cloudEnabled} /></CardBody></Card>
        {isAdmin && (setupOpen ? <SetupCard setup={setup} siteUrl={siteUrl} onClose={() => setSetupOpen(false)} /> : (
          <button onClick={() => setSetupOpen(true)} className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-border p-4 text-left text-sm text-muted hover:border-primary">
            <Settings2 className="h-5 w-5" /><span><b className="text-fg">Direct sending (optional)</b> · WhatsApp Business Cloud API {cloudEnabled ? <Badge tone="success">On</Badge> : <Badge>Off</Badge>}</span>
          </button>
        ))}
      </div>
      <div className="space-y-5 lg:col-span-2">
        {due.length > 0 && (
          <Card className="border-warning/50"><CardHeader><CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-warning" />Due to share</CardTitle></CardHeader>
            <CardBody className="space-y-2">{due.map((m) => (
              <div key={m.id} className="rounded-xl border border-border p-3 text-sm">
                <div className="line-clamp-2 whitespace-pre-line">{m.body}</div>
                <Button size="sm" variant="success" className="mt-2" onClick={() => shareDue(m)}><Share2 className="h-4 w-4" />Share now</Button>
              </div>
            ))}</CardBody></Card>
        )}
        {upcoming.length > 0 && (
          <Card><CardHeader><CardTitle>Scheduled</CardTitle></CardHeader><CardBody className="space-y-2">{upcoming.map((m) => (
            <div key={m.id} className="flex items-start gap-2 text-sm"><Clock className="mt-0.5 h-4 w-4 text-warning" />
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{m.title ?? TEMPLATE_INFO[m.template as TemplateKey]?.label}</div><div className="text-xs text-muted">{formatDate(m.scheduled_at!, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {m.channel === "cloud_api" ? "direct" : "reminder to share"}</div></div>
              <button aria-label="Cancel" className="text-muted hover:text-danger" onClick={() => start(async () => { await deleteMessage(m.id); router.refresh(); })}><X className="h-4 w-4" /></button>
            </div>
          ))}</CardBody></Card>
        )}
        <Card>
          <CardHeader><CardTitle>History</CardTitle></CardHeader>
          <CardBody>
            {history.length === 0 ? <p className="text-sm text-muted">Messages you share will be listed here.</p> : (
              <ul className="divide-y divide-border">{history.map((m) => {
                const d = m.delivery ?? [];
                const info = TEMPLATE_INFO[m.template as TemplateKey];
                return (
                  <li key={m.id} className="group py-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span>{info?.emoji}</span><span className="flex-1 truncate font-semibold">{m.title ?? info?.label}</span>
                      <Badge tone={STATUS_TONE[m.status] ?? "neutral"}>{m.status}</Badge>
                      <button aria-label="Delete" className="text-muted opacity-0 hover:text-danger group-hover:opacity-100" onClick={() => confirm("Remove from history?") && start(async () => { await deleteMessage(m.id); router.refresh(); })}><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-0.5 line-clamp-2 whitespace-pre-line text-muted">{m.body}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span>{formatDate(m.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                      <span>{m.channel === "cloud_api" ? <><Send className="inline h-3 w-3" /> direct</> : <><Share2 className="inline h-3 w-3" /> {m.student_ids.length ? `${m.student_ids.length} parent(s)` : m.section_ids.length ? "parents" : "class group"}</>}</span>
                      {d.length > 0 && <span className="flex items-center gap-2"><span><Check className="inline h-3 w-3" /> {d.filter((x) => x.status !== "failed").length}</span><span className="text-success"><CheckCheck className="inline h-3 w-3" /> {d.filter((x) => x.status === "delivered" || x.status === "read").length}</span>{d.some((x) => x.status === "failed") && <span className="text-danger">✗ {d.filter((x) => x.status === "failed").length}</span>}</span>}
                    </div>
                  </li>
                );
              })}</ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );

}

function SetupCard({ setup, siteUrl, onClose }: { setup: Setup; siteUrl: string; onClose: () => void }) {
  const [f, setF] = useState({ enabled: setup.enabled, phone_number_id: setup.phone_number_id, template: setup.template, template_lang: setup.template_lang, token: "", app_secret: "", verify_token: "" });
  const [pending, go] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Card>
      <CardHeader><CardTitle>Direct sending to parents</CardTitle><button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-muted" /></button></CardHeader>
      <CardBody className="space-y-3 text-sm">
        <p className="text-muted">Optional. Needs a WhatsApp Business account on Meta (free tier available, Meta charges per message beyond it). Create a <b>Utility</b> message template with one variable <code>{"{{1}}"}</code> in the body, and get it approved. Without this, “Class group” and “Each parent” sharing keep working for free.</p>
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.enabled} onChange={(e) => set("enabled", e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />Turn on direct sending</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone number ID"><Input value={f.phone_number_id} onChange={(e) => set("phone_number_id", e.target.value)} /></Field>
          <Field label="Template name"><Input value={f.template} onChange={(e) => set("template", e.target.value)} placeholder="school_notice" /></Field>
          <Field label="Template language"><Input value={f.template_lang} onChange={(e) => set("template_lang", e.target.value)} placeholder="en" /></Field>
          <Field label={`Access token ${setup.hasToken ? "(saved)" : ""}`}><Input type="password" value={f.token} onChange={(e) => set("token", e.target.value)} placeholder={setup.hasToken ? "•••••• leave empty to keep" : ""} autoComplete="off" /></Field>
          <Field label={`App secret ${setup.hasAppSecret ? "(saved)" : ""}`} hint="For delivery status"><Input type="password" value={f.app_secret} onChange={(e) => set("app_secret", e.target.value)} placeholder={setup.hasAppSecret ? "•••••• leave empty to keep" : ""} autoComplete="off" /></Field>
          <Field label={`Webhook verify token ${setup.hasVerify ? "(saved)" : ""}`}><Input type="password" value={f.verify_token} onChange={(e) => set("verify_token", e.target.value)} placeholder={setup.hasVerify ? "•••••• leave empty to keep" : "any secret word"} autoComplete="off" /></Field>
        </div>
        <p className="text-xs text-muted">Webhook URL for Meta: <code className="break-all">{siteUrl}/api/whatsapp/webhook</code> (subscribe to “messages”). Secrets are stored on the server only.</p>
        <Button loading={pending} onClick={() => go(async () => { const r = await saveWhatsAppSetup(f); if (!r.ok) toast(r.error, "error"); else { toast("Saved"); setF((x) => ({ ...x, token: "", app_secret: "", verify_token: "" })); router.refresh(); } })}>Save</Button>
      </CardBody>
    </Card>
  );
}
