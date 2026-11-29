import { createAdminClient } from "@/lib/supabase/server";
import { deliverMessage } from "@/lib/messages/send";

export const maxDuration = 60;

/** Daily Vercel cron: sends scheduled direct messages that are due. Shared-to-group reminders are shown in the app instead. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const db = createAdminClient();
  const { data } = await db.from("messages").select("id").eq("status", "scheduled").eq("channel", "cloud_api").lte("scheduled_at", new Date().toISOString()).limit(20);
  const out = [];
  for (const m of data ?? []) {
    try { out.push({ id: m.id, ...(await deliverMessage(m.id)) }); }
    catch (e) { await db.from("messages").update({ status: "failed" }).eq("id", m.id); out.push({ id: m.id, error: (e as Error).message }); }
  }
  return Response.json({ processed: out.length, out });
}
