import { z } from "zod";
import { apiAuth } from "@/lib/actions/api";
import { meterAI } from "@/lib/ai/gemini";
import { streamJob } from "@/lib/ai/stream";
import { BlueprintSchema, SelectionSchema, generateCheatSheet, generateExam, generateExplainer, generateQuestions } from "@/lib/ai/generators";
import { QUESTION_TYPES } from "@/lib/ai/schemas";
import { saveNewMaterial, saveAsNewVersion } from "@/lib/materials";
import { NextResponse } from "next/server";

export const maxDuration = 300;

const Base = { material_id: z.string().uuid().optional() };
const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("cheat_sheet"), selection: SelectionSchema, ...Base }),
  z.object({ type: z.literal("explainer"), selection: SelectionSchema, ...Base }),
  z.object({
    type: z.enum(["worksheet", "remedial"]),
    selection: SelectionSchema,
    plan: z.array(z.object({ type: z.enum(QUESTION_TYPES), count: z.number().int().min(0).max(30), marks: z.number().min(0.5).max(20) })).min(1),
    time_minutes: z.number().int().min(5).max(240).optional(),
    student_ids: z.array(z.string().uuid()).optional(),
    ...Base,
  }),
  z.object({ type: z.literal("exam"), selection: SelectionSchema, blueprint: BlueprintSchema, ...Base }),
]);

export async function POST(req: Request) {
  let auth;
  try {
    auth = await apiAuth();
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Please check the options: " + parsed.error.issues[0]?.message }, { status: 400 });
  const body = parsed.data;
  const { supabase, user } = auth;

  // Regenerate → new version of the same material; otherwise a new material.
  const save: typeof saveNewMaterial = (db, uid, m) =>
    body.material_id ? saveAsNewVersion(db, uid, body.material_id, m.title, m.content, "Regenerated") : saveNewMaterial(db, uid, m);

  return streamJob(async (emit) => {
    const record = await meterAI(body.type);
    if (body.type === "cheat_sheet") {
      const r = await generateCheatSheet(supabase, body.selection, emit);
      await record(r.usage);
      emit({ stage: "Saving" });
      return { id: await save(supabase, user.id, { type: "cheat_sheet", title: r.title, sel: body.selection, content: r.content }) };
    }
    if (body.type === "explainer") {
      const r = await generateExplainer(supabase, body.selection, emit);
      await record(r.usage);
      emit({ stage: "Saving" });
      return { id: await save(supabase, user.id, { type: "explainer", title: r.title, sel: body.selection, content: r.content }) };
    }
    if (body.type === "exam") {
      const r = await generateExam(supabase, body.selection, body.blueprint, emit);
      await record(r.usage);
      emit({ stage: "Saving" });
      const title = body.selection.title || `${body.blueprint.exam_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`;
      return { id: await save(supabase, user.id, { type: "exam", title, sel: body.selection, options: { blueprint: body.blueprint }, content: { blueprint: body.blueprint, sets: r.sets } }) };
    }
    const r = await generateQuestions(supabase, body.selection, body.plan, emit, body.type === "remedial" ? "This is a REMEDIAL worksheet for students who found these chapters hard: start easy, build up slowly, and make explanations extra clear." : "");
    await record(r.usage);
    emit({ stage: "Saving" });
    const content = { instructions: r.instructions, time_minutes: body.time_minutes ?? null, questions: r.questions, student_ids: body.student_ids ?? [] };
    return { id: await save(supabase, user.id, { type: body.type, title: r.title, sel: body.selection, options: { plan: body.plan, time_minutes: body.time_minutes }, content }) };
  });
}
