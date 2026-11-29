import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { generateJSON } from "./gemini";
import { buildChapterContext, languageRule } from "./context";
import { verifyAnswers } from "./verify";
import { sanitizeFigures } from "./sanitize";
import {
  CheatSheetSchema, ExplainerSchema, QuestionListSchema, QuestionSchema, QUESTION_TYPE_LABEL, QUESTION_TYPES,
  type Question, type QuestionType,
} from "./schemas";
import type { Emit } from "./stream";

export const SelectionSchema = z.object({
  subject_id: z.string().uuid(),
  chapter_ids: z.array(z.string().uuid()).min(1).max(12),
  topics: z.array(z.string().max(120)).max(30).optional().default([]),
  weights: z.record(z.string(), z.number().min(0).max(100)).optional().default({}),
  section_ids: z.array(z.string().uuid()).optional().default([]),
  language: z.enum(["en", "hi", "bilingual"]).default("en"),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  title: z.string().max(150).optional(),
});
export type Selection = z.infer<typeof SelectionSchema>;

const QUESTION_RULES = `Question writing rules:
- Every question must be answerable from the chapter text. Match the chapter's own examples and vocabulary.
- mcq: exactly 4 options, one correct, plausible distractors; "answer" = the correct option's text.
- fill_blank: use "_____" for the blank. true_false: answer is "True" or "False".
- match: 4-5 pairs in "pairs" (left → correct right). one_word: answer is one word or number.
- word_problem: an everyday Indian situation (market, cricket, rangoli, train, school garden).
- diagram: include a "figure" that is accurate to the numbers in the question (labelled sides, units).
- case_based: a short "case_text" plus 2-4 "sub_questions"; the answer covers each sub-question.
- assertion_reason: fill "assertion" and "reason"; options are the standard 4 CBSE choices; answer is one of them.
- explanation_steps: 2-6 short numbered steps a child can follow alone; add "explanation_figure" when a picture helps.
- For EVERY question whose final answer is a number, fill "verify" with a plain arithmetic expression that computes it,
  the value, and the unit. The "answer" must state the same number with its unit.
- Spread questions across the chosen chapters by their weights, and set chapter_number on each.`;

function difficultyRule(d: Selection["difficulty"]) {
  return d === "mixed" ? "Mix difficulty: about 40% easy, 40% medium, 20% hard." : `Difficulty: ${d}.`;
}

function weightLine(sel: Selection, chapters: { id: string; number: number; title: string }[]) {
  const total = chapters.reduce((s, c) => s + (sel.weights[c.id] ?? 0), 0);
  if (!total) return `Split questions evenly across: ${chapters.map((c) => `Ch ${c.number} ${c.title}`).join(", ")}.`;
  return "Chapter weightage: " + chapters.map((c) => `Ch ${c.number} ${c.title} = ${Math.round(((sel.weights[c.id] ?? 0) / total) * 100)}%`).join(", ") + ".";
}

/** Generates questions of given types, verifies numeric answers by computing them, and repairs failures once. */
export async function generateQuestions(
  db: SupabaseClient,
  sel: Selection,
  plan: { type: QuestionType; count: number; marks: number }[],
  emit: Emit,
  extra = ""
): Promise<{ title: string; instructions: string[]; questions: Question[]; usage: { input: number; output: number } }> {
  emit({ stage: "Reading the chapters", detail: "Collecting the chapter text from your library" });
  const ctx = await buildChapterContext(db, sel.chapter_ids, { topics: sel.topics, weights: sel.weights });
  const wanted = plan.filter((p) => p.count > 0);
  const total = wanted.reduce((s, p) => s + p.count, 0);
  emit({ stage: "Writing questions", detail: `${total} questions from ${ctx.chapters.length} chapter(s)` });
  const { data, usage } = await generateJSON({
    schema: QuestionListSchema,
    context: ctx.text,
    prompt: [
      `Create exactly these questions for Class 6 ${ctx.chapters[0]?.subject ?? ""}:`,
      ...wanted.map((p) => `- ${p.count} × ${QUESTION_TYPE_LABEL[p.type]} (type "${p.type}"), ${p.marks} mark(s) each`),
      sel.topics.length ? `Focus on these topics: ${sel.topics.join(", ")}.` : "",
      weightLine(sel, ctx.chapters),
      difficultyRule(sel.difficulty),
      languageRule(sel.language),
      QUESTION_RULES,
      extra,
      `Give the paper a short title and 2-4 general instructions.`,
    ].filter(Boolean).join("\n"),
  });
  const questions = data.questions as Question[];
  emit({ stage: "Checking answers", detail: "Computing every maths answer to make sure it is right" });
  const bad = verifyAnswers(questions);
  let totalUsage = usage;
  if (bad.length) {
    emit({ stage: "Fixing answers", detail: `Re-working ${bad.length} answer(s) that didn't add up` });
    for (const i of bad) {
      try {
        const fixed = await repairQuestion(ctx.text, questions[i], sel);
        totalUsage = { input: totalUsage.input + fixed.usage.input, output: totalUsage.output + fixed.usage.output };
        const again = [fixed.question];
        verifyAnswers(again);
        questions[i] = { ...fixed.question, verified: again[0].verified === "ok" ? "fixed" : "check" };
      } catch {
        // keep the flagged question; the teacher sees a "check this" badge
      }
    }
  }
  questions.forEach((q, i) => { q.id = crypto.randomUUID(); sanitizeFigures(q); if (!q.chapter_number) q.chapter_number = ctx.chapters[i % ctx.chapters.length]?.number; });
  return { title: sel.title || data.title, instructions: data.instructions ?? [], questions, usage: totalUsage };
}

async function repairQuestion(context: string, q: Question, sel: Selection) {
  const { data, usage } = await generateJSON({
    schema: QuestionSchema,
    context,
    temperature: 0.2,
    prompt: `This Class 6 question's answer did not match when computed. Solve it again carefully step by step, then return the corrected question (same type and marks) with a correct "answer", "explanation_steps" and "verify".\n${languageRule(sel.language)}\n\nQuestion JSON:\n${JSON.stringify(q)}`,
  });
  return { question: data as Question, usage };
}

/** Regenerates one question of the same type/marks/chapter, different from the current one. */
export async function regenerateOne(db: SupabaseClient, sel: Selection, q: Question, instruction?: string) {
  const ctx = await buildChapterContext(db, sel.chapter_ids, { topics: q.topic ? [q.topic] : sel.topics });
  const { data, usage } = await generateJSON({
    schema: QuestionSchema,
    context: ctx.text,
    temperature: 0.9,
    prompt: `Write ONE new Class 6 question to replace the one below. Same type "${q.type}", ${q.marks} mark(s), from chapter ${q.chapter_number ?? ""}. It must be clearly different.${instruction ? ` Teacher's request: ${instruction}.` : ""}\n${difficultyRule(sel.difficulty)}\n${languageRule(sel.language)}\n${QUESTION_RULES}\n\nCurrent question:\n${JSON.stringify({ question: q.question, type: q.type })}`,
  });
  const out = [data as Question];
  verifyAnswers(out);
  const nq = { ...out[0], id: crypto.randomUUID() };
  sanitizeFigures(nq);
  return { question: nq, usage };
}

export async function generateCheatSheet(db: SupabaseClient, sel: Selection, emit: Emit) {
  emit({ stage: "Reading the chapters" });
  const ctx = await buildChapterContext(db, sel.chapter_ids, { topics: sel.topics });
  emit({ stage: "Picking key words, formulas and tricks", detail: ctx.chapters.map((c) => `Ch ${c.number}`).join(", ") });
  const { data, usage } = await generateJSON({
    schema: CheatSheetSchema,
    context: ctx.text,
    prompt: [
      `Make a one-to-two page revision cheat sheet for Class 6 students covering: ${ctx.chapters.map((c) => `Chapter ${c.number} "${c.title}"`).join(", ")}.`,
      "For each chapter: 5-8 key words with meanings, the main definitions, every formula (with a tiny worked example), 4-8 important points, 2-3 'Remember this' tricks / mnemonics / rhymes, and 2-4 common mistakes. Add one simple figure where it helps (e.g. a labelled rectangle for perimeter).",
      "Subjects without formulas (languages, social science) should return an empty formulas list and focus on key words, points and tricks.",
      "End with exactly 5 quick self-check questions with short answers.",
      sel.topics.length ? `Focus on: ${sel.topics.join(", ")}.` : "",
      languageRule(sel.language),
    ].filter(Boolean).join("\n"),
  });
  for (const ch of data.chapters) if (ch.figure) sanitizeFigures({ figure: ch.figure });
  return { title: sel.title || data.title, content: data, usage };
}

export async function generateExplainer(db: SupabaseClient, sel: Selection, emit: Emit) {
  emit({ stage: "Reading the whole chapter" });
  const ctx = await buildChapterContext(db, sel.chapter_ids, { topics: sel.topics, budgetChars: 200_000 });
  emit({ stage: "Planning the lesson", detail: "Concept map, explanations and examples" });
  const { data, usage } = await generateJSON({
    schema: ExplainerSchema,
    context: ctx.text,
    prompt: [
      `Build a visual lesson pack for Class 6 (age 11–12) on ${ctx.chapters.map((c) => `Chapter ${c.number} "${c.title}"`).join(" and ")}.`,
      "- hook: one curious question to start the class.",
      "- concept_map: the chapter's big idea in the centre with 3-6 branches, each with 2-4 short children.",
      "- sections: 4-8 sections in the chapter's order. Each has 3-5 short sentences, an everyday Indian example (cricket ground boundary, fence around a garden, rangoli border, photo frame, market, train), and an ACCURATE labelled figure when the idea is visual. Use the figure kinds: rectangle (width,height,unit, show_perimeter), square_grid (rows, cols, shaded), triangle (a,b,c or base,height), circle (radius), number_line (start,end,marks,jumps), angle (degrees), bar_graph (bars), fraction_bar (numerator, denominator). Use kind 'svg' only if none fits.",
      "- worked_examples: 2-4 examples; every step can carry a figure; fill verify for numeric answers.",
      "- remember: one rhyme, mnemonic or trick.",
      "- practice: 4-6 practice questions (with figures where useful) and answers.",
      sel.topics.length ? `Focus on: ${sel.topics.join(", ")}.` : "",
      languageRule(sel.language),
    ].filter(Boolean).join("\n"),
  });
  emit({ stage: "Checking the maths" });
  verifyAnswers(data.worked_examples as { verify?: { expression: string; value: number }; answer: string; verified?: "ok" | "fixed" | "check" }[]);
  for (const s of data.sections) sanitizeFigures(s);
  for (const w of data.worked_examples) for (const st of w.steps) sanitizeFigures(st);
  for (const p of data.practice) sanitizeFigures(p);
  return { title: sel.title || data.title, content: data, usage };
}

// ───────────── Exam blueprint ─────────────
export const BlueprintSchema = z.object({
  exam_type: z.enum(["class_test", "unit_test", "periodic_test", "half_yearly", "annual"]),
  duration_min: z.number().int().min(10).max(240),
  total_marks: z.number().int().min(5).max(100),
  sections: z.array(
    z.object({
      name: z.string().max(4),
      title: z.string().max(80).optional(),
      items: z.array(z.object({ type: z.enum(QUESTION_TYPES), count: z.number().int().min(1).max(40), marks_each: z.number().min(0.5).max(20) })).min(1),
    })
  ).min(1),
  sets: z.enum(["one", "shuffled", "different"]).default("one"),
  instructions: z.array(z.string().max(300)).default([]),
});
export type Blueprint = z.infer<typeof BlueprintSchema>;

export function blueprintMarks(bp: Pick<Blueprint, "sections">) {
  return bp.sections.reduce((s, sec) => s + sec.items.reduce((a, it) => a + it.count * it.marks_each, 0), 0);
}

export async function generateExam(db: SupabaseClient, sel: Selection, bp: Blueprint, emit: Emit) {
  if (Math.abs(blueprintMarks(bp) - bp.total_marks) > 0.001) throw new Error(`The blueprint adds up to ${blueprintMarks(bp)} marks, not ${bp.total_marks}.`);
  let usage = { input: 0, output: 0 };
  const makeSet = async (label: string, avoid: string[] = []) => {
    const sections = [];
    const seen = [...avoid]; // earlier sections too, so the paper never asks the same thing twice
    for (const sec of bp.sections) {
      emit({ stage: `Set ${label}: writing Section ${sec.name}`, detail: sec.items.map((i) => `${i.count} × ${QUESTION_TYPE_LABEL[i.type]}`).join(", ") });
      const r = await generateQuestions(db, sel, sec.items.map((i) => ({ type: i.type, count: i.count, marks: i.marks_each })), () => {},
        `This is Section ${sec.name} of a CBSE-pattern ${bp.exam_type.replace("_", " ")} (${bp.total_marks} marks, ${bp.duration_min} minutes).` +
        (seen.length ? `\nThese questions are already in the paper. Do NOT repeat them or ask the same problem with the same numbers or situation; cover different ideas and sub-topics: ${seen.slice(-60).join(" | ")}` : ""));
      usage = { input: usage.input + r.usage.input, output: usage.output + r.usage.output };
      r.questions.forEach((q, i) => { q.marks = expectedMarks(sec.items, i) ?? q.marks; });
      sections.push({ name: sec.name, title: sec.title ?? "", questions: r.questions });
      seen.push(...r.questions.map((q) => q.question.slice(0, 160)));
    }
    return sections;
  };
  const setA = await makeSet("A");
  const sets: Record<string, typeof setA> = { A: setA };
  if (bp.sets === "different") sets.B = await makeSet("B", setA.flatMap((s) => s.questions.map((q) => q.question)));
  if (bp.sets === "shuffled") {
    emit({ stage: "Making Set B", detail: "Shuffling question order and options" });
    sets.B = setA.map((s) => ({ ...s, questions: shuffle(s.questions).map((q) => (q.type === "mcq" && q.options ? { ...q, id: crypto.randomUUID(), options: shuffle(q.options) } : { ...q, id: crypto.randomUUID() })) }));
  }
  return { usage, sets };
}

function expectedMarks(items: { count: number; marks_each: number }[], index: number) {
  let n = 0;
  for (const it of items) {
    if (index < n + it.count) return it.marks_each;
    n += it.count;
  }
  return undefined;
}

export function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
