"use client";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export function Chip({ selected, onClick, children, className, color }: { selected?: boolean; onClick?: () => void; children: React.ReactNode; className?: string; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-all",
        selected ? "border-primary bg-primary-soft text-primary" : "border-border bg-card text-fg/80 hover:bg-bg-soft",
        className
      )}
      style={selected && color ? { borderColor: color, color } : undefined}
    >
      {selected && <Check className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}
