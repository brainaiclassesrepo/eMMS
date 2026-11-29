"use client";
import { Dialog } from "@/components/ui/dialog";
import { Composer } from "@/components/messages/composer";
import { dataUrlToFile, pngToPdf } from "@/lib/messages/share";
import type { Material } from "@/lib/types";

const TPL: Record<string, "worksheet" | "test" | "homework"> = { worksheet: "worksheet", remedial: "worksheet", exam: "test", cheat_sheet: "homework", explainer: "homework" };

export function ShareDialog({ open, onClose, material, title, makePng }: { open: boolean; onClose: () => void; material: Material; title: string; makePng: () => Promise<string | null> }) {
  const safe = title.replace(/[^\w\- ]+/g, "").trim() || "emms";
  async function makeFiles(kind: "pdf" | "png") {
    const png = await makePng();
    if (!png) return [];
    return [kind === "pdf" ? await pngToPdf(png, `${safe}.pdf`) : await dataUrlToFile(png, `${safe}.png`)];
  }
  const body = `Dear Parents,\nPlease find "${title}" attached for Class 6.\nThank you!\nClass 6 team`;
  return (
    <Dialog open={open} onClose={onClose} title="Share on WhatsApp" wide>
      {open && <Composer initialTemplate={TPL[material.type] ?? "free_text"} initialBody={body} material={{ id: material.id, title }} makeFiles={makeFiles} onDone={onClose} />}
    </Dialog>
  );
}
