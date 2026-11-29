import "server-only";
import { create, all } from "mathjs";

const math = create(all, {});
// Lock down mathjs: only arithmetic, no imports/parse of functions that touch state.
const limitedEvaluate = math.evaluate.bind(math);
math.import(
  {
    import: () => { throw new Error("disabled"); },
    createUnit: () => { throw new Error("disabled"); },
    evaluate: () => { throw new Error("disabled"); },
    parse: () => { throw new Error("disabled"); },
    simplify: () => { throw new Error("disabled"); },
    derivative: () => { throw new Error("disabled"); },
  },
  { override: true }
);

/** Computes an arithmetic expression safely. Returns null if it isn't plain maths. */
export function compute(expression: string): number | null {
  const expr = expression.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,(?=\d{3})/g, "");
  if (!/^[\d\s+\-*/().^%a-z_]*$/i.test(expr) || expr.length > 200) return null;
  try {
    const v = limitedEvaluate(expr);
    const n = typeof v === "number" ? v : Number(v?.toString?.());
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function sameNumber(a: number, b: number) {
  return Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-4);
}

type Verifiable = { verify?: { expression: string; value: number; unit?: string }; answer: string; verified?: "ok" | "fixed" | "check" };

/**
 * Checks every answer that carries a numeric `verify` block by actually computing it.
 * Returns the indexes that failed so the caller can regenerate them once.
 */
export function verifyAnswers<T extends Verifiable>(items: T[]): number[] {
  const bad: number[] = [];
  items.forEach((q, i) => {
    if (!q.verify?.expression) return;
    const v = compute(q.verify.expression);
    if (v == null) return void (q.verified = "check");
    if (!sameNumber(v, q.verify.value)) return void (bad.push(i), (q.verified = "check"));
    // The stated short answer must contain the computed number.
    const shown = fmt(v);
    q.verified = q.answer.replace(/,/g, "").includes(shown) ? "ok" : "check";
    if (q.verified === "check") bad.push(i);
  });
  return bad;
}

export function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000);
}
