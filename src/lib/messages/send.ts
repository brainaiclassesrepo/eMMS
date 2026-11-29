import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { cloudConfig, sendTemplate, type Delivery } from "./cloud";
import { fillFor, waNumber } from "./templates";

/** Sends one stored message to each parent through the Cloud API and records delivery. Caller must have checked access. */
export async function deliverMessage(messageId: string) {
  const db = createAdminClient();
  const cfg = await cloudConfig();
  if (!cfg.enabled) throw new Error("Direct sending is not set up. The coordinator can set it up in Messages.");
  const { data: m } = await db.from("messages").select("*").eq("id", messageId).single();
  if (!m) throw new Error("Message not found");
  let q = db.from("students").select("id, name, parent_name, parent_whatsapp, section_id");
  q = m.student_ids?.length ? q.in("id", m.student_ids) : q.in("section_id", m.section_ids ?? []);
  const { data: students } = await q;
  const delivery: Delivery[] = [];
  for (const s of students ?? []) {
    const to = waNumber(s.parent_whatsapp);
    if (!to) { delivery.push({ student_id: s.id, to: "", status: "failed", error: "No WhatsApp number" }); continue; }
    try {
      const wamid = await sendTemplate(cfg, to, fillFor(m.body, s));
      delivery.push({ student_id: s.id, to, wamid, status: "sent" });
    } catch (e) {
      delivery.push({ student_id: s.id, to, status: "failed", error: (e as Error).message.slice(0, 200) });
    }
  }
  const ok = delivery.some((d) => d.status === "sent");
  await db.from("messages").update({ delivery, status: ok ? "sent" : "failed" }).eq("id", messageId);
  return { sent: delivery.filter((d) => d.status === "sent").length, failed: delivery.filter((d) => d.status === "failed").length };
}

const RANK = { sent: 1, delivered: 2, read: 3, failed: 0 } as const;

/** Applies a webhook status update (sent → delivered → read, or failed) to the message holding that wamid. */
export async function applyStatus(wamid: string, status: string, error?: string) {
  if (!["sent", "delivered", "read", "failed"].includes(status)) return;
  const db = createAdminClient();
  const { data: rows } = await db.from("messages").select("id, delivery").filter("delivery", "cs", JSON.stringify([{ wamid }])).limit(1);
  const m = rows?.[0];
  if (!m) return;
  const delivery = (m.delivery as Delivery[]).map((d) => {
    if (d.wamid !== wamid) return d;
    if (status === "failed") return { ...d, status: "failed" as const, error };
    return RANK[status as keyof typeof RANK] > RANK[d.status] ? { ...d, status: status as Delivery["status"] } : d;
  });
  const all = delivery.filter((d) => d.wamid);
  const overall = all.length && all.every((d) => d.status === "read") ? "read" : all.length && all.every((d) => d.status === "read" || d.status === "delivered") ? "delivered" : undefined;
  await db.from("messages").update({ delivery, ...(overall ? { status: overall } : {}) }).eq("id", m.id);
}
