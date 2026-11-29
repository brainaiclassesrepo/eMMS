"use client";
import { Dialog } from "@/components/ui/dialog";
import type { Material } from "@/lib/types";

export function ShareDialog({ open, onClose }: { open: boolean; onClose: () => void; material: Material; title: string; makePng: () => Promise<string | null> }) {
  return <Dialog open={open} onClose={onClose} title="Share on WhatsApp"><p className="text-sm text-muted">Coming in step 9.</p></Dialog>;
}
