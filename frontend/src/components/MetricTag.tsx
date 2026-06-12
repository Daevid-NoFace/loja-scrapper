import type { ReactNode } from "react";

/** A metric shown like a punched price tag, not an icon-left SaaS box. */
export function MetricTag({
  label,
  value,
  foot,
  accent = "var(--color-ink-3)",
}: {
  label: string;
  value: ReactNode;
  foot?: string;
  accent?: string;
}) {
  return (
    <div
      className="store-spine rounded-[var(--radius-tag)] border border-line bg-panel-2 px-4 py-3"
      style={{ ["--spine" as string]: accent }}
    >
      <div className="text-[12px] font-500 uppercase tracking-wider text-ink-3">{label}</div>
      <div className="mt-1 font-mono text-[26px] font-600 leading-none text-ink">{value}</div>
      {foot && <div className="mt-1.5 text-[12px] text-ink-3">{foot}</div>}
    </div>
  );
}
