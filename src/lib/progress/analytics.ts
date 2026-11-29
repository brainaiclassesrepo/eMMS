// Pure analytics over students, tests and marks (no DB). Used by Marks, Students, Home and report cards.
export type AStudent = { id: string; name: string; roll_no: number; section_id: string };
export type ATest = { id: string; name: string; date: string; max_marks: number; subject_id: string | null; section_ids: string[]; chapter_weights: { chapter_id: string; weight: number }[] };
export type AMark = { assessment_id: string; student_id: string; score: number | null; status: string };

export const pctOf = (m: AMark | undefined, t: ATest) => (m && m.status === "present" && m.score != null ? (Number(m.score) / Number(t.max_marks)) * 100 : null);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const round = (n: number | null, d = 0) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

export function index(marks: AMark[]) {
  const m = new Map<string, AMark>();
  for (const x of marks) m.set(`${x.assessment_id}:${x.student_id}`, x);
  return (testId: string, studentId: string) => m.get(`${testId}:${studentId}`);
}

/** A test applies to a student if it has no section filter or includes their section. */
const applies = (t: ATest, s: AStudent) => !t.section_ids?.length || t.section_ids.includes(s.section_id);

export function analyse(students: AStudent[], tests: ATest[], marks: AMark[], threshold: number) {
  const get = index(marks);
  const sorted = [...tests].sort((a, b) => a.date.localeCompare(b.date));

  const perStudent = students.map((s) => {
    const trend = sorted.filter((t) => applies(t, s)).map((t) => ({ test: t.name, test_id: t.id, date: t.date, pct: round(pctOf(get(t.id, s.id), t), 1), status: get(t.id, s.id)?.status ?? null }));
    const vals = trend.map((x) => x.pct).filter((x): x is number => x != null);
    return { ...s, avg: round(avg(vals), 1), trend, missed: trend.filter((x) => x.status === "absent" || x.status === "not_submitted").length };
  });

  const perTest = sorted.map((t) => {
    const vals = students.filter((s) => applies(t, s)).map((s) => pctOf(get(t.id, s.id), t)).filter((x): x is number => x != null);
    return { id: t.id, name: t.name, date: t.date, avg: round(avg(vals), 1), entered: vals.length, highest: vals.length ? round(Math.max(...vals), 1) : null };
  });

  // Chapter-wise: each test's % counts toward its chapters in proportion to the chapter weight.
  const chapterAcc = new Map<string, { w: number; sum: number; perStudent: Map<string, { w: number; sum: number }> }>();
  for (const t of sorted) for (const cw of t.chapter_weights ?? []) {
    if (!cw.weight) continue;
    const acc = chapterAcc.get(cw.chapter_id) ?? { w: 0, sum: 0, perStudent: new Map() };
    for (const s of students) {
      if (!applies(t, s)) continue;
      const p = pctOf(get(t.id, s.id), t);
      if (p == null) continue;
      acc.w += cw.weight; acc.sum += p * cw.weight;
      const ps = acc.perStudent.get(s.id) ?? { w: 0, sum: 0 };
      ps.w += cw.weight; ps.sum += p * cw.weight;
      acc.perStudent.set(s.id, ps);
    }
    chapterAcc.set(cw.chapter_id, acc);
  }
  const chapters = [...chapterAcc.entries()].map(([chapter_id, a]) => ({
    chapter_id, avg: round(a.w ? a.sum / a.w : null, 1),
    weak_students: [...a.perStudent.entries()].filter(([, v]) => v.w && v.sum / v.w < threshold).map(([id]) => id),
  }));

  const ranked = perStudent.filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
  const sectionAvg: Record<string, number | null> = {};
  for (const sid of new Set(students.map((s) => s.section_id))) sectionAvg[sid] = round(avg(perStudent.filter((s) => s.section_id === sid && s.avg != null).map((s) => s.avg!)), 1);

  return {
    classAvg: round(avg(ranked.map((s) => s.avg!)), 1),
    sectionAvg,
    perStudent,
    perTest,
    chapters,
    top: ranked.slice(0, 5),
    low: ranked.slice(-5).reverse(),
    needsAttention: ranked.filter((s) => (s.avg ?? 100) < threshold).sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0)),
  };
}
export type Analysis = ReturnType<typeof analyse>;
