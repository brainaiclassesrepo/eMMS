"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/app-context";
import type { Student } from "@/lib/types";
import { saveStudent } from "./actions";

export function StudentDialog({ open, onClose, student, defaultSection }: { open: boolean; onClose: () => void; student?: Student | null; defaultSection?: string }) {
  const { sections } = useApp();
  const [f, setF] = useState(() => ({
    section_id: student?.section_id ?? defaultSection ?? sections[0]?.id ?? "", roll_no: student?.roll_no ?? "", name: student?.name ?? "",
    parent_name: student?.parent_name ?? "", parent_whatsapp: student?.parent_whatsapp ?? "",
  }));
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveStudent({ ...f, id: student?.id, roll_no: Number(f.roll_no), notes: student?.notes ?? null });
      if (!r.ok) return toast(r.error, "error");
      toast(student ? "Saved" : "Student added");
      onClose();
      router.refresh();
    });
  }
  return (
    <Dialog open={open} onClose={onClose} title={student ? "Edit student" : "Add student"}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Section"><Select value={f.section_id} onChange={(e) => set("section_id", e.target.value)}>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Roll no."><Input type="number" min={1} required value={f.roll_no} onChange={(e) => set("roll_no", e.target.value)} /></Field>
        </div>
        <Field label="Student name"><Input required value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Parent name"><Input value={f.parent_name} onChange={(e) => set("parent_name", e.target.value)} /></Field>
        <Field label="Parent WhatsApp" hint="With country code, e.g. 919812345678"><Input inputMode="tel" value={f.parent_whatsapp} onChange={(e) => set("parent_whatsapp", e.target.value)} /></Field>
        <Button type="submit" loading={pending} className="w-full">{student ? "Save" : "Add student"}</Button>
      </form>
    </Dialog>
  );
}
