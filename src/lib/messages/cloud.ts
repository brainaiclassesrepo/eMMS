import "server-only";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { SCHOOL_ID } from "@/lib/config";

const GRAPH = "https://graph.facebook.com/v21.0";

export type Delivery = { student_id: string; to: string; wamid?: string; status: "sent" | "delivered" | "read" | "failed"; error?: string };

/** Loads Cloud API settings + secrets with the service role (secrets are never readable by the browser). */
export async function cloudConfig() {
  const db = createAdminClient();
  const [{ data: school }, { data: sec }] = await Promise.all([
    db.from("schools").select("settings").eq("id", SCHOOL_ID).single(),
    db.from("school_secrets").select("*").eq("school_id", SCHOOL_ID).maybeSingle(),
  ]);
  const s = (school?.settings ?? {}) as Record<string, unknown>;
  return {
    enabled: !!s.whatsapp_enabled && !!s.whatsapp_phone_number_id && !!sec?.whatsapp_token && !!s.whatsapp_template,
    phoneId: s.whatsapp_phone_number_id as string | undefined,
    template: s.whatsapp_template as string | undefined,
    templateLang: (s.whatsapp_template_lang as string | undefined) ?? "en",
    token: sec?.whatsapp_token as string | undefined,
    appSecret: sec?.whatsapp_app_secret as string | undefined,
    verifyToken: sec?.whatsapp_verify_token as string | undefined,
  };
}

/** Template params may not contain newlines, tabs or long runs of spaces. */
const param = (s: string) => s.replace(/[\t\r]/g, " ").replace(/\n+/g, " | ").replace(/ {4,}/g, "   ").slice(0, 1000);

export async function sendTemplate(cfg: Awaited<ReturnType<typeof cloudConfig>>, to: string, text: string) {
  const res = await fetch(`${GRAPH}/${cfg.phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to, type: "template",
      template: { name: cfg.template, language: { code: cfg.templateLang }, components: [{ type: "body", parameters: [{ type: "text", text: param(text) }] }] },
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error?.message ?? `WhatsApp error ${res.status}`);
  return j?.messages?.[0]?.id as string;
}

export function verifySignature(raw: string, header: string | null, appSecret?: string) {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", appSecret).update(raw).digest("hex");
  const got = header.slice(7);
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
