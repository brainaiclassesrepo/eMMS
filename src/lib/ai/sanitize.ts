import sanitizeHtml from "sanitize-html";
import type { Figure } from "./schemas";

// SVG allowlist. No script, foreignObject, image, use, a, style; no event handlers, href or style attributes.
const TAGS = ["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "title", "desc", "defs", "marker", "linearGradient", "radialGradient", "stop", "clipPath", "pattern", "mask", "symbol"];
const ATTRS = ["viewBox", "width", "height", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "d", "points", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "opacity", "transform", "font-size", "font-family", "font-weight", "font-style", "text-anchor", "dominant-baseline", "dx", "dy", "id", "class", "marker-end", "marker-start", "marker-mid", "markerWidth", "markerHeight", "refX", "refY", "orient", "markerUnits", "offset", "stop-color", "stop-opacity", "clip-path", "mask", "preserveAspectRatio", "xmlns", "gradientUnits", "patternUnits", "rotate", "letter-spacing", "vector-effect"];

/** Sanitises model-generated SVG: SVG elements only, no scripts, events, foreignObject or external links. */
export function sanitizeSvg(svg: string): string {
  const clean = sanitizeHtml(svg, {
    allowedTags: TAGS,
    allowedAttributes: { "*": ATTRS },
    allowedSchemes: [],
    parser: { lowerCaseTags: false, lowerCaseAttributeNames: false },
    allowedSchemesAppliedToAttributes: [],
    nonTextTags: ["script", "style", "foreignObject", "iframe", "textarea"],
  });
  // url(...) is only allowed for local #ids (markers, gradients).
  if (/url\(\s*['"]?(?!#)/i.test(clean)) return "";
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
