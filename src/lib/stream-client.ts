"use client";
export type StreamEvent = { stage?: string; detail?: string; result?: unknown; error?: string };

/** Reads an NDJSON progress stream from our generator routes. */
export async function readStream(res: Response, onEvent: (e: StreamEvent) => void): Promise<unknown> {
  if (!res.body) throw new Error("No response");
  if (!res.ok && res.headers.get("content-type")?.includes("json") && !res.headers.get("content-type")?.includes("ndjson")) {
    const j = await res.json();
    throw new Error(j.error ?? `HTTP ${res.status}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let result: unknown;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      const e = JSON.parse(line) as StreamEvent;
      if (e.error) throw new Error(e.error);
      if (e.result !== undefined) result = e.result;
      onEvent(e);
    }
  }
  return result;
}

export async function postStream(url: string, body: unknown, onEvent: (e: StreamEvent) => void) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return readStream(res, onEvent);
}
