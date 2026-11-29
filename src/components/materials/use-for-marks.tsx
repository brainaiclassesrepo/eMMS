"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { todayISO } from "@/lib/utils";
import type { Material } from "@/lib/types";
import { createAssessmentFromExam } from "@/app/(app)/materials/actions";

export function UseForMarksButton({ material, content }: { material: Material; content: unknown }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const total = (content as { blueprint?: { total_marks?: number } })?.blueprint?.total_marks;
  function go() {
    start(async () => {
      const r = await createAssessmentFromExam(material.id, date);
      if (!r.ok || !r.data) return toast(r.ok ? "Could not create" : r.error, "error");
      toast("Marks sheet ready");
      router.push(`/marks?test=${r.data.id}`);
    });
  }
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><ClipboardList className="h-4 w-4" />Use for marks</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Use this paper for marks">
        <div className="space-y-3">
          <p className="text-sm text-muted">Creates a test called <b className="text-fg">{material.title}</b> out of <b className="text-fg">{total ?? "?"}</b> marks, linked to these chapters so results show chapter-wise.</p>
          <Field label="Test date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Button onClick={go} loading={pending} className="w-full">Create marks sheet</Button>
        </div>
      </Dialog>
    </>
  );
}
