"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, X, Send, Loader2, ArrowRight, Check, RotateCcw, Sparkles } from "lucide-react";
import { postStream } from "@/lib/stream-client";
import { cn } from "@/lib/utils";

type Ctx = { open: boolean; toggle: () => void; setOpen: (v: boolean) => void };
const AssistantCtx = createContext<Ctx>({ open: false, toggle: () => {}, setOpen: () => {} });

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((o) => !o), []);
  return <AssistantCtx.Provider value={{ open, toggle, setOpen }}>{children}</AssistantCtx.Provider>;
}
export const useAssistant = () => useContext(AssistantCtx);

type Msg = { role: "user" | "assistant"; text: string; url?: string | null; label?: string; summary?: string | null; error?: boolean };
const KEY = "emms-assistant";
const SUGGESTIONS = [
  "Make a 20-mark test on chapters 2 and 3 of maths with 5 MCQs",
  "Worksheet on fractions with 5 MCQs and 3 word problems, easy",
  "Explain chapter 6 of maths for my class",
  "Cheat sheet for science chapter 1",
  "Write a holiday notice for parents in Hindi and English",
];

export function AssistantPanel() {
  const { open, setOpen } = useAssistant();
  const router = useRouter();
  const path = usePathname();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [stages, setStages] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try { const s = sessionStorage.getItem(KEY); if (s) setMsgs(JSON.parse(s)); } catch {}
  }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20))); } catch {} }, [msgs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, stages]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 250); }, [open]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: t }];
    setMsgs(next); setInput(""); setBusy(true); setStages([]);
    try {
      const r = (await postStream("/api/assistant", { page: path, messages: next.filter((m) => !m.error).slice(-10).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) })) },
        (e) => { if (e.stage) setStages((s) => [...s, e.stage!]); })) as { reply: string; url: string | null; label: string; summary: string | null };
      setMsgs((m) => [...m, { role: "assistant", text: r.reply, url: r.url, label: r.label, summary: r.summary }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: (e as Error).message, error: true }]);
    } finally { setBusy(false); setStages([]); }
  }

  function go(url: string) {
    router.push(url);
    if (window.innerWidth < 1024) setOpen(false);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
          className="no-print fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-border bg-card shadow-2xl sm:w-[400px]" aria-label="AI Assistant">
          <div className="flex items-center gap-2 border-b border-border p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-rose-500 text-white"><Bot className="h-5 w-5" /></span>
            <div className="flex-1"><div className="font-bold leading-tight">AI Assistant</div><div className="text-xs text-muted">I fill in the forms. You check and press Generate.</div></div>
            {msgs.length > 0 && <button onClick={() => setMsgs([])} className="rounded-full p-2 text-muted hover:bg-bg-soft" aria-label="New chat" title="New chat"><RotateCcw className="h-4 w-4" /></button>}
            <button onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-bg-soft" aria-label="Close assistant"><X className="h-5 w-5" /></button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {msgs.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-muted">Tell me what you need in your own words, in English or Hindi. For example:</p>
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="flex w-full items-start gap-2 rounded-xl border border-border bg-card-2 p-3 text-left text-sm hover:border-primary">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{s}
                  </button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm", m.role === "user" ? "rounded-br-md bg-primary text-primary-fg" : m.error ? "rounded-bl-md bg-danger/10 text-danger" : "rounded-bl-md bg-bg-soft")}>
                  <div className="whitespace-pre-line">{m.text}</div>
                  {m.summary && <div className="mt-1.5 text-xs text-muted">📖 {m.summary}</div>}
                  {m.url && (
                    <button onClick={() => go(m.url!)} className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-sm font-bold text-primary shadow-sm hover:shadow">
                      {m.label}<ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="rounded-2xl rounded-bl-md bg-bg-soft px-3.5 py-2.5 text-sm">
                {(stages.length ? stages : ["Starting"]).map((s, i, arr) => (
                  <div key={i} className="flex items-center gap-2 py-0.5">
                    {i === arr.length - 1 ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> : <Check className="h-3.5 w-3.5 text-success" />}
                    <span className={i === arr.length - 1 ? "font-semibold" : "text-muted"}>{s}</span>
                  </div>
                ))}
              </div>
            )}
            <div ref={end} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder="Ask anything… e.g. a 20-mark test on ch 2 and 3"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-border bg-bg px-3 py-2.5 text-sm focus:border-primary focus:outline-none" />
            <button type="submit" disabled={busy || !input.trim()} className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-fg disabled:opacity-40" aria-label="Send">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
