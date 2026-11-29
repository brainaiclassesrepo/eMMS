import "server-only";
import { AiLimitError, friendlyAiError } from "./gemini";

export type Emit = (event: { stage?: string; detail?: string; result?: unknown; error?: string }) => void;

/** Runs a job and streams progress as newline-delimited JSON so the UI can show each step live. */
export function streamJob(job: (emit: Emit) => Promise<unknown>) {
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const emit: Emit = (e) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        const result = await job(emit);
        emit({ result });
      } catch (e) {
        const err = e instanceof AiLimitError ? e : friendlyAiError(e);
        console.error(e);
        emit({ error: err.message });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
