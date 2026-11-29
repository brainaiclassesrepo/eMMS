import { z } from "zod";
import { NextResponse } from "next/server";
import { apiAuth } from "@/lib/actions/api";
import { generateJSON, meterAI } from "@/lib/ai/gemini";
import { streamJob } from "@/lib/ai/stream";
import { QUESTION_TYPES } from "@/lib/ai/schemas";
import { TEMPLATES } from "@/lib/messages/templates";
import { getPickerChapters } from "@/lib/data/chapters";
import { CLASS_ID } from "@/lib/config";

export const maxDuration = 60;

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).min(1).max(12),
  page: z.string().max(200).optional(),
});

const Item = z.object({ type: z.enum(QUESTION_TYPES), count: z.number().int().min(0).max(30), marks: z.number().min(0.5).max(20) });
const AssistantSchema = z.object({
  reply: z.string().describe("short, friendly answer to the teacher (1-4 sentences). Say what you prepared."),
  action: z.object({
    kind: z.enum(["none", "worksheet", "remedial", "exam", "cheat_sheet", "explainer", "message", "navigate"]),
    subject_code: z.string().optional().describe("one of the subject codes from the catalogue"),
    chapter_numbers: z.array(z.number().int()).optional(),
    topics: z.array(z.string()).optional().describe("exact topic names from the catalogue, only if the teacher asked for specific topics"),
    difficulty: z.enum(["easy", "medium", "hard", "mixed"]).optional(),
    language: z.enum(["en", "hi", "bilingual"]).optional(),
    title: z.string().optional(),
    worksheet_items: z.array(Item).describe("for worksheet/remedial: question types, counts and marks each. Empty for other kinds."),
    time_minutes: z.number().int().optional(),
    exam_type: z.enum(["class_test", "unit_test", "periodic_test", "half_yearly", "annual"]).optional(),
    total_marks: z.number().optional(),
    exam_items: z.array(Item).describe("for exam: EVERY question type in the paper with count and marks each, adding up exactly to total_marks. Empty for other kinds."),
    message_template: z.enum(TEMPLATES).optional(),
    page: z.enum(["home", "library", "materials", "students", "marks", "attendance", "messages", "planner", "settings"]).optional().describe("for navigate"),
  }),
});

const PAGES: Record<string, string> = { home: "/", library: "/library", materials: "/materials", students: "/students", marks: "/marks", attendance: "/attendance", messages: "/messages", planner: "/planner", settings: "/settings" };

export async function POST(req: Request) {
  let auth;
  try { auth = await apiAuth(); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 401 }); }
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { messages, page } = parsed.data;

  return streamJob(async (emit) => {
    emit({ stage: "Reading your request" });
    const record = await meterAI("assistant");
    const [chapters, { data: subjects }] = await Promise.all([
      getPickerChapters(),
      auth.supabase.from("subjects").select("id, name, code").eq("class_id", CLASS_ID).order("sort_order"),
    ]);
    emit({ stage: "Looking at your library", detail: `${chapters.length} chapters` });
    // Catalogue only: subject + chapter titles + topic names. No student data is ever sent.
    const catalogue = (subjects ?? []).map((s) => {
      const chs = chapters.filter((c) => c.subject_id === s.id);
      return `${s.name} [code: ${s.code}]\n` + (chs.length ? chs.map((c) => `  Ch ${c.number}: ${c.title}${c.topics.length ? ` — topics: ${c.topics.slice(0, 8).join("; ")}` : ""}`).join("\n") : "  (no chapters in library yet)");
    }).join("\n");
    const convo = messages.map((m) => `${m.role === "user" ? "Teacher" : "Assistant"}: ${m.text}`).join("\n");

    emit({ stage: "Thinking" });
    const { data, usage } = await generateJSON({
      schema: AssistantSchema,
      context: catalogue,
      system: `You are the EMMS assistant inside a Class 6 teachers' app. You help teachers make worksheets, exams, cheat sheets and visual explainers from their NCERT chapters, write messages to parents, and find their way around the app. You prepare the right form; the teacher reviews it and presses Generate. The <chapter_text> block is the catalogue of subjects and chapters, not chapter content. Only use chapter numbers and subjects that exist in it. If the request is unclear (e.g. no subject or chapter), ask ONE short question and use kind "none". Never invent student information. Keep replies short and warm. Current page: ${page ?? "unknown"}.`,
      prompt: `Conversation so far:\n${convo}\n\nDecide the reply and the action for the teacher's last message. Exam types: class test (≈20 marks, 40 min), unit test (25, 60), periodic test (40, 90), half-yearly and annual (80, 180). For an exam, always fill exam_items: include exactly what the teacher asked for (e.g. 5 MCQs of 1 mark) and add other suitable types so the sum of count × marks equals total_marks. For a worksheet, always fill worksheet_items the same way. Question type codes: ${QUESTION_TYPES.join(", ")}.`,
      temperature: 0.3,
    });
    await record(usage);

    emit({ stage: "Preparing the form" });
    const a = data.action;
    const subject = (subjects ?? []).find((s) => s.code === a.subject_code) ?? null;
    const chs = chapters.filter((c) => (!subject || c.subject_id === subject.id) && (a.chapter_numbers ?? []).includes(c.number));
    const p = new URLSearchParams();
    if (subject) p.set("subject", subject.id);
    if (chs.length) p.set("chapters", (a.kind === "explainer" ? chs.slice(0, 1) : chs).map((c) => c.id).join(","));
    const validTopics = (a.topics ?? []).filter((t) => chs.some((c) => c.topics.includes(t)));
    if (validTopics.length) p.set("topics", validTopics.join("|"));
    if (a.difficulty) p.set("difficulty", a.difficulty);
    if (a.language) p.set("lang", a.language);
    if (a.title) p.set("title", a.title.slice(0, 120));
    let url: string | null = null;
    let label = "";
    if (a.kind === "worksheet" || a.kind === "remedial") {
      if (a.worksheet_items?.length) p.set("plan", a.worksheet_items.filter((i) => i.count > 0).map((i) => `${i.type}:${i.count}:${i.marks}`).join(","));
      if (a.time_minutes) p.set("time", String(a.time_minutes));
      if (a.kind === "remedial") p.set("remedial", "1");
      url = `/create/worksheet?${p}`; label = "Open worksheet form";
    } else if (a.kind === "exam") {
      if (a.exam_type) p.set("exam_type", a.exam_type);
      if (a.total_marks) p.set("total", String(a.total_marks));
      if (a.exam_items?.length) p.set("items", a.exam_items.filter((i) => i.count > 0).map((i) => `${i.type}:${i.count}:${i.marks}`).join(","));
      if (a.time_minutes) p.set("time", String(a.time_minutes));
      url = `/create/exam?${p}`; label = "Open exam form";
    } else if (a.kind === "cheat_sheet") { url = `/create/cheat-sheet?${p}`; label = "Open cheat sheet form"; }
    else if (a.kind === "explainer") { url = `/create/explainer?${p}`; label = "Open explainer form"; }
    else if (a.kind === "message") { url = `/messages${a.message_template ? `?template=${a.message_template}` : ""}`; label = "Open messages"; }
    else if (a.kind === "navigate" && a.page) { url = PAGES[a.page]; label = `Go to ${a.page}`; }

    const summary = chs.length ? chs.map((c) => `Ch ${c.number} ${c.title}`).join(", ") : null;
    return { reply: data.reply, url, label, summary };
  });
}
