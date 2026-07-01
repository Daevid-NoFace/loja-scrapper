import { useState } from "react";
import { useComparador } from "../api/hooks";
import { Etiqueta } from "../components/Etiqueta";
import { Input, PageHeader, Panel, Thumb } from "../components/ui";
import { eur, perUnit } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { storeColor, storeLabel } from "../lib/stores";

export default function Comparador() {
  const { d } = useI18n();
  const [raw, setRaw] = useState("");
  const [q, setQ] = useState("");
  const { data, isFetching } = useComparador(q);

  return (
    <div>
      <PageHeader title={d.cmpTitle} hint={d.cmpHint} />

      <Panel className="mb-5 px-5 py-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(raw);
          }}
        >
          <Input
            autoFocus
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={d.cmpPlaceholder}
          />
        </form>
        {data?.query_used && (
          <p className="mt-2 text-meta text-ink-3">
            {d.cmpQueryUsed} <span className="font-mono text-ink-2">{data.query_used}</span>
          </p>
        )}
      </Panel>

      {!q && (
        <div className="reveal flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line-2 px-5 py-12 text-center">
          <span className="font-mono text-h1 font-600 text-ink-4" aria-hidden>
            € —,——
          </span>
          <p className="text-field text-ink-3">{d.cmpEmptyMain}</p>
          <p className="text-meta text-ink-4">{d.cmpEmptyHelp}</p>
        </div>
      )}

      {data?.best && (
        <div className="mb-5">
          <Etiqueta product={data.best} caption={d.cmpBest} />
        </div>
      )}

      {q && (
        <div className="grid gap-4 md:grid-cols-3">
          {(data?.columns ?? []).map((col, i) => (
            <Panel
              key={col.store}
              className="reveal h-fit"
              style={{ ["--reveal-delay" as string]: `${i * 80}ms` }}
            >
              <header
                className="store-spine flex items-center gap-2 border-b border-line px-4 py-3"
                style={{ ["--spine" as string]: storeColor(col.store) }}
              >
                <span className="font-display text-title font-600 text-ink">
                  {storeLabel(col.store)}
                </span>
              </header>
              <ul>
                {col.items.map((p) => {
                  const isBest = data?.best?.id === p.id;
                  return (
                    <li
                      key={p.id}
                      className={`flex gap-3 border-b border-line px-4 py-3 last:border-0 ${isBest ? "bg-promo/10" : ""}`}
                    >
                      <Thumb src={p.image_url} alt={p.name} className="h-12 w-12" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-title font-600 text-ink">
                            {eur(p.promo_price ?? p.price)}
                          </span>
                          {p.promo_price != null && (
                            <span className="rounded bg-promo px-1.5 py-0.5 text-label font-600 text-promo-ink">
                              {d.promoWord}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-body text-ink-2">{p.name}</div>
                        <div className="font-mono text-meta text-ink-3">
                          {perUnit(p.unit_price, p.unit) || "—"}
                        </div>
                      </div>
                    </li>
                  );
                })}
                {col.items.length === 0 && (
                  <li className="px-4 py-6 text-center text-body text-ink-3">
                    {d.noResults}
                  </li>
                )}
              </ul>
            </Panel>
          ))}
        </div>
      )}
      {isFetching && (
        <p className="mt-4 animate-pulse text-center font-mono text-body text-ink-4">
          {d.searching}
        </p>
      )}
    </div>
  );
}
