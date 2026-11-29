import Link from "next/link";
import { FileQuestion, GraduationCap, Presentation, MessageCircle, CalendarDays, AlertTriangle, ClipboardList, CalendarCheck, ChevronRight, KeyRound, Users, FileText, Clock } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress-ring";
import { TrendChart } from "@/components/progress/charts";
import { requireContext } from "@/lib/data/context";
import { getProgress } from "@/lib/data/progress";
import { createClient } from "@/lib/supabase/server";
import { hasAI } from "@/lib/ai/gemini";
import { CLASS_ID } from "@/lib/config";
import { cn, formatDate, todayISO } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import { TodayPlan } from "./today-plan";

export const metadata = { title: "Home" };

const ACTIONS = [
  { href: "/create/worksheet", label: "New worksheet", icon: FileQuestion, tone: "var(--maths)" },
  { href: "/create/exam", label: "New exam", icon: GraduationCap, tone: "var(--english)" },
  { href: "/create/explainer", label: "Explain a chapter", icon: Presentation, tone: "var(--science)" },
  { href: "/messages", label: "Send message", icon: MessageCircle, tone: "var(--hindi)" },
];
const TYPE_LABEL: Record<string, string> = { worksheet: "Worksheet", remedial: "Remedial worksheet", exam: "Exam paper", cheat_sheet: "Cheat sheet", explainer: "Visual explainer" };

export default async function Home() {
  const ctx = await requireContext();
  const threshold = ctx.school.settings.attention_threshold ?? 40;
  const today = todayISO();
  const supabase = await createClient();
  const [{ analysis, students, tests }, { data: plans }, { data: att }, { data: recent }, { data: upcoming }, { data: dueMsgs }, chapterRes] = await Promise.all([
    getProgress({ threshold }),
    supabase.from("lesson_plans").select("*").eq("class_id", CLASS_ID).gte("date", today).order("date").order("created_at").limit(30),
    supabase.from("attendance").select("student_id, status").eq("date", today),
    supabase.from("materials").select("id, title, type, subject_id, updated_at").eq("class_id", CLASS_ID).order("updated_at", { ascending: false }).limit(5),
    supabase.from("assessments").select("id, name, date, subject_id").eq("class_id", CLASS_ID).gte("date", today).order("date").limit(5),
    supabase.from("messages").select("id").eq("status", "scheduled").eq("channel", "share").lte("scheduled_at", new Date().toISOString()),
    supabase.from("chapters").select("id, number, title"),
  ]);
  const chapters = chapterRes.data ?? [];
  const planDate = plans?.[0]?.date ?? today;
  const dayPlans = (plans ?? []).filter((p) => p.date === planDate);
  const isSunday = new Date(today + "T00:00:00Z").getUTCDay() === 0;
  const name = (ctx.profile.full_name ?? ctx.profile.email).split(/[ @]/)[0];
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const attBySec = ctx.sections.map((s) => {
    const ids = new Set(students.filter((x) => x.section_id === s.id).map((x) => x.id));
    const rows = (att ?? []).filter((a) => ids.has(a.student_id));
    return { ...s, total: ids.size, marked: rows.length > 0, present: rows.filter((r) => r.status !== "absent").length };
  });
  const sub = (id: string | null) => ctx.subjects.find((s) => s.id === id);
  const pendingMarks = tests.filter((t) => t.date <= today).filter((t) => {
    const n = students.filter((s) => !t.section_ids.length || t.section_ids.includes(s.section_id)).length;
    return n > 0 && (analysis.perTest.find((p) => p.id === t.id)?.entered ?? 0) === 0;
  }).slice(0, 3);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold md:text-3xl">{greet}, {name} 👋</h1>
          <p className="text-sm text-muted">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })} · {ctx.className}</p>
        </div>
      </div>

      {!hasAI() && ctx.profile.role === "admin" && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div><b>AI is not switched on yet.</b> Add your free Google Gemini key as <code>GEMINI_API_KEY</code> in the app&apos;s environment settings. Until then, everything except generating new materials works.</div>
        </div>
      )}
      {students.length === 0 && (
        <Link href="/students" className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary-soft p-4 text-sm font-semibold"><Users className="h-5 w-5 text-primary" />Add your students to start marks and attendance<ChevronRight className="ml-auto h-4 w-4" /></Link>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {ACTIONS.map((a) => (
          <Link key={a.href} href={a.href} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `color-mix(in oklab, ${a.tone} 14%, transparent)`, color: a.tone }}><a.icon className="h-5 w-5" /></span>
            <span className="font-bold leading-tight">{a.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" />{planDate === today ? "Today\u2019s plan" : `Plan for ${formatDate(planDate, { weekday: "long", day: "numeric", month: "short" })}`}</CardTitle><Link href="/planner" className="text-sm font-semibold text-primary">Planner</Link></CardHeader>
          <CardBody>
            <TodayPlan plans={dayPlans.map((p) => ({ id: p.id, done: p.done, topic: p.topic, subject: sub(p.subject_id)?.name ?? "", color: sub(p.subject_id)?.color ?? null, chapter: chapters.find((c) => c.id === p.chapter_id), section: ctx.sections.find((s) => s.id === p.section_id)?.name ?? null, materials: p.material_ids.length }))} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-success" />Attendance today</CardTitle></CardHeader>
          <CardBody className="space-y-2">
            {attBySec.map((s) => (
              <Link key={s.id} href="/attendance" className="flex items-center gap-3 rounded-xl border border-border p-3 hover:border-primary/50">
                <span className="font-extrabold">{s.name}</span>
                {s.marked ? <span className="text-sm text-muted">{s.present}/{s.total} present</span> : isSunday ? <span className="text-sm text-muted">Sunday</span> : <span className="text-sm font-semibold text-warning">Not marked yet</span>}
                <ChevronRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Class performance</CardTitle><Link href="/marks" className="text-sm font-semibold text-primary">Marks &amp; Progress</Link></CardHeader>
          <CardBody>
            <div className="flex flex-wrap items-center gap-6">
              <ProgressRing value={analysis.classAvg ?? 0} size={92} stroke={9} label={analysis.classAvg != null ? `${Math.round(analysis.classAvg)}%` : "–"} />
              {ctx.sections.map((s) => <div key={s.id}><div className="text-xs font-bold uppercase text-muted">{s.name}</div><div className="text-2xl font-extrabold">{analysis.sectionAvg[s.id] != null ? `${Math.round(analysis.sectionAvg[s.id]!)}%` : "–"}</div></div>)}
              <div><div className="text-xs font-bold uppercase text-muted">Tests</div><div className="text-2xl font-extrabold">{tests.length}</div></div>
            </div>
            {analysis.perTest.filter((t) => t.avg != null).length > 1 && <div className="mt-4"><TrendChart height={180} threshold={threshold} data={analysis.perTest.filter((t) => t.avg != null).map((t) => ({ label: t.name.length > 12 ? t.name.slice(0, 11) + "…" : t.name, pct: t.avg }))} /></div>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-danger" />Needs attention</CardTitle></CardHeader>
          <CardBody>
            {analysis.needsAttention.length ? <ul className="divide-y divide-border">{analysis.needsAttention.slice(0, 6).map((s) => (
              <li key={s.id}><Link href={`/students/${s.id}`} className="flex items-center justify-between py-2 hover:text-primary"><span className="font-semibold">{s.name}</span><span className="font-bold text-danger tabular-nums">{Math.round(s.avg ?? 0)}%</span></Link></li>
            ))}</ul> : <p className="text-sm text-muted">Everyone is above {threshold}%. 🎉</p>}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-english" />Upcoming tests</CardTitle></CardHeader>
          <CardBody>
            {upcoming?.length ? <ul className="space-y-2">{upcoming.map((t) => { const st = subjectStyle(sub(t.subject_id)?.color); return (
              <li key={t.id}><Link href={`/marks?test=${t.id}`} className="flex items-center gap-3 hover:text-primary"><span className={cn("rounded-lg px-2 py-1 text-xs font-bold", st.soft, st.text)}>{formatDate(t.date, { day: "numeric", month: "short" })}</span><span className="truncate font-semibold">{t.name}</span></Link></li>
            ); })}</ul> : <p className="text-sm text-muted">No tests scheduled.</p>}
            {pendingMarks.length > 0 && <div className="mt-3 space-y-1 border-t border-border pt-3">{pendingMarks.map((t) => <Link key={t.id} href={`/marks?test=${t.id}`} className="block text-sm font-semibold text-warning">✎ Enter marks: {t.name}</Link>)}</div>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" />Recent materials</CardTitle><Link href="/materials" className="text-sm font-semibold text-primary">All</Link></CardHeader>
          <CardBody>
            {recent?.length ? <ul className="space-y-2">{recent.map((m) => { const st = subjectStyle(sub(m.subject_id)?.color); return (
              <li key={m.id}><Link href={`/materials/${m.id}`} className="flex items-center gap-2 hover:text-primary"><span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", st.bg)} /><span className="flex-1 truncate font-semibold">{m.title}</span><span className="text-xs text-muted">{TYPE_LABEL[m.type]}</span></Link></li>
            ); })}</ul> : <p className="text-sm text-muted">Nothing made yet. Try a quick action above.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-success" />Messages</CardTitle></CardHeader>
          <CardBody className="space-y-2 text-sm">
            {dueMsgs?.length ? <Link href="/messages" className="flex items-center gap-2 rounded-xl bg-warning/10 p-3 font-semibold text-warning"><Clock className="h-4 w-4" />{dueMsgs.length} reminder(s) due to share</Link> : <p className="text-muted">No reminders due.</p>}
            <Link href="/messages" className="inline-flex items-center gap-1 font-semibold text-primary">Write to parents <ChevronRight className="h-4 w-4" /></Link>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
