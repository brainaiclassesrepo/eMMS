import DOMPurify from "isomorphic-dompurify";
import type { Figure } from "./schemas";

/** Sanitises model-generated SVG: SVG elements only, no scripts, events, foreignObject or external links. */
export function sanitizeSvg(svg: string): string {
  const clean = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "iframe", "image", "use", "a", "style"],
    FORBID_ATTR: ["href", "xlink:href", "style"],
  });
  return /^\s*<svg[\s>]/i.test(clean) ? clean.slice(0, 40_000) : "";
}

type HasFigures = { figure?: Figure; explanation_figure?: Figure };
export function sanitizeFigures(o: HasFigures) {
  for (const key of ["figure", "explanation_figure"] as const) {
    const f = o[key];
    if (!f) continue;
    if (f.kind === "none") delete o[key];
    else if (f.kind === "svg") {
      f.svg = sanitizeSvg(f.svg ?? "");
      if (!f.svg) delete o[key];
    }
  }
}

