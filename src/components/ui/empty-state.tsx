import { cn } from "@/lib/utils";

export function EmptyState({ icon, title, hint, action, className }: { icon: React.ReactNode; title: string; hint?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card-2 px-6 py-12 text-center", className)}>
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</div>
      <h3 className="text-lg font-bold">{title}</h3>
      {hint && <p className="mt-1 max-w-md text-sm text-muted">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
