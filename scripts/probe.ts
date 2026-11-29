import { secureFetch } from "@/lib/kb/secure-fetch";
(async () => {
  for (const u of process.argv.slice(2)) {
    const r = await secureFetch(u);
    const t = await r.text();
    require("fs").writeFileSync("/tmp/probe-" + u.replace(/\W+/g, "_").slice(-60), t);
    console.log(u, r.status, t.length);
  }
})();
