import Link from "next/link";
import { ArrowLeft, FileText, MessageCircle, Phone } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrendChart } from "@/components/progress/charts";
import { formatDate, cn } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import { loadStudent } from "./load";
import { NotesEditor } from "./notes";

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await loadStudent(id);
  const { student: s } = d;
  const wa = s.parent_whatsapp?.replace(/\D/g, "");
  const stat = (label: string, v: React.ReactNode, warn?: boolean) => (
    <div className="rounded-2xl border border-border bg-card p-4"><div className="text-xs font-bold uppercase tracking-wide text-muted">{label}</div><div className={cn("mt-1 text-2xl font-extrabold", warn && "text-danger")}>{v}</div></div>
  );
  return (
    <div className="space-y-5">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />Students</Link>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-2xl font-extrabold text-primary">{s.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{s.name}</h1>
          <p className="text-sm text-muted">Class 6{d.section.replace(/^6/, "")} · Roll {s.roll_no}{s.parent_name && ` · Parent: ${s.parent_name}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><Button variant="success"><MessageCircle className="h-4 w-4" />WhatsApp parent</Button></a>}
          {wa && <a href={`tel:+${wa}`}><Button variant="outline" size="icon" aria-label="Call parent"><Phone className="h-4 w-4" /></Button></a>}
          <Link href={`/students/${s.id}/report`}><Button variant="outline"><FileText className="h-4 w-4" />Report card</Button></Link>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat("Average", d.overall != null ? `${Math.round(d.overall)}%` : "–", d.overall != null && d.overall < d.threshold)}
        {stat("Attendance", d.attendance.pct != null ? `${d.attendance.pct}%` : "–", d.attendance.pct != null && d.attendance.pct < 75)}
        {stat("Tests taken", d.rows.filter((r) => r.status === "present").length)}
        {stat("Missed", d.rows.filter((r) => r.status === "absent" || r.status === "not_submitted").length)}
      </div>
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Progress over time</CardTitle></CardHeader>
          <CardBody>{d.rows.some((r) => r.pct != null) ? <TrendChart threshold={d.threshold} data={d.rows.map((r) => ({ label: r.name.length > 14 ? r.name.slice(0, 13) + "…" : r.name, pct: r.pct }))} /> : <p className="text-sm text-muted">No marks yet.</p>}</CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Teacher notes</CardTitle></CardHeader>
          <CardBody><NotesEditor id={s.id} initial={s.notes ?? ""} /></CardBody>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Marks</CardTitle></CardHeader>
        <CardBody className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-bg-soft text-left text-xs uppercase tracking-wide text-muted"><tr><th className="p-3">Test</th><th className="p-3">Subject</th><th className="p-3">Date</th><th className="p-3 text-right">Score</th><th className="p-3 text-right">%</th></tr></thead>
            <tbody>{[...d.rows].reverse().map((r) => {
              const sub = d.ctx.subjects.find((x) => x.id === r.subject_id);
              const st = subjectStyle(sub?.color);
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3 font-semibold"><Link href={`/marks?test=${r.id}`} className="hover:text-primary">{r.name}</Link></td>
                  <td className="p-3"><Badge className={cn(st.soft, st.text)}>{sub?.name ?? "—"}</Badge></td>
                  <td className="p-3 text-muted">{formatDate(r.date, { day: "numeric", month: "short" })}</td>
                  <td className="p-3 text-right tabular-nums">{r.status === "absent" ? <Badge tone="warning">Absent</Badge> : r.status === "not_submitted" ? <Badge tone="warning">Not submitted</Badge> : r.score != null ? `${r.score} / ${r.max}` : "–"}</td>
                  <td className={cn("p-3 text-right font-bold tabular-nums", r.pct != null && r.pct < d.threshold && "text-danger")}>{r.pct != null ? `${Math.round(r.pct)}%` : ""}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </CardBody>
      </Card>
      <Card>
        <CardHeader><CardTitle>Attendance (recent)</CardTitle><span className="text-sm text-muted">{d.attendance.present} of {d.attendance.total} days</span></CardHeader>
        <CardBody>
          {d.attendance.total ? (
            <div className="flex flex-wrap gap-1.5">{d.attendance.list.slice(0, 40).reverse().map((a) => (
              <div key={a.date} title={`${formatDate(a.date, { day: "numeric", month: "short" })}: ${a.status}`} className={cn("flex h-9 w-9 flex-col items-center justify-center rounded-lg text-[10px] font-bold", a.status === "present" ? "bg-success/15 text-success" : a.status === "late" ? "bg-warning/15 text-warning" : "bg-danger/15 text-danger")}>
                <span>{new Date(a.date).getDate()}</span><span>{a.status[0].toUpperCase()}</span>
              </div>
            ))}</div>
          ) : <p className="text-sm text-muted">No attendance marked yet.</p>}
        </CardBody>
      </Card>
    </div>
  );
}
