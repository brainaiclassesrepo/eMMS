import { downloadBytes } from "@/lib/kb/ncert";
import { pdfPages } from "@/lib/kb/extract";
(async () => {
  for (const code of process.argv.slice(2)) {
    try {
      const pages = await pdfPages(await downloadBytes(`https://ncert.nic.in/textbook/pdf/${code}ps.pdf`));
      const i = pages.findIndex((p) => /contents|विषय|अनुक्रम/i.test(p));
      console.log("==", code, pages.length, "contents page", i);
      console.log(pages.slice(Math.max(i, 0), Math.max(i, 0) + 2).join("\n---\n").slice(0, 1500));
    } catch (e) { console.log(code, (e as Error).message); }
  }
})();
