"use client";
// Sharing to WhatsApp for free: Web Share API on phones (files attach), wa.me links on desktop.

export const isMobile = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export function waLink(text: string, number?: string | null) {
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}

function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Returns how it was shared so the UI can tell the teacher what to do next. */
export async function shareToWhatsApp(text: string, files: File[] = [], number?: string | null): Promise<"shared" | "opened" | "cancelled"> {
  if (!number && isMobile() && navigator.share) {
    const data: ShareData = files.length && navigator.canShare?.({ files }) ? { text, files } : { text };
    try { await navigator.share(data); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  files.forEach(download);
  window.open(waLink(text, number), "_blank", "noopener");
  return "opened";
}

export async function dataUrlToFile(dataUrl: string, name: string) {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], name, { type: blob.type });
}

/** Turns a tall PNG of a paper into an A4 PDF, slicing it into pages. */
export async function pngToPdf(dataUrl: string, name: string) {
  const { jsPDF } = await import("jspdf");
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pw = 210, ph = 297, margin = 8;
  const w = pw - margin * 2;
  const pxPerMm = img.width / w;
  const pageH = Math.floor((ph - margin * 2) * pxPerMm);
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  for (let y = 0, page = 0; y < img.height; y += pageH, page++) {
    const h = Math.min(pageH, img.height - y);
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, h);
    ctx.drawImage(img, 0, y, img.width, h, 0, 0, img.width, h);
    if (page) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, w, h / pxPerMm);
  }
  return new File([pdf.output("blob")], name, { type: "application/pdf" });
}
