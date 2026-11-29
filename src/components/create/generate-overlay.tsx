"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Stage = { stage: string; detail?: string };

export function GenerateOverlay({ open, stages, error, onClose }: { open: boolean; stages: Stage[]; error: string | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl" role="status" aria-live="polite">
            <div className="mb-4 flex items-center gap-3">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-rose-500 text-white">
                {error ? <AlertTriangle className="h-6 w-6" /> : <Sparkles className="h-6 w-6 animate-pulse" />}
              </div>
              <div><div className="text-lg font-extrabold">{error ? "Something went wrong" : "Creating…"}</div><div className="text-sm text-muted">Using only your selected chapters</div></div>
            </div>
            <ol className="space-y-2">
              {stages.map((s, i) => {
                const done = i < stages.length - 1 || !!error;
                return (
                  <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-start gap-3">
                    <span className={done ? "mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-success text-white" : "mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-primary"}>
                      {done ? <Check className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}
                    </span>
                    <div><div className="font-semibold">{s.stage}</div>{s.detail && <div className="text-xs text-muted">{s.detail}</div>}</div>
                  </motion.li>
                );
              })}
            </ol>
            {error && (<><p className="mt-4 rounded-xl bg-danger/10 p-3 text-sm font-semibold text-danger">{error}</p><Button className="mt-4 w-full" variant="outline" onClick={onClose}>Close</Button></>)}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
