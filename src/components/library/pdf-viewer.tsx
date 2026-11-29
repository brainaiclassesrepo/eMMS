"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<{ getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: unknown) => { promise: Promise<void>; cancel: () => void } }> };

/** Renders one page at a time with pdf.js (works on low-cost Android phones where inline PDFs don't). */
export function PdfViewer({ url, initialPage = 1 }: { url: string; initialPage?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const d = await pdfjs.getDocument({ url }).promise;
        if (!cancelled) setDoc(d as unknown as PdfDoc);
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      }
    })();
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    if (!doc || !canvas.current || !box.current) return;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const p = await doc.getPage(page);
      const base = p.getViewport({ scale: 1 });
      const scale = (box.current!.clientWidth / base.width) * zoom;
      const vp = p.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
      const c = canvas.current!;
      c.width = vp.width;
      c.height = vp.height;
      c.style.width = `${vp.width / (window.devicePixelRatio || 1)}px`;
      const t = p.render({ canvasContext: c.getContext("2d"), viewport: vp, canvas: c });
      task = t;
      await t.promise.catch(() => {});
    })();
    return () => task?.cancel();
  }, [doc, page, zoom]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-5 w-5" /></Button>
          <span className="min-w-24 text-center text-sm font-semibold">{doc ? `Page ${page} / ${doc.numPages}` : "Loading…"}</span>
          <Button size="icon" variant="outline" aria-label="Next page" disabled={!doc || page >= doc.numPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-5 w-5" /></Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><ZoomOut className="h-5 w-5" /></Button>
          <Button size="icon" variant="ghost" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}><ZoomIn className="h-5 w-5" /></Button>
        </div>
      </div>
      <div ref={box} className="relative min-h-80 overflow-auto rounded-2xl border border-border bg-white">
        {!doc && !err && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}
        {err && <div className="p-6 text-sm text-danger">Couldn't show this PDF: {err}</div>}
        <canvas ref={canvas} className="mx-auto block" />
      </div>
    </div>
  );
}
