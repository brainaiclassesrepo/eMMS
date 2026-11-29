import { secureFetch } from "@/lib/kb/secure-fetch";
(async () => {
  const r = await secureFetch("https://ncert.nic.in/textbook/pdf/fegp1cc.jpg");
  console.log(r.status, r.headers.get("content-type"), (await r.arrayBuffer()).byteLength);
  try { await secureFetch("https://example.com/x"); } catch (e) { console.log("blocked ok:", (e as Error).message); }
})();
