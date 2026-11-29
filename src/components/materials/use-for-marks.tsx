"use client";
import { Button } from "@/components/ui/button";
import { ClipboardList } from "lucide-react";
import type { Material } from "@/lib/types";

export function UseForMarksButton(_: { material: Material; content: unknown }) {
  return <Button variant="outline" disabled><ClipboardList className="h-4 w-4" />Use for marks</Button>;
}
