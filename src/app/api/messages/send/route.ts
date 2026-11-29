import { z } from "zod";
import { apiAuth, handle, HttpError } from "@/lib/actions/api";
import { deliverMessage } from "@/lib/messages/send";

export const maxDuration = 60;

/** Sends a saved message directly to parents (WhatsApp Cloud API). */
export async function POST(req: Request) {
  return handle(async () => {
    const { supabase } = await apiAuth();
    const { id } = z.object({ id: z.string().uuid() }).parse(await req.json());
    const { data: m } = await supabase.from("messages").select("id, channel, status").eq("id", id).maybeSingle(); // RLS check
    if (!m) throw new HttpError(404, "Message not found");
    if (m.channel !== "cloud_api") throw new HttpError(400, "This message is for sharing, not direct sending");
    return await deliverMessage(id);
  });
}
