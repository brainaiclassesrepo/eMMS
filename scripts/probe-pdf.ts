import { secureFetch } from "@/lib/kb/secure-fetch";
import { extractText, getDocumentProxy } from "unpdf";
(async () => {
  for (const code of process.argv.slice(2)) {
    const r = await secureFetch(`https://ncert.nic.in/textbook/pdf/${code}.pdf`);
    const buf = new Uint8Array(await r.arrayBuffer());
    const pdf = await getDocumentProxy(buf);
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    console.log("==", code, r.status, buf.length, "pages", totalPages);
    console.log((text as string[]).slice(0, 2).map((t) => t.slice(0, 500)).join("\n--page--\n"));
  }
})();
