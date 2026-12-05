"use client";
export type StreamEvent = { stage?: string; detail?: string; result?: unknown; error?: string };

/** Reads an NDJSON progress stream from our generator routes. */
export async function readStream(res: Response, onEvent: (e: StreamEvent) => void): Promise<unknown> {
  if (!res.body) throw new Error("No response");
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("ndjson")) {
    // Not our progress stream: a JSON error from the route, or a platform error page (timeout, crash).
    const text = await res.text().catch(() => "");
    let msg: string | undefined;
    try { msg = (JSON.parse(text) as { error?: string }).error; } catch {}
    if (!msg && /TIMEOUT/i.test(text)) msg = "This took too long and was stopped. Please try again with fewer chapters or questions.";
    throw new Error(msg ?? `The server had a problem (HTTP ${res.status}). Please try again.`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let result: unknown;
  const handle = (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    let e: StreamEvent;
    try { e = JSON.parse(line) as StreamEvent; } catch { return; } // ignore keep-alives or a cut-off line
    if (e.error) throw new Error(e.error);
    if (e.result !== undefined) result = e.result;
    onEvent(e);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      handle(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  }
  handle(buf + dec.decode());
  if (result === undefined) throw new Error("The server stopped before it finished (it may have taken too long). Please try again, maybe with fewer chapters or questions.");
  return result;
}

export async function postStream(url: string, body: unknown, onEvent: (e: StreamEvent) => void) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return readStream(res, onEvent);
}
