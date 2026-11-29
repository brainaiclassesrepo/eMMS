"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, Plus, Trash2, UserPlus, School, Users, Layers, Bot, User } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { ProgressRing } from "@/components/ui/progress-ring";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import * as A from "./actions";

type Teacher = { id: string; email: string; full_name: string | null; role: string; section_ids: string[] };
type Invite = { id: string; email: string; full_name: string | null; role: string; section_ids: string[]; created_at: string };

export function SettingsClient({ isAdmin, teachers, invites, aiUsed }: { isAdmin: boolean; teachers: Teacher[]; invites: Invite[]; aiUsed: number }) {
  const [tab, setTab] = useState<"teachers" | "sections" | "school" | "ai" | "me">(isAdmin ? "teachers" : "me");
  const opts = [
    ...(isAdmin ? [{ value: "teachers" as const, label: <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />Teachers</span> }] : []),
    ...(isAdmin ? [{ value: "sections" as const, label: <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" />Sections</span> }] : []),
    ...(isAdmin ? [{ value: "school" as const, label: <span className="flex items-center gap-1.5"><School className="h-4 w-4" />School</span> }] : []),
    { value: "ai" as const, label: <span className="flex items-center gap-1.5"><Bot className="h-4 w-4" />AI usage</span> },
    { value: "me" as const, label: <span className="flex items-center gap-1.5"><User className="h-4 w-4" />My profile</span> },
  ];
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} options={opts} />
      {tab === "teachers" && <TeachersTab teachers={teachers} invites={invites} />}
      {tab === "sections" && <SectionsTab />}
      {tab === "school" && <SchoolTab />}
      {tab === "ai" && <AiTab used={aiUsed} />}
      {tab === "me" && <MeTab />}
    </div>
  );
}

function useAction() {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const exec = <T,>(p: Promise<{ ok: boolean; error?: string; data?: T }>, okMsg: string, after?: (d?: T) => void) =>
    start(async () => {
      const r = await p;
      if (!r.ok) toast(r.error ?? "Something went wrong", "error");
      else { toast(okMsg); after?.(r.data); router.refresh(); }
    });
  return { pending, exec };
}

function SectionPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { sections } = useApp();
  return (
    <div className="flex flex-wrap gap-2">
      {sections.map((s) => (
        <Chip key={s.id} selected={value.includes(s.id)} onClick={() => onChange(value.includes(s.id) ? value.filter((x) => x !== s.id) : [...value, s.id])}>{s.name}</Chip>
      ))}
    </div>
  );
}

function TeachersTab({ teachers, invites }: { teachers: Teacher[]; invites: Invite[] }) {
  const { sections, profile } = useApp();
  const { pending, exec } = useAction();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"teacher" | "admin">("teacher");
  const [secs, setSecs] = useState<string[]>(sections.map((s) => s.id));
  const secName = (ids: string[]) => ids.map((id) => sections.find((s) => s.id === id)?.name).filter(Boolean).join(", ") || "—";

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" />Invite a teacher</CardTitle></CardHeader>
        <CardBody>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); exec(A.inviteTeacher({ email, full_name: name, role, section_ids: secs }), `Invite sent to ${email}`, () => { setEmail(""); setName(""); }); }}>
            <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teacher@school.in" /></Field>
            <Field label="Name (optional)"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mrs. Sharma" /></Field>
            <Field label="Role"><Select value={role} onChange={(e) => setRole(e.target.value as "teacher" | "admin")}><option value="teacher">Teacher</option><option value="admin">Co-ordinator (admin)</option></Select></Field>
            <Field label="Sections they teach"><SectionPicker value={secs} onChange={setSecs} /></Field>
            <Button type="submit" className="w-full" loading={pending}><Mail className="h-4 w-4" />Send invite</Button>
            <p className="text-xs text-muted">They'll get an email. They can also just open EMMS and sign in with this email.</p>
          </form>
        </CardBody>
      </Card>
      <div className="space-y-5 lg:col-span-3">
        <Card>
          <CardHeader><CardTitle>Team ({teachers.length})</CardTitle></CardHeader>
          <CardBody className="divide-y divide-border">
            {teachers.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft font-bold text-primary">{(t.full_name ?? t.email)[0]?.toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{t.full_name ?? t.email} {t.id === profile.id && <Badge>you</Badge>}</div>
                  <div className="truncate text-xs text-muted">{t.email} · {secName(t.section_ids)}</div>
                </div>
                <Select className="h-9 w-auto text-sm" value={t.role} disabled={t.id === profile.id} onChange={(e) => exec(A.updateTeacher(t.id, { role: e.target.value as "teacher" | "admin" }), "Role updated")}>
                  <option value="teacher">Teacher</option><option value="admin">Admin</option>
                </Select>
                {t.id !== profile.id && (
                  <Button variant="ghost" size="icon" aria-label={`Remove ${t.email}`} onClick={() => confirm(`Remove ${t.email} from EMMS?`) && exec(A.removeTeacher(t.id), "Teacher removed")}><Trash2 className="h-4 w-4 text-danger" /></Button>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
        {invites.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Pending invites</CardTitle></CardHeader>
            <CardBody className="divide-y divide-border">
              {invites.map((i) => (
                <div key={i.id} className="flex items-center gap-3 py-3">
                  <Mail className="h-5 w-5 text-muted" />
                  <div className="min-w-0 flex-1"><div className="truncate font-semibold">{i.full_name ?? i.email}</div><div className="truncate text-xs text-muted">{i.email} · {i.role} · {secName(i.section_ids)}</div></div>
                  <Badge tone="warning">Waiting</Badge>
                  <Button variant="ghost" size="icon" aria-label="Cancel invite" onClick={() => exec(A.revokeInvite(i.id), "Invite cancelled")}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}

function SectionsTab() {
  const { sections, className } = useApp();
  const { pending, exec } = useAction();
  const [name, setName] = useState("");
  return (
    <Card className="max-w-xl">
      <CardHeader><CardTitle>{className} sections</CardTitle></CardHeader>
      <CardBody className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-2 rounded-full border border-border bg-bg-soft py-1.5 pl-4 pr-1.5 font-bold">
              {s.name}
              <button className="rounded-full p-1 hover:bg-danger/10" aria-label={`Delete ${s.name}`} onClick={() => confirm(`Delete section ${s.name}?`) && exec(A.deleteSection(s.id), "Section deleted")}><Trash2 className="h-4 w-4 text-danger" /></button>
            </span>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); exec(A.addSection(name), `Section ${name.toUpperCase()} added`, () => setName("")); }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="6C" maxLength={3} className="w-28" />
          <Button type="submit" loading={pending}><Plus className="h-4 w-4" />Add section</Button>
        </form>
      </CardBody>
    </Card>
  );
}

function SchoolTab() {
  const { school } = useApp();
  const { pending, exec } = useAction();
  const toast = useToast();
  const [f, setF] = useState({
    name: school.name, board: school.board, academic_year: school.academic_year, website: school.website ?? "", logo_url: school.logo_url ?? "",
    ai_monthly_limit: school.settings.ai_monthly_limit ?? 300, attention_threshold: school.settings.attention_threshold ?? 40,
    whatsapp_enabled: !!school.settings.whatsapp_enabled, whatsapp_phone_number_id: school.settings.whatsapp_phone_number_id ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function uploadLogo(file: File) {
    const supabase = createClient();
    const path = `logo-${Date.now()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("branding").upload(path, file, { upsert: true, contentType: file.type });
    if (error) return toast(error.message, "error");
    set("logo_url", supabase.storage.from("branding").getPublicUrl(path).data.publicUrl);
  }

  return (
    <Card className="max-w-2xl">
      <CardBody className="grid gap-4 pt-5 sm:grid-cols-2">
        <Field label="School name" className="sm:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Board"><Input value={f.board} onChange={(e) => set("board", e.target.value)} /></Field>
        <Field label="Academic year"><Input value={f.academic_year} onChange={(e) => set("academic_year", e.target.value)} /></Field>
        <Field label="School website" className="sm:col-span-2"><Input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" /></Field>
        <Field label="School logo" className="sm:col-span-2">
          <div className="flex items-center gap-3">
            {f.logo_url && <img src={f.logo_url} alt="" className="h-14 w-14 rounded-xl border border-border object-cover" />}
            <Input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} className="pt-2" />
          </div>
        </Field>
        <Field label="AI generations per month" hint="Each worksheet, exam or explainer counts as one."><Input type="number" min={0} value={f.ai_monthly_limit} onChange={(e) => set("ai_monthly_limit", +e.target.value)} /></Field>
        <Field label="'Needs attention' below (%)"><Input type="number" min={0} max={100} value={f.attention_threshold} onChange={(e) => set("attention_threshold", +e.target.value)} /></Field>
        <div className="sm:col-span-2 rounded-2xl bg-bg-soft p-4">
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.whatsapp_enabled} onChange={(e) => set("whatsapp_enabled", e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />Send directly to parents (WhatsApp Business Cloud API)</label>
          {f.whatsapp_enabled && <Field label="Phone number ID" className="mt-3" hint="The access token is set in Messages → Direct sending."><Input value={f.whatsapp_phone_number_id} onChange={(e) => set("whatsapp_phone_number_id", e.target.value)} /></Field>}
        </div>
        <div className="sm:col-span-2"><Button loading={pending} onClick={() => exec(A.updateSchool(f), "School settings saved")}>Save</Button></div>
      </CardBody>
    </Card>
  );
}

function AiTab({ used }: { used: number }) {
  const { school } = useApp();
  const limit = school.settings.ai_monthly_limit ?? 300;
  const pct = limit ? (used / limit) * 100 : 0;
  return (
    <Card className="max-w-xl">
      <CardBody className="flex items-center gap-6 pt-5">
        <ProgressRing value={pct} size={96} stroke={10} color={pct > 90 ? "var(--danger)" : "var(--primary)"} />
        <div>
          <div className="text-3xl font-extrabold">{used} <span className="text-base font-semibold text-muted">/ {limit}</span></div>
          <p className="text-sm text-muted">AI generations used this month by the whole Class 6 team. Uses the free Google Gemini tier.</p>
        </div>
      </CardBody>
    </Card>
  );
}

function MeTab() {
  const { profile } = useApp();
  const { lang, setLang } = useI18n();
  const { pending, exec } = useAction();
  const [name, setName] = useState(profile.full_name ?? "");
  return (
    <Card className="max-w-xl">
      <CardBody className="space-y-4 pt-5">
        <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Language"><Select value={lang} onChange={(e) => setLang(e.target.value as "en" | "hi")}><option value="en">English</option><option value="hi">हिंदी</option></Select></Field>
        <Button loading={pending} onClick={() => exec(A.updateMyProfile({ full_name: name, language: lang }), "Profile saved")}>Save</Button>
      </CardBody>
    </Card>
  );
}
