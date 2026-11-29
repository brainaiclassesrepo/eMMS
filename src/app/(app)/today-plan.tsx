"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { subjectStyle } from "@/lib/subjects";
import { setPlanDone } from "./planner/actions";

type P = { id: string; done: boolean; topic: string | null; subject: string; color: string | null; chapter?: { id: string; number: number; title: string }; section: string | null; materials: number };

export function TodayPlan({ plans }: { plans: P[] }) {
  const [, start] = useTransition();
  const router = useRouter();
  if (!plans.length) return <Link href="/planner" className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm font-semibold text-muted hover:border-primary hover:text-primary"><Plus className="h-4 w-4" />Nothing planned for today. Plan your lessons.</Link>;
  return (
    <ul className="space-y-2">{plans.map((p) => {
      const st = subjectStyle(p.color as never);
      return (
        <li key={p.id} className={cn("flex items-center gap-3 rounded-xl border-l-4 bg-bg-soft/60 p-3", st.border, p.done && "opacity-60")}>
          <input type="checkbox" checked={p.done} onChange={(e) => start(async () => { await setPlanDone(p.id, e.target.checked); router.refresh(); })} className="h-5 w-5 accent-[var(--primary)]" aria-label="Done" />
          <div className="min-w-0 flex-1">
            <div className={cn("text-xs font-bold", st.text)}>{p.subject}{p.section && ` · ${p.section}`}</div>
            <div className={cn("font-semibold", p.done && "line-through")}>{p.chapter ? `Ch ${p.chapter.number} ${p.chapter.title}` : p.topic}</div>
            {p.chapter && p.topic && <div className="text-xs text-muted">{p.topic}</div>}
          </div>
          {p.chapter && <Link href={`/create/explainer?chapters=${p.chapter.id}`} className="text-xs font-semibold text-primary">Explain</Link>}
          {p.materials > 0 && <span className="text-xs text-muted">{p.materials} material(s)</span>}
        </li>
      );
    })}</ul>
  );
}
