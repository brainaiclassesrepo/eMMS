"use client";
import { cn } from "@/lib/utils";

const TONES = ["var(--maths)", "var(--science)", "var(--english)", "var(--hindi)", "var(--accent)", "var(--ss)"];

type B = { label: string; children: string[] }[];
function Row({ items, offset, big }: { items: B; offset: number; big?: boolean }) {
  return (
    <div className={cn("grid gap-3", items.length >= 3 ? "sm:grid-cols-3" : items.length === 2 ? "sm:grid-cols-2" : "")}>
      {items.map((b, i) => {
        const tone = TONES[(i + offset) % TONES.length];
        return (
          <div key={i} className="break-inside-avoid rounded-2xl border-2 p-3" style={{ borderColor: tone, background: `color-mix(in oklab, ${tone} 7%, transparent)` }}>
            <div className={cn("font-extrabold", big ? "text-2xl" : "text-base")} style={{ color: tone }}>{b.label}</div>
            <ul className={cn("mt-1 space-y-0.5", big ? "text-xl" : "text-sm")}>{b.children.map((c, j) => <li key={j}>• {c}</li>)}</ul>
          </div>
        );
      })}
    </div>
  );
}

/** Big idea in the middle, branches around it. Pure HTML so it prints and scales. */
export function ConceptMap({ center, branches, big }: { center: string; branches: { label: string; children: string[] }[]; big?: boolean }) {
  const top = branches.slice(0, Math.ceil(branches.length / 2));
  const bottom = branches.slice(top.length);
  return (
    <div className="space-y-3">
      <Row items={top} offset={0} big={big} />
      <div className="flex items-center gap-3">
        <div className="h-0.5 flex-1 bg-primary/30" />
        <div className={cn("rounded-full bg-primary px-6 py-3 text-center font-extrabold text-primary-fg shadow-lg", big ? "text-3xl" : "text-lg")}>{center}</div>
        <div className="h-0.5 flex-1 bg-primary/30" />
      </div>
      <Row items={bottom} offset={top.length} big={big} />
    </div>
  );
}
