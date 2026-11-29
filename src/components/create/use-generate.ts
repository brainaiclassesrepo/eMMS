"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { postStream } from "@/lib/stream-client";
import type { Stage } from "./generate-overlay";

export function useGenerate() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [stages, setStages] = useState<Stage[]>([]);
  const [error, setError] = useState<string | null>(null);
  async function run(body: unknown) {
    setOpen(true);
    setError(null);
    setStages([{ stage: "Starting" }]);
    try {
      const result = (await postStream("/api/generate", body, (e) => { if (e.stage) setStages((s) => [...s, { stage: e.stage!, detail: e.detail }]); })) as { id: string };
      setStages((s) => [...s, { stage: "Ready!" }]);
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.6 } });
      router.push(`/materials/${result.id}`);
      router.refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return { open, stages, error, run, close: () => setOpen(false) };
}
