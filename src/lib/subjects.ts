import { Calculator, FlaskConical, BookOpen, Languages, Globe2, ScrollText, type LucideIcon } from "lucide-react";

export type SubjectColor = "maths" | "science" | "english" | "hindi" | "ss" | "sanskrit";

export const SUBJECT_STYLE: Record<SubjectColor, { text: string; bg: string; soft: string; border: string; icon: LucideIcon; hex: string }> = {
  maths: { text: "text-maths", bg: "bg-maths", soft: "bg-maths-soft", border: "border-maths", icon: Calculator, hex: "#2563eb" },
  science: { text: "text-science", bg: "bg-science", soft: "bg-science-soft", border: "border-science", icon: FlaskConical, hex: "#16a34a" },
  english: { text: "text-english", bg: "bg-english", soft: "bg-english-soft", border: "border-english", icon: BookOpen, hex: "#7c3aed" },
  hindi: { text: "text-hindi", bg: "bg-hindi", soft: "bg-hindi-soft", border: "border-hindi", icon: Languages, hex: "#ea580c" },
  ss: { text: "text-ss", bg: "bg-ss", soft: "bg-ss-soft", border: "border-ss", icon: Globe2, hex: "#92400e" },
  sanskrit: { text: "text-sanskrit", bg: "bg-sanskrit", soft: "bg-sanskrit-soft", border: "border-sanskrit", icon: ScrollText, hex: "#f59e0b" },
};

export function subjectStyle(color?: string | null) {
  return SUBJECT_STYLE[(color as SubjectColor) ?? "maths"] ?? SUBJECT_STYLE.maths;
}
