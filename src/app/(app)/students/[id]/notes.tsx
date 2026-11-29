"use client";
import { useState, useTransition } from "react";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { saveNotes } from "../actions";

export function NotesEditor({ id, initial }: { id: string; initial: string }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="space-y-2">
      <Textarea rows={6} value={v} onChange={(e) => setV(e.target.value)} placeholder="Strengths, concerns, talks with parents…" />
      <Button size="sm" disabled={v === saved} loading={pending} onClick={() => start(async () => { const r = await saveNotes(id, v); if (!r.ok) toast(r.error, "error"); else { setSaved(v); toast("Notes saved"); } })}>Save notes</Button>
    </div>
  );
}
