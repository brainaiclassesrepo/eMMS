"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Upload, Search, Pencil, Trash2, MessageCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn } from "@/lib/utils";
import type { Student } from "@/lib/types";
import { StudentDialog } from "./student-dialog";
import { ImportDialog } from "./import-dialog";
import { deleteStudent } from "./actions";

type Row = Student & { avg: number | null; attendance: number | null };

export function Pct({ v, threshold }: { v: number | null; threshold: number }) {
  if (v == null) return <span className="text-muted">–</span>;
  return <span className={cn("font-bold tabular-nums", v < threshold ? "text-danger" : v >= 75 ? "text-success" : "")}>{Math.round(v)}%</span>;
}

export function StudentsClient({ rows, threshold }: { rows: Row[]; threshold: number }) {
  const { sections } = useApp();
  const [sec, setSec] = useState<string>("all");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Student | null | undefined>(undefined);
  const [imp, setImp] = useState(false);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const secName = (id: string) => sections.find((s) => s.id === id)?.name ?? "";
  const list = useMemo(() => rows
    .filter((r) => (sec === "all" || r.section_id === sec) && (!q || r.name.toLowerCase().includes(q.toLowerCase()) || String(r.roll_no) === q))
    .sort((a, b) => secName(a.section_id).localeCompare(secName(b.section_id)) || a.roll_no - b.roll_no),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [rows, sec, q]);

  function remove(s: Row) {
    if (!confirm(`Delete ${s.name}? Their marks and attendance will also be deleted. This cannot be undone.`)) return;
    start(async () => { const r = await deleteStudent(s.id); if (!r.ok) toast(r.error, "error"); else { toast("Deleted"); router.refresh(); } });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={sec} onChange={setSec} options={[{ value: "all", label: `All (${rows.length})` }, ...sections.map((s) => ({ value: s.id, label: `${s.name} (${rows.filter((r) => r.section_id === s.id).length})` }))]} />
        <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or roll no." className="pl-9" /></div>
        <Button variant="outline" onClick={() => setImp(true)}><Upload className="h-4 w-4" />Import</Button>
        <Button onClick={() => setEdit(null)}><Plus className="h-4 w-4" />Add student</Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Plus className="h-9 w-9" />} title="No students yet" hint="Add students one by one, or import the whole class from a CSV or Excel file." action={<Button onClick={() => setImp(true)}><Upload className="h-4 w-4" />Import students</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-soft text-left text-xs uppercase tracking-wide text-muted">
                <tr><th className="p-3">Roll</th><th className="p-3">Name</th><th className="p-3">Sec</th><th className="hidden p-3 md:table-cell">Parent</th><th className="p-3 text-right">Avg</th><th className="p-3 text-right">Attend.</th><th className="p-3" /></tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className="border-t border-border hover:bg-bg-soft/50">
                    <td className="p-3 tabular-nums text-muted">{s.roll_no}</td>
                    <td className="p-3"><Link href={`/students/${s.id}`} className="font-semibold hover:text-primary">{s.name}</Link>
                      {s.avg != null && s.avg < threshold && <AlertTriangle className="ml-1.5 inline h-3.5 w-3.5 text-danger" aria-label="Needs attention" />}</td>
                    <td className="p-3">{secName(s.section_id)}</td>
                    <td className="hidden p-3 text-muted md:table-cell">{s.parent_name}{s.parent_whatsapp && <a href={`https://wa.me/${s.parent_whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="ml-2 inline-flex text-success" aria-label="WhatsApp parent"><MessageCircle className="h-4 w-4" /></a>}</td>
                    <td className="p-3 text-right"><Pct v={s.avg} threshold={threshold} /></td>
                    <td className="p-3 text-right"><Pct v={s.attendance} threshold={75} /></td>
                    <td className="whitespace-nowrap p-3 text-right">
                      <button className="rounded-lg p-1.5 text-muted hover:bg-bg-soft hover:text-fg" aria-label="Edit" onClick={() => setEdit(s)}><Pencil className="h-4 w-4" /></button>
                      <button className="rounded-lg p-1.5 text-muted hover:bg-bg-soft hover:text-danger" aria-label="Delete" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {edit !== undefined && <StudentDialog open onClose={() => setEdit(undefined)} student={edit} defaultSection={sec !== "all" ? sec : undefined} />}
      <ImportDialog open={imp} onClose={() => setImp(false)} />
    </div>
  );
}
