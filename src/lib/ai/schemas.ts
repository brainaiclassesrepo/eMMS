import { z } from "zod";

// ───────────── Figures: rendered by our own SVG components (never raw model HTML) ─────────────
export const FigureSchema = z.object({
  kind: z.enum(["rectangle", "square_grid", "triangle", "circle", "number_line", "angle", "bar_graph", "fraction_bar", "svg", "none"]),
  caption: z.string().optional(),
  // rectangle / square: width & height; square_grid: rows, cols, shaded cells; triangle: sides a,b,c or base/height
  width: z.number().optional(),
  height: z.number().optional(),
  unit: z.string().optional(),
  rows: z.number().int().optional(),
  cols: z.number().int().optional(),
  shaded: z.number().int().optional().describe("number of shaded unit squares (square_grid) or shaded parts (fraction_bar)"),
  show_perimeter: z.boolean().optional().describe("animate a dotted path around the boundary"),
  a: z.number().optional(),
  b: z.number().optional(),
  c: z.number().optional(),
  base: z.number().optional(),
  radius: z.number().optional(),
  start: z.number().optional().describe("number_line start"),
  end: z.number().optional().describe("number_line end"),
  marks: z.array(z.number()).optional().describe("number_line points to highlight"),
  jumps: z.array(z.object({ from: z.number(), to: z.number() })).optional().describe("number_line hops"),
  degrees: z.number().optional().describe("angle size"),
  bars: z.array(z.object({ label: z.string(), value: z.number() })).optional(),
  numerator: z.number().int().optional(),
  denominator: z.number().int().optional(),
  labels: z.array(z.string()).optional().describe("vertex NAMES only (letters), e.g. ['A','B','C','D']. Never put lengths here; lengths come from the number fields"),
  svg: z.string().optional().describe("only for kind=svg: a simple, accurate, labelled SVG (viewBox, no scripts)"),
});
export type Figure = z.infer<typeof FigureSchema>;

// ───────────── Questions with two-level answers ─────────────
export const QUESTION_TYPES = [
  "mcq", "fill_blank", "true_false", "match", "one_word", "short", "long", "word_problem", "diagram", "case_based", "assertion_reason",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  fill_blank: "Fill in the blanks",
  true_false: "True / False",
  match: "Match the following",
  one_word: "One word answer",
  short: "Short answer",
  long: "Long answer",
  word_problem: "Word problem",
  diagram: "Diagram / figure based",
  case_based: "Case based",
  assertion_reason: "Assertion – Reason",
};

export const QuestionSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  question: z.string(),
  options: z.array(z.string()).optional().describe("mcq: exactly 4 options without letters"),
  pairs: z.array(z.object({ left: z.string(), right: z.string() })).optional().describe("match: correct pairs; the paper shuffles the right column"),
  case_text: z.string().optional().describe("case_based: the short passage/situation"),
  sub_questions: z.array(z.string()).optional().describe("case_based: 2-4 questions about the case"),
  assertion: z.string().optional(),
  reason: z.string().optional(),
  figure: FigureSchema.optional(),
  marks: z.number(),
  chapter_number: z.number().int().optional(),
  topic: z.string().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  answer: z.string().describe("short final answer a teacher ticks against (for mcq: the correct option text)"),
  explanation_steps: z.array(z.string()).describe("child-friendly steps showing HOW to get the answer, one step per item, without step numbers"),
  explanation_figure: FigureSchema.optional(),
  common_mistake: z.string().describe("the mistake students commonly make"),
  why_right: z.string().describe("one line: why this answer is right"),
  verify: z
    .object({
      expression: z.string().describe("plain arithmetic that computes the final numeric answer, e.g. 2*(12+8)"),
      value: z.number().describe("the numeric value you claim"),
      unit: z.string().optional(),
    })
    .optional()
    .describe("REQUIRED for every question whose answer is a number"),
});
export type Question = z.infer<typeof QuestionSchema> & { id?: string; verified?: "ok" | "fixed" | "check" };

export const QuestionListSchema = z.object({ title: z.string(), instructions: z.array(z.string()).optional(), questions: z.array(QuestionSchema) });

// ───────────── Cheat sheet ─────────────
export const CheatSheetSchema = z.object({
  title: z.string(),
  chapters: z.array(
    z.object({
      chapter_number: z.number().int(),
      chapter_title: z.string(),
      key_words: z.array(z.object({ word: z.string(), meaning: z.string() })),
      definitions: z.array(z.object({ term: z.string(), definition: z.string() })),
      formulas: z.array(z.object({ name: z.string(), formula: z.string(), example: z.string().optional() })),
      important_points: z.array(z.string()),
      remember_tricks: z.array(z.string()).describe("mnemonics, rhymes, memory tricks"),
      common_mistakes: z.array(z.string()),
      figure: FigureSchema.optional(),
    })
  ),
  self_check: z.array(z.object({ question: z.string(), answer: z.string() })).describe("exactly 5 quick self-check questions"),
});
export type CheatSheet = z.infer<typeof CheatSheetSchema>;

// ───────────── Visual explainer ─────────────
export const ExplainerSchema = z.object({
  title: z.string(),
  hook: z.string().describe("a one-line curious opener for the class"),
  concept_map: z.object({
    center: z.string(),
    branches: z.array(z.object({ label: z.string(), children: z.array(z.string()) })),
  }),
  sections: z.array(
    z.object({
      heading: z.string(),
      points: z.array(z.string()).describe("short sentences, Class 6 level"),
      figure: FigureSchema.optional(),
      everyday_example: z.string().optional().describe("Indian everyday example"),
    })
  ),
  worked_examples: z.array(
    z.object({
      problem: z.string(),
      steps: z.array(z.object({ text: z.string(), figure: FigureSchema.optional() })),
      answer: z.string(),
      verify: z.object({ expression: z.string(), value: z.number(), unit: z.string().optional() }).optional(),
    })
  ),
  remember: z.object({ kind: z.enum(["rhyme", "mnemonic", "trick"]), text: z.string() }),
  practice: z.array(z.object({ question: z.string(), figure: FigureSchema.optional(), answer: z.string() })),
});
export type Explainer = z.infer<typeof ExplainerSchema>;
