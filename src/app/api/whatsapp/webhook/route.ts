import { cloudConfig, verifySignature } from "@/lib/messages/cloud";
import { applyStatus } from "@/lib/messages/send";

/** Meta webhook verification handshake. */
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams;
  const cfg = await cloudConfig();
  if (u.get("hub.mode") === "subscribe" && cfg.verifyToken && u.get("hub.verify_token") === cfg.verifyToken) return new Response(u.get("hub.challenge") ?? "", { status: 200 });
  return new Response("Forbidden", { status: 403 });
}

/** Delivery status updates (sent / delivered / read / failed). Signed with the app secret. */
export async function POST(req: Request) {
  const raw = await req.text();
  const cfg = await cloudConfig();
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), cfg.appSecret)) return new Response("Bad signature", { status: 401 });
  try {
    const body = JSON.parse(raw);
    for (const e of body.entry ?? []) for (const c of e.changes ?? []) for (const s of c.value?.statuses ?? [])
      await applyStatus(String(s.id), String(s.status), s.errors?.[0]?.title);
  } catch (e) { console.error("webhook", e); }
  return new Response("ok");
}
