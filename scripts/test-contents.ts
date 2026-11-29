import { downloadBytes } from "@/lib/kb/ncert";
import { pdfPages, parseContents } from "@/lib/kb/extract";
(async () => {
  for (const code of process.argv.slice(2)) {
    const t = parseContents(await pdfPages(await downloadBytes(`https://ncert.nic.in/textbook/pdf/${code}ps.pdf`)));
    console.log(code, [...t.entries()].map(([k, v]) => `${k}:${v}`).join(" | "));
  }
})();
