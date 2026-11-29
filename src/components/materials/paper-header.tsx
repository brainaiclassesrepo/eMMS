"use client";
import { useApp } from "@/components/app-context";
import { Logo } from "@/components/shell/logo";

export function PaperHeader({ title, subject, maxMarks, time, extra, setLabel, blank = true }: { blank?: boolean; title: string; subject?: string; maxMarks?: number | null; time?: number | null; extra?: React.ReactNode; setLabel?: string }) {
  const { school, className } = useApp();
  return (
    <header className="mb-5 border-b-2 border-fg/80 pb-3">
      <div className="flex items-center gap-3">
        {school.logo_url ? <img src={school.logo_url} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <Logo size={52} />}
        <div className="flex-1 text-center">
          <div className="text-xl font-extrabold uppercase tracking-wide">{school.name}</div>
          <div className="text-sm font-semibold">{className}{subject ? ` · ${subject}` : ""} · {school.academic_year}</div>
          <div className="mt-0.5 text-lg font-bold">{title}{setLabel ? ` — Set ${setLabel}` : ""}</div>
        </div>
        <div className="w-14" />
      </div>
      {(maxMarks || time) && (
        <div className="mt-2 flex justify-between text-sm font-bold">
          <span>{time ? `Time: ${time >= 60 ? `${Math.floor(time / 60)} hr ${time % 60 ? `${time % 60} min` : ""}` : `${time} min`}` : ""}</span>
          <span>{maxMarks ? `Max. Marks: ${maxMarks}` : ""}</span>
        </div>
      )}
      {blank && <div className="mt-2 grid grid-cols-3 gap-4 text-sm"><span>Name: ________________</span><span>Roll No.: ______</span><span>Section: ______</span></div>}
      {extra}
    </header>
  );
}
