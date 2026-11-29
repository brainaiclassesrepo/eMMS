import ExcelJS from "exceljs";
import { apiAuth, handle } from "@/lib/actions/api";
import { CLASS_ID } from "@/lib/config";
import { pctOf, type ATest, type AMark } from "@/lib/progress/analytics";

export const runtime = "nodejs";

/** Marks workbook: one sheet per subject, students × tests, with % and average. */
export async function GET(req: Request) {
  try {
    const { supabase } = await apiAuth();
    const subject = new URL(req.url).searchParams.get("subject");
    let tq = supabase.from("assessments").select("*").eq("class_id", CLASS_ID).order("date");
    if (subject) tq = tq.eq("subject_id", subject);
    const [{ data: tests }, { data: students }, { data: sections }, { data: subjects }] = await Promise.all([
      tq, supabase.from("students").select("*").order("roll_no"), supabase.from("sections").select("id, name"), supabase.from("subjects").select("id, name").eq("class_id", CLASS_ID).order("sort_order"),
    ]);
    const ids = (tests ?? []).map((t) => t.id);
    const { data: marks } = ids.length ? await supabase.from("marks").select("*").in("assessment_id", ids) : { data: [] };
    const get = new Map((marks ?? []).map((m: AMark) => [`${m.assessment_id}:${m.student_id}`, m]));
    const secName = (id: string) => sections?.find((s) => s.id === id)?.name ?? "";
    const sorted = [...(students ?? [])].sort((a, b) => secName(a.section_id).localeCompare(secName(b.section_id)) || a.roll_no - b.roll_no);

    const wb = new ExcelJS.Workbook();
    wb.creator = "EMMS";
    for (const sub of subjects ?? []) {
      const ts = ((tests ?? []) as ATest[]).filter((t) => t.subject_id === sub.id);
      if (!ts.length) continue;
      const ws = wb.addWorksheet(sub.name.slice(0, 31));
      ws.addRow(["Section", "Roll No", "Name", ...ts.map((t) => `${t.name} (/${t.max_marks})`), "Average %"]);
      ws.getRow(1).font = { bold: true };
      ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEDD5" } };
      for (const s of sorted) {
        const cells = ts.map((t) => {
          if (t.section_ids?.length && !t.section_ids.includes(s.section_id)) return "";
          const m = get.get(`${t.id}:${s.id}`);
          return !m ? "" : m.status === "absent" ? "AB" : m.status === "not_submitted" ? "NS" : Number(m.score);
        });
        const p = ts.map((t) => pctOf(get.get(`${t.id}:${s.id}`), t)).filter((x): x is number => x != null);
        ws.addRow([secName(s.section_id), s.roll_no, s.name, ...cells, p.length ? Math.round((p.reduce((a, b) => a + b, 0) / p.length) * 10) / 10 : ""]);
      }
      ws.columns.forEach((c, i) => { c.width = i === 2 ? 24 : i < 2 ? 9 : 16; });
      ws.views = [{ state: "frozen", xSplit: 3, ySplit: 1 }];
    }
    if (!wb.worksheets.length) wb.addWorksheet("Marks").addRow(["No tests yet"]);
    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf as ArrayBuffer, {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="emms-marks-${new Date().toISOString().slice(0, 10)}.xlsx"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    return handle(() => Promise.reject(e));
  }
}
