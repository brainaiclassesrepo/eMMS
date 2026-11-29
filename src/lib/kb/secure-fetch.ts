import "server-only";
import { X509Certificate } from "node:crypto";
import type { TLSSocket } from "node:tls";
import { Agent, ProxyAgent, buildConnector, fetch as ufetch, type Dispatcher } from "undici";
import { FETCH_ALLOWED_HOSTS } from "@/lib/config";
import { PINNED_INTERMEDIATES } from "./pins";

/**
 * Fetch for the book downloader. Only allow-listed official hosts (CLAUDE.md §2.2).
 * TLS is verified normally; if the server's chain ends in a root Node doesn't know yet
 * (NCERT uses Let's Encrypt's new Root YE), we accept it only when the certificate is valid for
 * the host and is signed by a pinned, known intermediate.
 */
const pins = PINNED_INTERMEDIATES.map((p) => new X509Certificate(p));
const ISSUER_ERRORS = new Set(["UNABLE_TO_GET_ISSUER_CERT", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"]);

function verifyPinned(socket: TLSSocket, host: string): string | null {
  if (socket.authorized) return null;
  const err = String(socket.authorizationError ?? "");
  if (!ISSUER_ERRORS.has(err)) return `TLS error: ${err}`;
  const leaf = socket.getPeerX509Certificate();
  if (!leaf) return "No certificate";
  if (!leaf.checkHost(host)) return "Certificate is not for this host";
  const now = Date.now();
  if (now < Date.parse(leaf.validFrom) || now > Date.parse(leaf.validTo)) return "Certificate expired";
  if (!pins.some((p) => leaf.checkIssued(p) && leaf.verify(p.publicKey))) return `Untrusted certificate issuer (${leaf.issuer.replace(/\n/g, ", ")})`;
  return null;
}

type Connector = ReturnType<typeof buildConnector>;
function wrap(base: Connector): Connector {
  return (opts, cb) =>
    base(opts, (err, socket) => {
      if (err) return cb(err, null);
      const problem = verifyPinned(socket as TLSSocket, opts.hostname);
      if (problem) {
        socket!.destroy();
        return cb(new Error(problem), null);
      }
      cb(null, socket!);
    });
}

let dispatcher: Dispatcher | null = null;
function getDispatcher(): Dispatcher {
  if (dispatcher) return dispatcher;
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (proxy) {
    const pa = new ProxyAgent({ uri: proxy, requestTls: { rejectUnauthorized: false } });
    // Wrap ProxyAgent's internal endpoint connectors so the pinned check still runs.
    for (const sym of Object.getOwnPropertySymbols(pa)) {
      const v = (pa as unknown as Record<symbol, unknown>)[sym];
      if (typeof v === "function" && /connect endpoint/.test(sym.description ?? "")) {
        (pa as unknown as Record<symbol, unknown>)[sym] = wrap(v as Connector);
      }
    }
    dispatcher = pa;
  } else {
    dispatcher = new Agent({ connect: wrap(buildConnector({ rejectUnauthorized: false })), connectTimeout: 20_000 });
  }
  return dispatcher;
}

export function isAllowedUrl(url: string, extraHosts: string[] = []) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && [...FETCH_ALLOWED_HOSTS, ...extraHosts].includes(u.hostname);
  } catch {
    return false;
  }
}

export async function secureFetch(url: string, init: { timeoutMs?: number; method?: string; extraHosts?: string[] } = {}) {
  if (!isAllowedUrl(url, init.extraHosts)) throw new Error(`Blocked: ${url} is not an allowed official source`);
  const res = await ufetch(url, {
    method: init.method ?? "GET",
    dispatcher: getDispatcher(),
    redirect: "manual",
    signal: AbortSignal.timeout(init.timeoutMs ?? 60_000),
    headers: { "user-agent": "Mozilla/5.0 (EMMS textbook fetcher)" },
  });
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get("location");
    if (!loc) throw new Error(`Redirect without location from ${url}`);
    return secureFetch(new URL(loc, url).toString(), init); // re-checked against the allow-list
  }
  return res;
}
