import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { GEMINI_MODEL, GEMINI_MODELS, GEMINI_EMBED_MODEL, EMBED_DIMS } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";

let client: GoogleGenAI | null = null;
export function hasAI() {
  return !!process.env.GEMINI_API_KEY;
}
function ai() {
  if (!process.env.GEMINI_API_KEY) throw new Error("AI is not set up yet: add GEMINI_API_KEY to the environment.");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export class AiLimitError extends Error {}

/** Checks the school's monthly AI limit and records one generation. Call once per user-visible generation. */
export async function meterAI(feature: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: profile } = await supabase.from("profiles").select("school_id").eq("id", user.id).single();
  if (!profile) throw new Error("Not a member of this school.");
  const [{ data: used }, { data: school }] = await Promise.all([
    supabase.rpc("ai_usage_this_month"),
    supabase.from("schools").select("settings").eq("id", profile.school_id).single(),
  ]);
  const limit = Number(school?.settings?.ai_monthly_limit ?? 300);
  if ((used as number) >= limit) throw new AiLimitError(`This month's AI limit (${limit}) is used up. The coordinator can raise it in Settings.`);
  return async (usage?: { input?: number; output?: number }) => {
    await supabase.from("ai_usage").insert({
      school_id: profile.school_id, user_id: user.id, feature, model: GEMINI_MODEL,
      input_tokens: usage?.input ?? 0, output_tokens: usage?.output ?? 0,
    });
  };
}

const BASE_SYSTEM = `You are EMMS, a careful teaching assistant for Class 6 teachers at Manav Mangal School (CBSE / NCERT), India.
Rules:
- Use ONLY the chapter text provided as the source of truth. Never add facts that are not in the chapter.
- Write for 11–12 year olds: short sentences, familiar Indian examples (cricket, rangoli, market, train, mango tree), explain any new word.
- For maths and science, work every answer out carefully step by step and keep units correct.
- Return only JSON that matches the schema.`;

type GenOpts<T extends z.ZodType> = {
  schema: T;
  /** Large, stable context (chapter text). Put first so Gemini's implicit prompt caching can reuse it. */
  context?: string;
  prompt: string;
  system?: string;
  temperature?: number;
  pdf?: { data: Uint8Array; mimeType?: string };
};

export async function generateJSON<T extends z.ZodType>(opts: GenOpts<T>): Promise<{ data: z.infer<T>; usage: { input: number; output: number } }> {
  const parts: { text?: string; inlineData?: { data: string; mimeType: string } }[] = [];
  if (opts.pdf) parts.push({ inlineData: { data: Buffer.from(opts.pdf.data).toString("base64"), mimeType: opts.pdf.mimeType ?? "application/pdf" } });
  if (opts.context) parts.push({ text: `<chapter_text>\n${opts.context}\n</chapter_text>` });
  parts.push({ text: opts.prompt });

  const jsonSchema = z.toJSONSchema(opts.schema, { target: "draft-7" }) as Record<string, unknown>;
  delete jsonSchema.$schema;

  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    const model = pickModel(attempt, lastErr);
    const t0 = Date.now();
    try {
      const res = await ai().models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: [BASE_SYSTEM, opts.system].filter(Boolean).join("\n\n"),
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: opts.temperature ?? 0.6,
          maxOutputTokens: 32768,
          thinkingConfig: thinking(),
        },
      });
      const text = res.text ?? "";
      console.info(`[ai] ${model} ok in ${Date.now() - t0}ms, in=${res.usageMetadata?.promptTokenCount} out=${res.usageMetadata?.candidatesTokenCount} think=${res.usageMetadata?.thoughtsTokenCount ?? 0}`);
      const parsed = opts.schema.safeParse(JSON.parse(text));
      if (!parsed.success) throw new Error("AI returned an unexpected shape: " + parsed.error.issues.slice(0, 3).map((i) => i.path.join(".") + " " + i.message).join("; "));
      return {
        data: parsed.data,
        usage: { input: res.usageMetadata?.promptTokenCount ?? 0, output: res.usageMetadata?.candidatesTokenCount ?? 0 },
      };
    } catch (e) {
      lastErr = e;
      const msg = String((e as Error)?.message ?? e);
      console.warn(`[ai] ${model} failed in ${Date.now() - t0}ms: ${msg.slice(0, 160)}`);
      if (/API key|PERMISSION_DENIED|limit \(/i.test(msg)) break;
      const wait = /NOT_FOUND|no longer available|503|UNAVAILABLE|high demand|overloaded/i.test(msg) ? 1500 : /429|RESOURCE_EXHAUSTED/i.test(msg) ? 4000 * (attempt + 1) : 800;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw friendlyAiError(lastErr);
}

/** Gemini 3 thinks a lot by default, which can pass Vercel's 5-minute limit. Answers are checked by our verifier anyway. */
function thinking() {
  const lvl = (process.env.GEMINI_THINKING ?? "LOW").toUpperCase() as keyof typeof ThinkingLevel;
  return { thinkingLevel: ThinkingLevel[lvl] ?? ThinkingLevel.LOW };
}

/** Busy or retired model → move to the next one in GEMINI_MODELS; otherwise retry the same one. */
let modelIdx = 0;
function pickModel(attempt: number, lastErr: unknown) {
  if (attempt > 0 && /NOT_FOUND|no longer available|503|UNAVAILABLE|high demand|overloaded/i.test(String((lastErr as Error)?.message ?? lastErr))) modelIdx = (modelIdx + 1) % GEMINI_MODELS.length;
  return GEMINI_MODELS[modelIdx];
}

export async function generateText(prompt: string, system?: string, opts: { raw?: boolean } = {}) {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try { return await generateTextOnce(prompt, system, opts, pickModel(attempt, lastErr)); }
    catch (e) { lastErr = e; if (!/NOT_FOUND|no longer available|503|UNAVAILABLE|high demand|overloaded|429/i.test(String((e as Error)?.message))) break; await new Promise((r) => setTimeout(r, 1500)); }
  }
  throw friendlyAiError(lastErr);
}

async function generateTextOnce(prompt: string, system: string | undefined, opts: { raw?: boolean }, model: string) {
  const res = await ai().models.generateContent({
    model,
    contents: prompt,
    config: { systemInstruction: [opts.raw ? null : BASE_SYSTEM.replace("- Return only JSON that matches the schema.", ""), system].filter(Boolean).join("\n\n"), temperature: 0.7 },
  });
  return { text: res.text ?? "", usage: { input: res.usageMetadata?.promptTokenCount ?? 0, output: res.usageMetadata?.candidatesTokenCount ?? 0 } };
}

export function friendlyAiError(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  if (/429|RESOURCE_EXHAUSTED/i.test(msg)) return new Error("The free Gemini quota is busy right now. Please wait a minute and try again.");
  if (/API key not valid|API_KEY_INVALID/i.test(msg)) return new Error("The Gemini API key is not valid. Please check GEMINI_API_KEY.");
  if (/503|UNAVAILABLE|overloaded|high demand/i.test(msg)) return new Error("Gemini is very busy right now. Please try again in a minute.");
  if (/NOT_FOUND|no longer available/i.test(msg)) return new Error("The Gemini model is not available. Set GEMINI_MODEL to a current model name.");
  return e instanceof Error ? e : new Error(msg);
}

/** Embeds texts in batches. Returns null when no API key is configured (search falls back to reading in order). */
export async function embedTexts(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY" = "RETRIEVAL_DOCUMENT"): Promise<number[][] | null> {
  if (!hasAI() || texts.length === 0) return null;
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50);
    let tries = 0;
    for (;;) {
      try {
        const res = await ai().models.embedContent({
          model: GEMINI_EMBED_MODEL,
          contents: batch,
          config: { outputDimensionality: EMBED_DIMS, taskType },
        });
        for (const e of res.embeddings ?? []) out.push(normalize(e.values ?? []));
        break;
      } catch (e) {
        if (++tries >= 3) throw friendlyAiError(e);
        await new Promise((r) => setTimeout(r, 3000 * tries));
      }
    }
  }
  return out;
}

function normalize(v: number[]) {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}
