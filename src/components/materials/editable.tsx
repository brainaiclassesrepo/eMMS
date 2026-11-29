"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Shows text normally; in edit mode becomes an auto-growing textarea. */
export function Editable({ value, onChange, editing, className, as: As = "span", placeholder }: {
  value: string | undefined; onChange: (v: string) => void; editing: boolean; className?: string; as?: "span" | "div" | "p" | "h2" | "h3"; placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (ref.current) { ref.current.style.height = "auto"; ref.current.style.height = ref.current.scrollHeight + "px"; }
  }, [value, editing]);
  if (!editing) return <As className={cn("whitespace-pre-line", className)}>{value}</As>;
  return (
    <textarea ref={ref} value={value ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} rows={1}
      className={cn("block w-full resize-none rounded-lg border border-primary/40 bg-primary-soft/30 px-2 py-1 font-[inherit] text-[inherit] focus:border-primary focus:outline-none", className)} />
  );
}

/** Immutable update helper: set(obj, ["a", 0, "b"], v). */
export function setIn<T>(obj: T, path: (string | number)[], value: unknown): T {
  if (!path.length) return value as T;
  const [k, ...rest] = path;
  const copy = (Array.isArray(obj) ? [...(obj as unknown[])] : { ...(obj as object) }) as Record<string | number, unknown>;
  copy[k] = setIn(copy[k], rest, value);
  return copy as T;
}
