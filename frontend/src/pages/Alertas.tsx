import { useState } from "react";
import { useAddWatch, useDeleteWatch, useToggleWatch, useWatches } from "../api/hooks";
import { Button, Input, PageHeader, Panel } from "../components/ui";
import { getLang, LOCALE, useI18n } from "../lib/i18n";
import { storeColor, storeLabel } from "../lib/stores";
import type { Watch } from "../types";

const fmt = (n: number | null | undefined) =>
  n == null
    ? "—"
    : n.toLocaleString(LOCALE[getLang()], {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

export default function Alertas() {
  const { d } = useI18n();
  const { data: watches } = useWatches();
  const add = useAddWatch();
  const [query, setQuery] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    const body: { query: string; target_price?: number; target_unit_price?: number } = { query: q };
    if (price.trim()) body.target_price = Number(price);
    if (unit.trim()) body.target_unit_price = Number(unit);
    add.mutate(body, {
      onSuccess: () => {
        setQuery("");
        setPrice("");
        setUnit("");
      },
    });
  };

  return (
    <div>
      <PageHeader title={d.alTitle} hint={d.alHint} />

      <Panel title={d.alNewTitle} hint={d.alNewHint} className="mb-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-end"
        >
          <label className="flex-[2]">
            <span className="mb-1 block text-meta text-ink-3">{d.alQueryLabel}</span>
            <Input
              placeholder="azeite gallo virgem extra 1L"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="flex-1">
            <span className="mb-1 block text-meta text-ink-3">{d.alTargetPrice}</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="3.50"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="font-mono"
            />
          </label>
          <label className="flex-1">
            <span className="mb-1 block text-meta text-ink-3">{d.alTargetUnit}</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="2.00"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="font-mono"
            />
          </label>
          <Button variant="primary" type="submit" disabled={!query.trim() || add.isPending}>
            {d.alWatch}
          </Button>
        </form>
        {add.error && <p className="px-5 pb-3 text-meta text-up">{add.error.message}</p>}
      </Panel>

      <Panel title={d.alActiveTitle}>
        {watches && watches.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 px-5 py-12 text-center">
            <span className="font-mono text-metric font-600 text-ink-4" aria-hidden>
              € —,——
            </span>
            <p className="text-field text-ink-3">{d.alEmptyMain}</p>
            <p className="text-meta text-ink-4">{d.alEmptyHelp}</p>
          </div>
        ) : (
          <ul>
            {(watches ?? []).map((w) => (
              <WatchRow key={w.id} w={w} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function WatchRow({ w }: { w: Watch }) {
  const { d } = useI18n();
  const toggle = useToggleWatch();
  const del = useDeleteWatch();
  const best = w.best;
  const bestPrice = best ? (best.promo_price ?? best.price) : null;

  const targets: string[] = [];
  if (w.target_price != null) targets.push(d.alTarget(fmt(w.target_price)));
  if (w.target_unit_price != null) targets.push(d.alTargetPerUnit(fmt(w.target_unit_price)));
  if (targets.length === 0) targets.push(d.alHistoricMin);

  return (
    <li
      className={`store-spine border-b border-line px-5 py-3.5 last:border-0 ${w.active ? "" : "opacity-50"}`}
      style={best ? { ["--spine" as string]: storeColor(best.store) } : undefined}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-field font-600 text-ink">{w.query}</div>
          <div className="mt-0.5 text-meta text-ink-3">{targets.join(" · ")}</div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button onClick={() => toggle.mutate({ id: w.id, active: !w.active })}>
            {w.active ? d.alPause : d.alResume}
          </Button>
          <Button variant="danger" onClick={() => del.mutate(w.id)}>
            {d.alRemove}
          </Button>
        </div>
      </div>

      {best ? (
        <div className="mt-2 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-meta text-ink-3">{storeLabel(best.store)}</span>
            <span className="ml-2 truncate text-body text-ink-2">{best.name}</span>
          </div>
          <div className="flex shrink-0 items-baseline gap-3">
            <span className="font-mono text-title font-600 text-ink">{fmt(bestPrice)}€</span>
            {best.unit_price != null && (
              <span className="font-mono text-meta text-ink-3">
                {fmt(best.unit_price)}/{best.unit ?? "un"}
              </span>
            )}
            {w.triggered && (
              <span className="rounded-full bg-promo px-2 py-0.5 text-meta font-600 text-promo-ink">
                {w.reasons.join(" · ")}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-2 text-meta text-ink-4">{d.alNoMatch}</div>
      )}
    </li>
  );
}
