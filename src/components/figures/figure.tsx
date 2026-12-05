"use client";
import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import type { Figure as FigureSpec } from "@/lib/ai/schemas";
import { cn } from "@/lib/utils";

const INK = "currentColor";
const ACCENT = "var(--primary)";
const FILL = "color-mix(in oklab, var(--maths) 16%, transparent)";

/** Reusable, accurate figure components driven by structured specs from the AI (never raw model HTML). */
export function Figure({ spec, className, big }: { spec?: FigureSpec | null; className?: string; big?: boolean }) {
  if (!spec || spec.kind === "none") return null;
  const body = renderFigure(spec);
  if (!body) return null;
  return (
    <figure className={cn("my-2 flex flex-col items-center", className)}>
      <div className={cn("w-full text-fg", big ? "max-w-2xl" : "max-w-xs")}>{body}</div>
      {spec.caption && <figcaption className="mt-1 text-center text-xs text-muted">{spec.caption}</figcaption>}
    </figure>
  );
}

function renderFigure(f: FigureSpec) {
  switch (f.kind) {
    case "rectangle": return <Rect w={f.width ?? 5} h={f.height ?? 3} unit={f.unit ?? "cm"} labels={f.labels} perimeter={f.show_perimeter} />;
    case "square_grid": return <Grid rows={f.rows ?? f.height ?? 3} cols={f.cols ?? f.width ?? 4} shaded={f.shaded} unit={f.unit} />;
    case "triangle": return <Tri a={f.a} b={f.b} c={f.c} base={f.base} height={f.height} unit={f.unit ?? "cm"} labels={f.labels} />;
    case "circle": return <Circle r={f.radius ?? 3} unit={f.unit ?? "cm"} />;
    case "number_line": return <NumberLine start={f.start ?? -5} end={f.end ?? 5} marks={f.marks} jumps={f.jumps} />;
    case "angle": return <Angle deg={f.degrees ?? 45} labels={f.labels} />;
    case "bar_graph": return <Bars bars={f.bars ?? []} unit={f.unit} />;
    case "fraction_bar": return <FractionBar n={f.numerator ?? 1} d={f.denominator ?? 4} />;
    case "svg": return <SafeSvg svg={f.svg ?? ""} />;
    default: return null;
  }
}

function SafeSvg({ svg }: { svg: string }) {
  // Sanitised again in the browser only (DOMPurify needs a DOM); the server already sanitised it when saving.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []); // eslint-disable-line react-hooks/set-state-in-effect
  const clean = useMemo(() => !ready ? "" : DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true }, FORBID_TAGS: ["script", "foreignObject", "image", "use", "a", "style"], FORBID_ATTR: ["href", "xlink:href", "style"] }), [svg, ready]);
  if (!clean.trim().startsWith("<svg")) return null;
  return <div className="[&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: clean }} />;
}

const T = ({ x, y, children, anchor = "middle", size = 13, bold }: { x: number; y: number; children: React.ReactNode; anchor?: "start" | "middle" | "end"; size?: number; bold?: boolean }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={bold ? 700 : 500} fill={INK} dominantBaseline="middle">{children}</text>
);

/** Vertex names like A, B, P. The model sometimes puts measurements ("4 cm") here; those are drawn on sides already. */
function vertexLabels(labels: string[] | undefined, n: number) {
  return labels && labels.length === n && labels.every((l) => /^[A-Za-z\u0900-\u097F]{1,2}'?$/.test(l.trim())) ? labels : null;
}

function Rect({ w, h, unit, labels, perimeter }: { w: number; h: number; unit: string; labels?: string[]; perimeter?: boolean }) {
  const max = Math.max(w, h);
  const s = 200 / max;
  const W = w * s, H = h * s, ox = 40, oy = 30;
  const L = vertexLabels(labels, 4);
  return (
    <svg viewBox={`0 0 ${W + 80} ${H + 70}`} role="img" aria-label={`Rectangle ${w} ${unit} by ${h} ${unit}`}>
      <rect x={ox} y={oy} width={W} height={H} fill={FILL} stroke={INK} strokeWidth={2} rx={2} />
      {perimeter && <rect x={ox} y={oy} width={W} height={H} fill="none" stroke={ACCENT} strokeWidth={4} strokeDasharray="8 6" className="animate-dash" rx={2} />}
      <T x={ox + W / 2} y={oy + H + 18} bold>{w} {unit}</T>
      <T x={ox + W + 8} y={oy + H / 2} anchor="start" bold>{h} {unit}</T>
      {L && (<><T x={ox - 10} y={oy - 10}>{L[0]}</T><T x={ox + W + 10} y={oy - 10}>{L[1]}</T><T x={ox + W + 10} y={oy + H + 10}>{L[2]}</T><T x={ox - 10} y={oy + H + 10}>{L[3]}</T></>)}
    </svg>
  );
}

function Grid({ rows: r0, cols: c0, shaded, unit }: { rows: number; cols: number; shaded?: number; unit?: string }) {
  const rows = Math.min(Math.max(1, r0), 20);
  const cols = Math.min(Math.max(1, c0), 20);
  const c = 24;
  const n = shaded ?? rows * cols;
  return (
    <>
      <svg viewBox={`0 0 ${cols * c + 4} ${rows * c + 4}`} role="img" aria-label={`${rows} by ${cols} grid, ${n} squares shaded`} className="mx-auto" style={{ maxWidth: Math.min(320, cols * 36) }}>
        {Array.from({ length: rows * cols }, (_, i) => (
          <rect key={i} x={2 + (i % cols) * c} y={2 + Math.floor(i / cols) * c} width={c} height={c} fill={i < n ? FILL : "transparent"} stroke={INK} strokeWidth={1} />
        ))}
      </svg>
      {unit && <p className="mt-1 text-center text-xs">1 square = 1 sq {unit}</p>}
    </>
  );
}

function Tri({ a, b, c, base, height, unit, labels }: { a?: number; b?: number; c?: number; base?: number; height?: number; unit: string; labels?: string[] }) {
  // With three sides: place AB = c on the x-axis and find C by the law of cosines.
  let A: [number, number], B: [number, number], C: [number, number];
  let sideLabels: string[] = [];
  if (a && b && c && a + b > c && a + c > b && b + c > a) {
    const cx = (b * b + c * c - a * a) / (2 * c);
    const cy = Math.sqrt(Math.max(0, b * b - cx * cx));
    A = [0, 0]; B = [c, 0]; C = [cx, cy];
    sideLabels = [`${a} ${unit}`, `${b} ${unit}`, `${c} ${unit}`];
  } else {
    const bs = base ?? 6, hh = height ?? 4;
    A = [0, 0]; B = [bs, 0]; C = [bs / 2, hh];
    sideLabels = ["", "", `${bs} ${unit}`];
  }
  const xs = [A[0], B[0], C[0]], ys = [A[1], B[1], C[1]];
  const minx = Math.min(...xs), maxx = Math.max(...xs), maxy = Math.max(...ys);
  const s = 200 / Math.max(maxx - minx, maxy || 1);
  const P = (p: [number, number]) => [30 + (p[0] - minx) * s, 30 + (maxy - p[1]) * s] as const;
  const [pa, pb, pc] = [P(A), P(B), P(C)];
  const mid = (p: readonly number[], q: readonly number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const L = vertexLabels(labels, 3) ?? ["A", "B", "C"];
  return (
    <svg viewBox={`0 0 ${(maxx - minx) * s + 60} ${maxy * s + 70}`} role="img" aria-label="Triangle">
      <polygon points={[pa, pb, pc].map((p) => p.join(",")).join(" ")} fill={FILL} stroke={INK} strokeWidth={2} />
      {!(a && b && c) && height && <><line x1={pc[0]} y1={pc[1]} x2={pc[0]} y2={pa[1]} stroke={ACCENT} strokeDasharray="5 4" strokeWidth={2} /><T x={pc[0] + 8} y={(pc[1] + pa[1]) / 2} anchor="start">{height} {unit}</T></>}
      {sideLabels[0] && <T x={mid(pb, pc)[0] + 14} y={mid(pb, pc)[1]} anchor="start">{sideLabels[0]}</T>}
      {sideLabels[1] && <T x={mid(pa, pc)[0] - 14} y={mid(pa, pc)[1]} anchor="end">{sideLabels[1]}</T>}
      <T x={mid(pa, pb)[0]} y={pa[1] + 18}>{sideLabels[2]}</T>
      <T x={pa[0] - 12} y={pa[1] + 6} bold>{L[0]}</T><T x={pb[0] + 12} y={pb[1] + 6} bold>{L[1]}</T><T x={pc[0]} y={pc[1] - 12} bold>{L[2]}</T>
    </svg>
  );
}

function Circle({ r, unit }: { r: number; unit: string }) {
  return (
    <svg viewBox="0 0 240 240" role="img" aria-label={`Circle radius ${r} ${unit}`}>
      <circle cx={120} cy={120} r={90} fill={FILL} stroke={INK} strokeWidth={2} />
      <circle cx={120} cy={120} r={3} fill={INK} />
      <line x1={120} y1={120} x2={210} y2={120} stroke={ACCENT} strokeWidth={2.5} />
      <T x={165} y={108} bold>r = {r} {unit}</T>
      <T x={112} y={132} size={11}>O</T>
    </svg>
  );
}

function NumberLine({ start, end: e0, marks, jumps }: { start: number; end: number; marks?: number[]; jumps?: { from: number; to: number }[] }) {
  const end = e0 <= start ? start + 10 : e0;
  const n = Math.min(end - start, 30);
  const W = 520, x = (v: number) => 30 + ((v - start) / (end - start)) * (W - 60);
  return (
    <svg viewBox={`0 0 ${W} 110`} role="img" aria-label={`Number line from ${start} to ${end}`}>
      <line x1={15} y1={70} x2={W - 15} y2={70} stroke={INK} strokeWidth={2} markerEnd="url(#ah)" markerStart="url(#ah2)" />
      <defs>
        <marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={INK} /></marker>
        <marker id="ah2" markerWidth="8" markerHeight="8" refX="2" refY="4" orient="auto"><path d="M8,0 L0,4 L8,8 z" fill={INK} /></marker>
        <marker id="aj" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={ACCENT} /></marker>
      </defs>
      {Array.from({ length: n + 1 }, (_, i) => start + (i * (end - start)) / n).map((v) => (
        <g key={v}><line x1={x(v)} y1={63} x2={x(v)} y2={77} stroke={INK} strokeWidth={1.5} /><T x={x(v)} y={92} size={12} bold={v === 0}>{Math.round(v * 100) / 100}</T></g>
      ))}
      {(marks ?? []).map((m) => <circle key={m} cx={x(m)} cy={70} r={6} fill={ACCENT} />)}
      {(jumps ?? []).map((j, i) => {
        const x1 = x(j.from), x2 = x(j.to), h = 18 + Math.min(30, Math.abs(x2 - x1) / 4);
        return <path key={i} d={`M${x1},62 Q${(x1 + x2) / 2},${62 - h * 2} ${x2},62`} fill="none" stroke={ACCENT} strokeWidth={2} markerEnd="url(#aj)" />;
      })}
    </svg>
  );
}

function Angle({ deg, labels }: { deg: number; labels?: string[] }) {
  const r = 150, cx = 40, cy = 180, rad = (deg * Math.PI) / 180;
  const ex = cx + r * Math.cos(rad), ey = cy - r * Math.sin(rad);
  const ar = 40, axx = cx + ar * Math.cos(rad), ayy = cy - ar * Math.sin(rad);
  const L = vertexLabels(labels, 3) ?? ["O", "A", "B"];
  return (
    <svg viewBox="0 0 230 210" role="img" aria-label={`Angle of ${deg} degrees`}>
      <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke={INK} strokeWidth={2.5} />
      <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={INK} strokeWidth={2.5} />
      {deg === 90 ? <rect x={cx} y={cy - 18} width={18} height={18} fill="none" stroke={ACCENT} strokeWidth={2} />
        : <path d={`M${cx + ar},${cy} A${ar},${ar} 0 ${deg > 180 ? 1 : 0} 0 ${axx},${ayy}`} fill="none" stroke={ACCENT} strokeWidth={2.5} />}
      <T x={cx + 58 * Math.cos(rad / 2)} y={cy - 58 * Math.sin(rad / 2)} bold>{deg}°</T>
      <T x={cx - 12} y={cy + 10} bold>{L[0]}</T><T x={cx + r + 4} y={cy + 14} bold>{L[1]}</T><T x={ex + 8} y={ey - 8} bold>{L[2]}</T>
    </svg>
  );
}

function Bars({ bars, unit }: { bars: { label: string; value: number }[]; unit?: string }) {
  if (!bars.length) return null;
  const max = Math.max(...bars.map((b) => b.value), 1);
  const bw = Math.min(50, 360 / bars.length - 12);
  const colors = ["var(--maths)", "var(--science)", "var(--english)", "var(--hindi)", "var(--ss)", "var(--sanskrit)"];
  return (
    <svg viewBox={`0 0 ${bars.length * (bw + 16) + 60} 230`} role="img" aria-label="Bar graph">
      <line x1={40} y1={190} x2={bars.length * (bw + 16) + 50} y2={190} stroke={INK} strokeWidth={1.5} />
      <line x1={40} y1={20} x2={40} y2={190} stroke={INK} strokeWidth={1.5} />
      {bars.map((b, i) => {
        const h = (b.value / max) * 160;
        const x = 52 + i * (bw + 16);
        return (
          <g key={i}>
            <rect x={x} y={190 - h} width={bw} height={h} rx={4} fill={colors[i % colors.length]} />
            <T x={x + bw / 2} y={182 - h} size={11} bold>{b.value}</T>
            <T x={x + bw / 2} y={204} size={11}>{b.label.slice(0, 10)}</T>
          </g>
        );
      })}
      {unit && <T x={14} y={105} size={11}>{unit}</T>}
    </svg>
  );
}

function FractionBar({ n, d }: { n: number; d: number }) {
  d = Math.min(Math.max(1, d), 24);
  const w = 360 / d;
  return (
    <svg viewBox="0 0 380 90" role="img" aria-label={`${n} out of ${d} parts shaded`}>
      {Array.from({ length: d }, (_, i) => <rect key={i} x={10 + i * w} y={10} width={w} height={44} fill={i < n ? "var(--primary)" : "transparent"} fillOpacity={0.55} stroke={INK} strokeWidth={1.5} />)}
      <T x={190} y={74} bold>{n}/{d}</T>
    </svg>
  );
}
