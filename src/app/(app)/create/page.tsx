import Link from "next/link";
import { Sparkles, ClipboardList, GraduationCap, Presentation, NotebookPen, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Create" };

const TOOLS = [
  { href: "/create/worksheet", title: "Worksheet", desc: "MCQ, fill-ups, word problems and more, with a two-level answer key.", icon: ClipboardList, grad: "from-sky-500 to-indigo-500" },
  { href: "/create/exam", title: "Exam paper", desc: "CBSE-pattern blueprint, sections, Set A/B, and link to marks.", icon: GraduationCap, grad: "from-rose-500 to-orange-500" },
  { href: "/create/explainer", title: "Visual explainer", desc: "A picture-rich lesson with figures, examples and projector mode.", icon: Presentation, grad: "from-emerald-500 to-teal-500" },
  { href: "/create/cheat-sheet", title: "Cheat sheet", desc: "One-page revision: key words, formulas, tricks and self-check.", icon: NotebookPen, grad: "from-amber-500 to-yellow-500" },
];

export default function CreatePage() {
  return (
    <>
      <PageHeader title="Create" subtitle="Everything is made from your Class 6 chapters only" icon={<Sparkles className="h-6 w-6" />} />
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="group relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl">
            <div className={`absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br ${t.grad} opacity-15 transition-transform group-hover:scale-125`} />
            <div className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${t.grad} text-white shadow-lg`}><t.icon className="h-7 w-7" /></div>
            <h2 className="text-xl font-extrabold">{t.title}</h2>
            <p className="mt-1 text-sm text-muted">{t.desc}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary">Start <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </Link>
        ))}
      </div>
    </>
  );
}
