import "server-only";
import { AiLimitError, friendlyAiError } from "./gemini";

export type Emit = (event: { stage?: string; detail?: string; result?: unknown; error?: string }) => void;

/** Runs a job and streams progress as newline-delimited JSON so the UI can show each step live. */
export function streamJob(job: (emit: Emit) => Promise<unknown>) {
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let closed = false;
      const emit: Emit = (e) => { if (!closed) controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); };
      // A blank line every 10s keeps proxies and the browser from dropping a quiet connection during long AI calls.
      const ping = setInterval(() => { if (!closed) controller.enqueue(enc.encode("\n")); }, 10_000);
      emit({}); // first byte right away, so the response starts streaming
      try {
        const result = await job(emit);
        emit({ result });
      } catch (e) {
        const err = e instanceof AiLimitError ? e : friendlyAiError(e);
        console.error(e);
        emit({ error: err.message });
      } finally {
        clearInterval(ping);
        closed = true;
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
