"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileUp } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import { cn } from "@/lib/utils";
import { importStudents } from "./actions";

type Raw = { roll_no?: string; name: string; section?: string; parent_name?: string; parent_whatsapp?: string };

export function downloadTemplate() {
  const csv = "Roll No,Name,Section,Parent Name,Parent WhatsApp\n1,Aarav Sharma,6A,Rakesh Sharma,919812345678\n2,Diya Verma,6B,Sunita Verma,919876543210\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "emms-students-template.csv";
  a.click();
}

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { sections } = useApp();
  const [rows, setRows] = useState<Raw[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const findSection = (s?: string) => {
    const k = (s ?? "").toUpperCase().replace(/\s|-/g, "");
    return sections.find((x) => x.name.toUpperCase() === k || x.name.toUpperCase().endsWith(k) && k.length > 0) ?? (sections.length === 1 ? sections[0] : undefined);
  };
  const checked = (rows ?? []).map((r, i) => {
    const sec = findSection(r.section);
    const roll = Number(r.roll_no) || i + 1;
    const problem = !sec ? `Unknown section "${r.section ?? ""}"` : null;
    return { ...r, sec, roll, problem };
  });
  const good = checked.filter((r) => !r.problem);

  async function pick(file: File) {
    setBusy(true);
    const fd = new FormData(); fd.append("file", file);
    const res = await fetch("/api/students/parse", { method: "POST", body: fd });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) return toast(j.error ?? "Could not read the file", "error");
    setRows(j.rows);
  }
  function save() {
    start(async () => {
      const r = await importStudents(good.map((x) => ({ section_id: x.sec!.id, roll_no: x.roll, name: x.name, parent_name: x.parent_name, parent_whatsapp: x.parent_whatsapp })));
      if (!r.ok) return toast(r.error, "error");
      toast(`${r.data?.count} students imported`);
      setRows(null); onClose(); router.refresh();
    });
  }
  return (
    <Dialog open={open} onClose={() => { setRows(null); onClose(); }} title="Import students">
      {!rows ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Upload a CSV or Excel (.xlsx) file with columns <b>Roll No, Name, Section, Parent Name, Parent WhatsApp</b>. Students with the same section and roll number are updated.</p>
          <Button variant="outline" onClick={downloadTemplate}><Download className="h-4 w-4" />Download template</Button>
          <label className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border p-8 text-center hover:border-primary", busy && "opacity-60")}>
            <FileUp className="h-8 w-8 text-primary" />
            <span className="font-semibold">{busy ? "Reading…" : "Choose file"}</span>
            <input type="file" accept=".csv,.xlsx" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm"><b>{good.length}</b> ready to import{checked.length > good.length && <>, <b className="text-danger">{checked.length - good.length}</b> with problems (skipped)</>}.</p>
          <div className="max-h-72 overflow-auto rounded-xl border border-border text-sm">
            <table className="w-full">
              <thead className="sticky top-0 bg-bg-soft text-left text-xs text-muted"><tr><th className="p-2">Sec</th><th className="p-2">Roll</th><th className="p-2">Name</th><th className="p-2">Parent</th></tr></thead>
              <tbody>{checked.map((r, i) => (
                <tr key={i} className={cn("border-t border-border", r.problem && "bg-danger/10")}>
                  <td className="p-2">{r.sec?.name ?? "?"}</td><td className="p-2">{r.roll}</td>
                  <td className="p-2">{r.name}{r.problem && <div className="text-xs text-danger">{r.problem}</div>}</td><td className="p-2 text-muted">{r.parent_name}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex gap-2"><Button variant="ghost" onClick={() => setRows(null)}>Back</Button><Button className="flex-1" disabled={!good.length} loading={pending} onClick={save}>Import {good.length} students</Button></div>
        </div>
      )}
    </Dialog>
  );
}
