"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, X } from "lucide-react";

type Ctx = { open: boolean; toggle: () => void; setOpen: (v: boolean) => void };
const AssistantCtx = createContext<Ctx>({ open: false, toggle: () => {}, setOpen: () => {} });

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((o) => !o), []);
  return <AssistantCtx.Provider value={{ open, toggle, setOpen }}>{children}</AssistantCtx.Provider>;
}
export const useAssistant = () => useContext(AssistantCtx);

export function AssistantPanel() {
  const { open, setOpen } = useAssistant();
  return (
    <AnimatePresence>
      {open && (
        <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
          className="no-print fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-border bg-card shadow-2xl sm:w-[400px]" aria-label="AI Assistant">
          <div className="flex items-center justify-between border-b border-border p-4">
            <div className="flex items-center gap-2 font-bold"><Bot className="h-5 w-5 text-primary" /> AI Assistant</div>
            <button onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-bg-soft" aria-label="Close assistant"><X className="h-5 w-5" /></button>
          </div>
          <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted">The assistant arrives in step 11.</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
