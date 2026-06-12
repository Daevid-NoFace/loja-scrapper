import { storeColor, storeLabel } from "../lib/stores";

/** Store name with its colour dot — the source, readable at a glance. */
export function StoreBadge({ store, className = "" }: { store: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] text-ink-2 ${className}`}>
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: storeColor(store) }}
        aria-hidden
      />
      {storeLabel(store)}
    </span>
  );
}
