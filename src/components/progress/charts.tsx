"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { stroke: "var(--muted)", fontSize: 12, tickLine: false, axisLine: false } as const;
const tip = {
  contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13, color: "var(--fg)" },
  labelStyle: { fontWeight: 700, color: "var(--fg)" },
  formatter: (v: unknown) => [`${v}%`, "Score"] as [string, string],
};

/** One student's (or the class's) % over time, with the needs-attention line. */
export function TrendChart({ data, threshold, height = 220 }: { data: { label: string; pct: number | null }[]; threshold: number; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: -16 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
        <YAxis domain={[0, 100]} {...axis} tickFormatter={(v) => `${v}`} />
        <ReferenceLine y={threshold} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: `${threshold}%`, position: "insideTopRight", fill: "var(--danger)", fontSize: 11 }} />
        <Tooltip {...tip} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
        <Line type="monotone" dataKey="pct" stroke="var(--primary)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "var(--card)" }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Average % per item (tests or chapters). Horizontal when labels are long. */
export function AvgBars({ data, threshold, horizontal, height }: { data: { label: string; pct: number | null }[]; threshold: number; horizontal?: boolean; height?: number }) {
  const h = height ?? (horizontal ? Math.max(120, data.length * 38 + 30) : 220);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 10, right: 16, bottom: 0, left: horizontal ? 8 : -16 }} barCategoryGap={horizontal ? 10 : "25%"}>
        <CartesianGrid stroke="var(--border)" vertical={!!horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" domain={[0, 100]} {...axis} />
            <YAxis type="category" dataKey="label" width={150} {...axis} tick={{ fill: "var(--fg)", fontSize: 12 }} />
            <ReferenceLine x={threshold} stroke="var(--danger)" strokeDasharray="4 4" />
          </>
        ) : (
          <>
            <XAxis dataKey="label" {...axis} interval={0} tick={{ fill: "var(--muted)", fontSize: 11 }} />
            <YAxis domain={[0, 100]} {...axis} />
            <ReferenceLine y={threshold} stroke="var(--danger)" strokeDasharray="4 4" />
          </>
        )}
        <Tooltip {...tip} cursor={{ fill: "var(--bg-soft)" }} />
        <Bar dataKey="pct" fill="var(--primary)" radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={horizontal ? 22 : 36} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
