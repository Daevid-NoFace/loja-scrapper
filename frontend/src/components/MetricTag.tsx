import type { ReactNode } from "react";

/** A metric shown like a punched price tag, not an icon-left SaaS box. */
export function MetricTag({
  label,
  value,
  foot,
  accent = "var(--color-ink-3)",
  className = "",
  style,
}: {
  label: string;
  value: ReactNode;
  foot?: string;
  accent?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`store-spine rounded-[var(--radius-tag)] border border-line bg-panel-2 px-4 py-3 ${className}`}
      style={{ ["--spine" as string]: accent, ...style }}
    >
      <div className="text-meta font-500 uppercase tracking-wider text-ink-3">{label}</div>
      <div className="mt-1 font-mono text-metric font-600 leading-none text-ink">{value}</div>
      {foot && <div className="mt-1.5 text-meta text-ink-3">{foot}</div>}
    </div>
  );
}
