import Papa from "papaparse";
import ExcelJS from "exceljs";
import { apiAuth, handle, HttpError } from "@/lib/actions/api";

export const runtime = "nodejs";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const KEYS: Record<string, string> = { rollno: "roll_no", roll: "roll_no", rollnumber: "roll_no", name: "name", studentname: "name", section: "section", parentname: "parent_name", parent: "parent_name", fathername: "parent_name", mothername: "parent_name", parentwhatsapp: "parent_whatsapp", whatsapp: "parent_whatsapp", phone: "parent_whatsapp", mobile: "parent_whatsapp" };

/** Reads a CSV or Excel file into plain rows. Nothing is saved here; the teacher confirms first. */
export async function POST(req: Request) {
  return handle(async () => {
    await apiAuth();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "No file");
    if (file.size > 2_000_000) throw new HttpError(400, "File is too big (max 2 MB)");
    let table: string[][] = [];
    if (/\.xlsx$/i.test(file.name)) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as ArrayBuffer);
      const ws = wb.worksheets[0];
      ws?.eachRow((row) => { table.push((row.values as unknown[]).slice(1).map((v) => (v && typeof v === "object" && "text" in v ? String((v as { text: unknown }).text) : v == null ? "" : String(v)))); });
    } else {
      table = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true }).data;
    }
    if (table.length < 2) throw new HttpError(400, "The file has no student rows");
    const header = table[0].map((h) => KEYS[norm(h)] ?? null);
    if (!header.includes("name")) throw new HttpError(400, "Couldn't find a 'Name' column. Please use the template.");
    const rows = table.slice(1).map((r) => Object.fromEntries(header.map((k, i) => [k, (r[i] ?? "").trim()]).filter(([k]) => k))).filter((r) => r.name);
    return { rows };
  });
}
