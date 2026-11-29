import type { QuestionType } from "@/lib/ai/schemas";

export type ExamType = "class_test" | "unit_test" | "periodic_test" | "half_yearly" | "annual";
export type BpItem = { type: QuestionType; count: number; marks_each: number };
export type BpSection = { name: string; title?: string; items: BpItem[] };
export type BP = { exam_type: ExamType; duration_min: number; total_marks: number; sections: BpSection[]; sets: "one" | "shuffled" | "different"; instructions: string[] };

export const EXAM_LABEL: Record<ExamType, string> = {
  class_test: "Class test", unit_test: "Unit test", periodic_test: "Periodic test", half_yearly: "Half-yearly exam", annual: "Annual exam",
};

const INSTR = [
  "All questions are compulsory.",
  "Read each question carefully before answering.",
  "Write neatly and show your working for calculations.",
];

/** CBSE-style starting blueprints; teachers can change anything. */
export const PRESETS: Record<ExamType, BP> = {
  class_test: {
    exam_type: "class_test", duration_min: 40, total_marks: 20, sets: "one", instructions: INSTR,
    sections: [
      { name: "A", title: "Objective", items: [{ type: "mcq", count: 5, marks_each: 1 }, { type: "fill_blank", count: 3, marks_each: 1 }] },
      { name: "B", title: "Short answer", items: [{ type: "short", count: 3, marks_each: 2 }] },
      { name: "C", title: "Long answer", items: [{ type: "word_problem", count: 2, marks_each: 3 }] },
    ],
  },
  unit_test: {
    exam_type: "unit_test", duration_min: 60, total_marks: 25, sets: "one", instructions: INSTR,
    sections: [
      { name: "A", title: "Objective", items: [{ type: "mcq", count: 5, marks_each: 1 }, { type: "assertion_reason", count: 1, marks_each: 1 }, { type: "true_false", count: 2, marks_each: 1 }] },
      { name: "B", title: "Short answer", items: [{ type: "short", count: 4, marks_each: 2 }] },
      { name: "C", title: "Long answer", items: [{ type: "long", count: 1, marks_each: 5 }, { type: "case_based", count: 1, marks_each: 4 }] },
    ],
  },
  periodic_test: {
    exam_type: "periodic_test", duration_min: 90, total_marks: 40, sets: "one", instructions: INSTR,
    sections: [
      { name: "A", title: "Objective", items: [{ type: "mcq", count: 8, marks_each: 1 }, { type: "assertion_reason", count: 2, marks_each: 1 }] },
      { name: "B", title: "Very short answer", items: [{ type: "short", count: 5, marks_each: 2 }] },
      { name: "C", title: "Short answer", items: [{ type: "word_problem", count: 4, marks_each: 3 }] },
      { name: "D", title: "Long answer / case", items: [{ type: "long", count: 1, marks_each: 4 }, { type: "case_based", count: 1, marks_each: 4 }] },
    ],
  },
  half_yearly: {
    exam_type: "half_yearly", duration_min: 180, total_marks: 80, sets: "one", instructions: [...INSTR, "The paper has five sections A, B, C, D and E."],
    sections: [
      { name: "A", title: "Objective", items: [{ type: "mcq", count: 18, marks_each: 1 }, { type: "assertion_reason", count: 2, marks_each: 1 }] },
      { name: "B", title: "Very short answer", items: [{ type: "short", count: 5, marks_each: 2 }] },
      { name: "C", title: "Short answer", items: [{ type: "word_problem", count: 6, marks_each: 3 }] },
      { name: "D", title: "Long answer", items: [{ type: "long", count: 4, marks_each: 5 }] },
      { name: "E", title: "Case based", items: [{ type: "case_based", count: 3, marks_each: 4 }] },
    ],
  },
  annual: {
    exam_type: "annual", duration_min: 180, total_marks: 80, sets: "one", instructions: [...INSTR, "The paper has five sections A, B, C, D and E."],
    sections: [
      { name: "A", title: "Objective", items: [{ type: "mcq", count: 18, marks_each: 1 }, { type: "assertion_reason", count: 2, marks_each: 1 }] },
      { name: "B", title: "Very short answer", items: [{ type: "short", count: 5, marks_each: 2 }] },
      { name: "C", title: "Short answer", items: [{ type: "word_problem", count: 6, marks_each: 3 }] },
      { name: "D", title: "Long answer", items: [{ type: "long", count: 4, marks_each: 5 }] },
      { name: "E", title: "Case based", items: [{ type: "case_based", count: 3, marks_each: 4 }] },
    ],
  },
};

export const bpMarks = (bp: Pick<BP, "sections">) => bp.sections.reduce((s, sec) => s + sec.items.reduce((a, i) => a + i.count * i.marks_each, 0), 0);

const OBJECTIVE: QuestionType[] = ["mcq", "fill_blank", "true_false", "match", "one_word", "assertion_reason"];
const LONG: QuestionType[] = ["long", "word_problem", "case_based", "diagram"];

/** Builds sections A/B/C from a flat "type:count:marks,…" list (used by the AI Assistant's links). */
export function blueprintFromItems(base: BP, items: string): BP {
  const parsed = items.split(",").map((p) => p.split(":")).map(([t, c, m]) => ({ type: t as QuestionType, count: Math.max(0, Math.min(30, Number(c) || 0)), marks_each: Number(m) || 1 }))
    .filter((i) => i.count > 0 && /^[a-z_]+$/.test(i.type));
  if (!parsed.length) return base;
  const groups: BpSection[] = [
    { name: "A", title: "Objective", items: parsed.filter((i) => OBJECTIVE.includes(i.type)) },
    { name: "B", title: "Short answer", items: parsed.filter((i) => !OBJECTIVE.includes(i.type) && !LONG.includes(i.type)) },
    { name: "C", title: "Long answer", items: parsed.filter((i) => LONG.includes(i.type)) },
  ].filter((s) => s.items.length).map((s, i) => ({ ...s, name: "ABCDE"[i] }));
  return { ...base, sections: groups };
}
